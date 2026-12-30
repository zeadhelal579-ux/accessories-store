# Authoritative prices, inventory locking and order state changes.
import hashlib
import json
import os
import re
import uuid
from collections import Counter

from django.db import transaction
from django.db.models import F, Q
from django.utils.timezone import now
from rest_framework.exceptions import APIException

from . import models as m


def require(condition, code="VALIDATION_FAILED", status=400):
    if not condition:
        error = APIException({"code": code})
        error.status_code = status
        raise error


def string(value, low=1, high=80):
    require(
        isinstance(value, str)
        and low <= len(value.strip()) <= high
        and "\x00" not in value
    )
    return value.strip()


def integer(value, low=1, high=2147483647):
    require(
        type(value) in (str, int)
        and re.fullmatch("[0-9]{1,10}", str(value))
        and low <= int(value) <= high
    )
    return int(value)


def phone(value):
    digits = re.sub(r"[ ()-]", "", string(value, 10, 22))
    require(re.fullmatch(r"(?:\+?2|002)?01[0125]\d{8}", digits), "INVALID_PHONE")
    return "+2" + digits[-11:]


def address(data):
    require(isinstance(data, dict))
    area = m.Area.objects.select_related("governorate").get(
        id=integer(data.get("area_id")),
        governorate_id=integer(data.get("governorate_id")),
    )
    return dict(
        area_id=area.id,
        area=area.name,
        governorate_id=area.governorate_id,
        governorate=area.governorate.name,
        street=string(data.get("street"), 3, 255),
        landmark=string(data.get("landmark"), 2, 150),
    )


def methods(config):
    result = ["cod"] if config.cod else []
    if config.instapay_handle:
        result.append("instapay_manual")
    if all(
        os.getenv(k)
        for k in ["PAYMOB_SECRET", "PAYMOB_PUBLIC", "PAYMOB_HMAC", "SITE_URL"]
    ):
        result.extend(
            x
            for x in ["card", "wallet", "apple_pay", "google_pay", "installment"]
            if os.getenv("PAYMOB_" + x.upper(), "").isdigit()
        )
    return result


def products(config):
    qs = m.Product.objects.filter(published=True, variants__active=True).filter(
        Q(collection=None)
        | Q(collection__starts__lte=now())
        & (Q(collection__ends=None) | Q(collection__ends__gt=now()))
    )
    if not config.modules.get("bundles"):
        qs = qs.filter(components=None)
    return (
        qs.select_related("category", "collection")
        .prefetch_related("variants", "components")
        .distinct()
        .order_by("id")
    )


def image(product):
    return product.photo.url if product.photo else product.image


def product_view(p):
    parts = list(p.components.all())
    variants = [
        dict(
            id=v.id,
            size=v.size,
            color=v.color,
            price=v.price,
            max_quantity=min(10, v.stock, *[x.stock if x.active else 0 for x in parts]),
        )
        for v in p.variants.all()
        if v.active
    ]
    return dict(
        id=p.id,
        name=p.name,
        en=p.en,
        slug=p.slug,
        category=p.category.slug,
        collection=p.collection.slug if p.collection else "",
        description=p.description,
        description_en=p.description_en,
        material=p.material,
        gallery=p.gallery,
        image=image(p),
        featured=p.featured,
        variants=variants,
    )


