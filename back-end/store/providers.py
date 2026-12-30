# Provider adapters. Keep untrusted callbacks separate from browser redirects.
import hashlib
import hmac
import json
import os
from urllib.parse import urlencode

import httpx
from django.db import transaction
from django.http import HttpResponse
from rest_framework.decorators import api_view
from rest_framework.exceptions import APIException
from rest_framework.response import Response

from . import models as m
from .services import require, transition


def send(url, secret, data):
    try:
        response = httpx.post(
            url, json=data, headers={"Authorization": secret}, timeout=8
        )
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError):
        raise APIException({"code": "PROVIDER_UNAVAILABLE"}) from None


def whatsapp(mobile, template, values):
    token = os.getenv("WHATSAPP_TOKEN")
    sender = os.getenv("WHATSAPP_SENDER")
    require(token and sender, "PROVIDER_UNAVAILABLE", 503)
    parts = [
        {
            "type": "body",
            "parameters": [{"type": "text", "text": str(x)} for x in values],
        }
    ]
    if template == "otp":
        parts.append(
            {
                "type": "button",
                "sub_type": "url",
                "index": "0",
                "parameters": [{"type": "text", "text": values[0]}],
            }
        )
    if template == "confirm":
        for i, action in enumerate(["CONFIRM", "CANCEL", "EDIT_ADDRESS"]):
            parts.append(
                {
                    "type": "button",
                    "sub_type": "quick_reply",
                    "index": str(i),
                    "parameters": [
                        {"type": "payload", "payload": action + ":" + values[0]}
                    ],
                }
            )
    return send(
        f"https://graph.facebook.com/{os.getenv('GRAPH_VERSION', 'v23.0')}/{sender}/messages",
        "Bearer " + token,
        {
            "messaging_product": "whatsapp",
            "to": mobile.lstrip("+"),
            "type": "template",
            "template": {
                "name": os.getenv("WA_" + template.upper(), template),
                "language": {"code": "ar"},
                "components": parts,
            },
        },
    )


def paymob(order):
    site = os.environ["SITE_URL"]
    names = order.name.split(maxsplit=1)
    integration = int(os.environ["PAYMOB_" + order.method.upper()])
    payload = {
        "amount": order.total,
        "currency": "EGP",
        "payment_methods": [integration],
        "billing_data": {
            "first_name": names[0],
            "last_name": names[-1],
            "phone_number": order.customer.phone,
            "email": os.getenv("BILLING_EMAIL", "orders@example.invalid"),
            "street": order.address["street"],
            "city": order.address["governorate"],
            "country": "EG",
        },
        "special_reference": order.number,
        "notification_url": site + "/webhooks/paymob",
        "redirection_url": site + "/payment/result?number=" + order.number,
    }
    result = send(
        "https://accept.paymob.com/v1/intention/",
        "Token " + os.environ["PAYMOB_SECRET"],
        payload,
    )
    require(
        result.get("intention_order_id") and result.get("client_secret"),
        "PROVIDER_UNAVAILABLE",
        502,
    )
    m.Event.objects.create(
        key="intent:" + str(result["intention_order_id"]),
        payload={"order": order.number, "integration": integration},
        state="done",
    )
    return {
        "url": "https://accept.paymob.com/unifiedcheckout/?"
        + urlencode(
            {
                "publicKey": os.environ["PAYMOB_PUBLIC"],
                "clientSecret": result["client_secret"],
            }
        )
    }


def shipment(order):
    dest = order.address
    district = m.Area.objects.get(pk=dest["area_id"]).courier_id
    require(district, "AREA_NOT_MAPPED")
    data = {
        "type": 10,
        "businessReference": order.number,
        "cod": order.total / 100 if order.method == "cod" else 0,
        "dropOffAddress": {
            "districtId": district,
            "firstLine": dest["street"],
            "secondLine": dest["landmark"],
        },
        "receiver": {
            "firstName": order.name.split()[0],
            "lastName": order.name.split()[-1],
            "phone": order.customer.phone,
        },
        "specs": {
            "packageType": "Parcel",
            "size": "SMALL",
            "packageDetails": {
                "itemsCount": sum(i["quantity"] for i in order.items),
                "description": "Accessories",
            },
        },
    }
    result = send(
        os.environ["BOSTA_URL"].rstrip("/") + "/deliveries",
        os.environ["BOSTA_KEY"],
        data,
    )
    tracking = result.get("trackingNumber") or result.get("data", {}).get(
        "trackingNumber"
    )
    require(tracking, "PROVIDER_UNAVAILABLE")
    m.Order.objects.filter(pk=order.pk).update(courier="Bosta", tracking=tracking)


def signature(secret, body, value, algorithm="sha256"):
    require(
        secret
        and hmac.compare_digest(
            hmac.new(secret.encode(), body, algorithm).hexdigest().encode(),
            value.encode(),
        ),
        "FORBIDDEN",
        403,
    )


def first(key):
    return m.Event.objects.get_or_create(key=key, defaults={"state": "done"})[1]


