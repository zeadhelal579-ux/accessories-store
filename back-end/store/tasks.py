# Scheduled expiration, notification outbox, reminders and stock alerts.
import os
from datetime import timedelta

from django.db import transaction
from django.utils.timezone import now

from config.celery import app

from . import models as m
from . import providers, services


@app.task
def maintain():
    for pk in m.Order.objects.filter(
        status="awaiting_payment",
        created__lt=now() - timedelta(minutes=60),
        reference="",
        proof="",
    ).values_list("pk", flat=True):
        with transaction.atomic():
            order = m.Order.objects.select_for_update().get(pk=pk)
            if (
                order.status == "awaiting_payment"
                and not order.reference
                and not order.proof
            ):
                services.transition(pk, "cancelled")
    m.Order.objects.filter(
        status="awaiting_confirmation", created__lt=now() - timedelta(hours=24)
    ).update(attention=True)
    if os.getenv("BOSTA_KEY"):
        for order in m.Order.objects.filter(status="preparing", tracking=""):
            m.Event.objects.get_or_create(
                key="ship:" + order.number,
                defaults={"payload": {"order": order.number}},
            )
    if os.getenv("WHATSAPP_TOKEN"):
        for alert in m.Alert.objects.filter(variant__stock__gt=0):
            m.Event.objects.get_or_create(
                key=f"alert:{alert.pk}", defaults={"payload": {"alert": alert.pk}}
            )
        for cart in m.Cart.objects.filter(
            customer__marketing=True,
            recovered=False,
            updated__lt=now() - timedelta(hours=2),
        ).exclude(items={}):
            m.Event.objects.get_or_create(
                key=f"cart:{cart.pk}:{cart.updated.timestamp()}",
                defaults={"payload": {"cart": cart.pk}},
            )
    for event in m.Event.objects.filter(state="pending").order_by("pk")[:100]:
        if not m.Event.objects.filter(pk=event.pk, state="pending").update(
            state="sending"
        ):
            continue
        try:
            deliver(event)
            event.state = "done"
        except Exception:
            # An ambiguous provider timeout requires reconciliation before resend.
            event.state = "review"
        event.save(update_fields=["state"])


def deliver(event):
    data = event.payload
    if "alert" in data:
        alert = m.Alert.objects.get(pk=data["alert"])
        providers.whatsapp(alert.customer.phone, "stock", [alert.variant.product.name])
        alert.delete()
    elif "cart" in data:
        cart = m.Cart.objects.get(pk=data["cart"])
        if cart.items and cart.customer.marketing:
            providers.whatsapp(cart.customer.phone, "recovery", [cart.customer.name])
        cart.recovered = True
        cart.save()
    else:
        order = m.Order.objects.get(number=data["order"])
        if "provider" in data:
            return providers.conversion(data["provider"], order)
        if event.key.startswith("ship:"):
            if order.status == "preparing" and not order.tracking:
                providers.shipment(order)
        elif os.getenv("WHATSAPP_TOKEN") and order.status == data["status"]:
            if order.status == "awaiting_confirmation":
                providers.whatsapp(
                    order.customer.phone,
                    "confirm",
                    [order.number, str(order.total / 100)],
                )
            else:
                providers.whatsapp(
                    order.customer.phone, "status", [order.number, order.status]
                )