def quote(cart, config, gov=None, commit=False):
    items = []
    demand = Counter()
    subtotal = 0
    catalog = products(config).filter(
        id__in=m.Variant.objects.filter(id__in=cart.items.keys()).values("product_id")
    )
    for product in catalog if cart.items else []:
        for v in product.variants.all():
            qty = cart.items.get(str(v.id))
            if not qty or not v.active:
                continue
            for part in [v, *product.components.all()]:
                demand[part.id] += qty
            subtotal += v.price * qty
            items.append(
                dict(
                    id=v.id,
                    product_id=product.id,
                    name=product.name,
                    en=product.en,
                    image=image(product),
                    slug=product.slug,
                    size=v.size,
                    quantity=qty,
                    price=v.price,
                )
            )
    if commit:
        require(items, "CART_EMPTY", 409)
        require(len(items) == len(cart.items), "OUT_OF_STOCK", 409)
    unavailable = len(items) != len(cart.items)
    qs = m.Variant.objects.filter(id__in=demand).order_by("id")
    if commit:
        qs = qs.select_for_update()
    prices = {item["id"]: item["price"] for item in items}
    for v in qs:
        if commit:
            require(prices.get(v.id, v.price) == v.price, "PRICE_CHANGED", 409)
        if v.stock < demand[v.id] or not v.active:
            unavailable = True
        if commit:
            require(not unavailable, "OUT_OF_STOCK", 409)
            m.Variant.objects.filter(pk=v.id).update(stock=F("stock") - demand[v.id])
    coupon = None
    discount = 0
    if cart.coupon:
        coupons = m.Coupon.objects
        if commit:
            coupons = coupons.select_for_update()
        coupon = (
            coupons.filter(code=cart.coupon, remaining__gt=0, minimum__lte=subtotal)
            .filter(Q(ends=None) | Q(ends__gt=now()))
            .filter(Q(owner=None) | Q(owner=cart.customer))
            .first()
        )
        if coupon:
            discount = subtotal * min(coupon.percent, 100) // 100
            if commit:
                coupon.remaining -= 1
                coupon.save()
        elif commit:
            require(False, "INVALID_COUPON", 409)
    shipping = gov.fee if gov and subtotal - discount < config.free_shipping else 0
    gift = cart.gift
    if gift and commit:
        require(
            config.modules.get("gifts") and sum(cart.items.values()) <= gift.capacity,
            "GIFT_CAPACITY",
        )
    if gift:
        for option in [gift, cart.card]:
            if not option:
                continue
            if commit:
                original = option
                option = type(option).objects.select_for_update().get(pk=option.pk)
                require(original.price == option.price, "PRICE_CHANGED", 409)
            if option.stock is not None:
                if commit:
                    require(option.stock > 0, "GIFT_UNAVAILABLE", 409)
                    option.stock -= 1
                    option.save(update_fields=["stock"])
                if not commit and not option.stock:
                    unavailable = True
    wrapping = gift.price + (cart.card.price if cart.card else 0) if gift else 0
    totals = dict(
        subtotal=subtotal,
        shipping=shipping,
        discount=discount,
        wrapping=wrapping,
        total=subtotal - discount + shipping + wrapping,
    )
    return (
        dict(
            items=items,
            totals=totals,
            coupon=cart.coupon,
            coupon_valid=bool(coupon),
            gift_id=cart.gift_id,
            card_id=cart.card_id,
            message=cart.message,
            unavailable=unavailable,
        ),
        demand,
        coupon,
    )


def timeline(status):
    return {"status": status, "time": now().isoformat()}