def payment_callback(data, mac):
    obj = data["obj"]
    fields = "amount_cents created_at currency error_occured has_parent_transaction id integration_id is_3d_secure is_auth is_capture is_refunded is_standalone_payment is_voided order.id owner pending source_data.pan source_data.sub_type source_data.type success"
    values = []
    for field in fields.split():
        value = obj
        for name in field.split("."):
            value = value[name]
        values.append(str(value).lower() if isinstance(value, bool) else str(value))
    signature(os.getenv("PAYMOB_HMAC"), "".join(values).encode(), mac, "sha512")
    intent = m.Event.objects.get(key="intent:" + str(obj["order"]["id"])).payload
    order = m.Order.objects.select_for_update().get(number=intent["order"])
    require(
        obj["amount_cents"] == order.total
        and obj["currency"] == "EGP"
        and intent["integration"] == obj["integration_id"],
        "PAYMENT_MISMATCH",
    )
    if obj["pending"] or not obj["success"] or obj["error_occured"]:
        return
    if first("payment:" + str(obj["id"])):
        if order.status == "awaiting_payment" and not (
            obj["is_refunded"] or obj["is_voided"] or obj["is_auth"]
        ):
            transition(order.pk, "confirmed", True)
        else:
            order.attention = True
            order.save(update_fields=["attention"])


@api_view(["GET", "POST"])
@transaction.atomic
def webhook(request, provider):
    try:
        if request.method == "GET":
            require(
                provider == "whatsapp"
                and os.getenv("WA_VERIFY")
                and hmac.compare_digest(
                    request.GET.get("hub.verify_token", "").encode(),
                    os.environ["WA_VERIFY"].encode(),
                ),
                "FORBIDDEN",
                403,
            )
            return HttpResponse(request.GET["hub.challenge"], content_type="text/plain")
        raw = request.body
        if provider == "paymob":
            payment_callback(json.loads(raw), request.GET.get("hmac", ""))
        elif provider == "bosta":
            require(
                os.getenv("BOSTA_SECRET")
                and hmac.compare_digest(
                    request.headers.get("Authorization", "").encode(),
                    os.environ["BOSTA_SECRET"].encode(),
                ),
                "FORBIDDEN",
                403,
            )
            d = json.loads(raw)
            tracking = str(d["trackingNumber"])
            require(tracking)
            order = m.Order.objects.select_for_update().get(
                tracking=tracking, courier="Bosta"
            )
            target = json.loads(os.environ["BOSTA_STATES"]).get(str(d["state"]))
            if target in ["shipped", "delivered", "returned"] and first(
                "bosta:" + tracking + ":" + target
            ):
                transition(order.pk, target)
        elif provider == "whatsapp":
            signature(
                os.getenv("WA_SECRET"),
                raw,
                request.headers.get("X-Hub-Signature-256", "").removeprefix("sha256="),
            )
            for entry in json.loads(raw)["entry"]:
                for change in entry["changes"]:
                    for msg in change["value"].get("messages", []):
                        if "button" not in msg:
                            continue
                        action, number = msg["button"]["payload"].split(":")
                        order = (
                            m.Order.objects.select_for_update()
                            .filter(
                                number=number,
                                customer__phone="+" + msg["from"],
                                status="awaiting_confirmation",
                            )
                            .first()
                        )
                        if order and first("wa:" + msg["id"]):
                            if action == "EDIT_ADDRESS":
                                order.attention = True
                                order.save(update_fields=["attention"])
                            elif action in ("CONFIRM", "CANCEL"):
                                transition(
                                    order.pk,
                                    "confirmed" if action == "CONFIRM" else "cancelled",
                                )
        else:
            require(False, "NOT_FOUND", 404)
        return Response({"ok": True})
    except (
        KeyError,
        TypeError,
        ValueError,
        AttributeError,
        m.Event.DoesNotExist,
        m.Order.DoesNotExist,
    ):
        transaction.set_rollback(True)
        return Response({"code": "INVALID_EVENT"}, 400)


def conversion(provider, order):
    if not order.analytics_consent:
        return
    import time

    event = {"event_time": int(time.time()), "event_id": "purchase:" + order.number}
    phone = hashlib.sha256(order.customer.phone.lstrip("+").encode()).hexdigest()
    value = {"currency": "EGP", "value": order.total / 100}
    if (
        provider == "meta"
        and os.getenv("META_PIXEL")
        and os.getenv("META_CAPI_ACCESS_TOKEN")
    ):
        event.update(
            event_name="Purchase",
            action_source="website",
            user_data={"ph": [phone]},
            custom_data=value,
            event_source_url=os.environ["SITE_URL"],
        )
        send(
            f"https://graph.facebook.com/{os.getenv('GRAPH_VERSION', 'v23.0')}/{os.environ['META_PIXEL']}/events",
            "Bearer " + os.environ["META_CAPI_ACCESS_TOKEN"],
            {"data": [event]},
        )
    if (
        provider == "tiktok"
        and os.getenv("TIKTOK_PIXEL")
        and os.getenv("TIKTOK_EVENTS_ACCESS_TOKEN")
    ):
        event.update(event="Purchase", user={"phone": phone}, properties=value)
        response = httpx.post(
            "https://business-api.tiktok.com/open_api/v1.3/event/track/",
            timeout=8,
            headers={"Access-Token": os.environ["TIKTOK_EVENTS_ACCESS_TOKEN"]},
            json={
                "event_source": "web",
                "event_source_id": os.environ["TIKTOK_PIXEL"],
                "data": [event],
            },
        )
        response.raise_for_status()
        require(response.json()["code"] == 0, "CONVERSION_FAILED")