@transaction.atomic
def checkout(cart, config, data, key):
    key = uuid.UUID(string(key, 36, 36))
    fingerprint = hashlib.sha256(
        json.dumps([cart.pk, data], sort_keys=True).encode()
    ).hexdigest()
    cart = m.Cart.objects.select_for_update().get(pk=cart.pk)
    existing = m.Order.objects.filter(key=key).first()
    if existing:
        require(existing.fingerprint == fingerprint, "IDEMPOTENCY_CONFLICT", 409)
        return existing
    contact = data.get("customer")
    require(isinstance(contact, dict))
    mobile = phone(contact.get("phone"))
    name = string(contact.get("name"), 2)
    require(
        not m.BlockedPhone.objects.filter(phone=mobile).exists(), "PHONE_BLOCKED", 403
    )
    method = data.get("payment_method")
    require(method in methods(config), "PAYMENT_METHOD_DISABLED")
    destination = address(
        m.Address.objects.get(
            pk=integer(data["address_id"]), customer=cart.customer
        ).data
        if data.get("address_id")
        else data.get("address")
    )
    gov = m.Governorate.objects.get(pk=destination["governorate_id"])
    view, demand, coupon = quote(cart, config, gov, True)
    total = view["totals"]["total"]
    require(data.get("expected_total", total) == total, "PRICE_CHANGED", 409)
    require(method != "cod" or total <= config.cod_limit, "COD_LIMIT")
    if coupon and coupon.owner_id:
        require(coupon.owner.phone == mobile, "INVALID_COUPON")
    if coupon and coupon.referrer_id:
        require(
            config.modules.get("rewards")
            and coupon.referrer.phone != mobile
            and not m.Order.objects.filter(customer__phone=mobile)
            .exclude(status="cancelled")
            .exists(),
            "INVALID_COUPON",
            409,
        )
    customer, _ = m.Customer.objects.get_or_create(
        phone=mobile,
        defaults={"name": name, "marketing": data.get("accepts_marketing") is True},
    )
    status = "awaiting_confirmation" if method == "cod" else "awaiting_payment"
    order = m.Order.objects.create(
        key=key,
        fingerprint=fingerprint,
        cart=cart,
        customer=customer,
        name=name,
        address=destination,
        items=view["items"],
        reserved=dict(demand),
        totals=view["totals"],
        total=total,
        coupon=coupon,
        analytics_consent=data.get("analytics_consent") is True,
        gift={
            "name": cart.gift.name,
            "message": cart.message,
            "box_id": cart.gift_id,
            "card_id": cart.card_id,
            "card": cart.card.name if cart.card else "",
        }
        if cart.gift
        else {},
        notes=string(data.get("notes", ""), 0, 255),
        method=method,
        status=status,
        timeline=[timeline(status)],
    )
    cart.items = {}
    cart.coupon = cart.message = ""
    cart.gift = cart.card = None
    cart.recovered = False
    cart.save()
    enqueue(order)
    return order


STEPS = {
    "awaiting_confirmation": ["confirmed", "cancelled"],
    "awaiting_payment": ["confirmed", "cancelled"],
    "confirmed": ["preparing", "cancelled"],
    "preparing": ["shipped", "cancelled"],
    "shipped": ["delivered", "returned"],
    "delivered": ["returned"],
}


def enqueue(order):
    m.Event.objects.get_or_create(
        key=f"order:{order.number}:{order.status}",
        defaults={"payload": {"order": order.number, "status": order.status}},
    )


@transaction.atomic
def transition(pk, target, payment=False):
    order = m.Order.objects.select_for_update().get(pk=pk)
    if target == order.status:
        return order
    require(target in STEPS.get(order.status, []), "INVALID_TRANSITION", 409)
    if target == "confirmed" and order.method != "cod":
        require(
            payment
            or order.method == "instapay_manual"
            and (order.reference or order.proof),
            "PAYMENT_REQUIRED",
            409,
        )
        order.paid = True
    if target in ("cancelled", "returned"):
        for vid in sorted(order.reserved, key=int):
            m.Variant.objects.filter(pk=vid).update(
                stock=F("stock") + order.reserved[vid]
            )
        if target == "cancelled" and order.gift:
            for model, key in [(m.Gift, "box_id"), (m.Card, "card_id")]:
                model.objects.filter(
                    pk=order.gift.get(key), stock__isnull=False
                ).update(stock=F("stock") + 1)
        if order.paid:
            order.attention = True
        if target == "cancelled" and order.coupon_id:
            m.Coupon.objects.filter(pk=order.coupon_id).update(
                remaining=F("remaining") + 1
            )
    if target == "delivered":
        order.paid = True
        if m.StoreSettings.objects.get(pk=1).modules.get("rewards"):
            m.Coupon.objects.create(code=m.number(), owner=order.customer, remaining=1)
            if not order.customer.referrals.exists():
                m.Coupon.objects.create(
                    code=m.number(), referrer=order.customer, remaining=10
                )
            if order.coupon and order.coupon.referrer_id:
                m.Coupon.objects.create(
                    code=m.number(), owner=order.coupon.referrer, remaining=1
                )
    if target == "confirmed" and order.analytics_consent:
        for provider in ["meta", "tiktok"]:
            m.Event.objects.get_or_create(
                key=f"conversion:{provider}:{order.number}",
                defaults={"payload": {"provider": provider, "order": order.number}},
            )
    order.status = target
    order.timeline.append(timeline(target))
    order.save()
    enqueue(order)
    return order
