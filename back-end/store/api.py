# Storefront boundary. Only the trusted same-origin Next proxy may call it.
import hashlib
import hmac
import io
import os
import secrets
from datetime import datetime

from django.conf import settings
from django.core import signing
from django.core.cache import cache
from django.core.exceptions import ObjectDoesNotExist
from django.core.files.base import ContentFile
from django.db import IntegrityError, transaction
from django.utils.timezone import now
from PIL import Image
from rest_framework.decorators import api_view
from rest_framework.response import Response

from . import models as m
from . import services as s
from .services import integer, phone, require, string


def upload(file):
    require(file and file.size <= 5 * 1024**2, "INVALID_IMAGE")
    try:
        img = Image.open(file, formats=["PNG", "JPEG", "WEBP"])
        require(img.width * img.height <= 16000000, "INVALID_IMAGE")
        img.thumbnail((1600, 1600))
        buf = io.BytesIO()
        img.convert("RGB").save(buf, "WEBP", quality=86)
        return ContentFile(buf.getvalue(), name=secrets.token_hex(16) + ".webp")
    except (Image.DecompressionBombError, OSError, ValueError):
        require(False, "INVALID_IMAGE")


def limit(key, n, seconds=60):
    cache.add(key, 0, seconds)
    require(cache.incr(key) <= n, "RATE_LIMITED", 429)


def order_view(o):
    return dict(
        number=o.number,
        status=o.status,
        total=o.total,
        totals=o.totals,
        items=o.items,
        timeline=o.timeline,
        paid=o.paid,
        method=o.method,
        tracking=o.tracking,
        submitted=bool(o.proof or o.reference),
        returned=hasattr(o, "returnrequest"),
    )


def named(obj):
    return dict(id=obj.id, name=obj.name, en=obj.en)


def public(path, q, config):
    if path == "store/config":
        return dict(
            analytics={
                k: os.getenv(k, "")
                for k in ("GA4_ID", "META_PIXEL", "TIKTOK_PIXEL", "CLARITY_ID")
            },
            hero=config.hero.url if config.hero else "/hero.webp",
            headline=config.headline,
            headline_en=config.headline_en,
            subtitle=config.subtitle,
            subtitle_en=config.subtitle_en,
            name=config.name,
            accent=config.accent,
            modules=config.modules,
            payment_methods=s.methods(config),
            free_shipping=config.free_shipping,
            instapay_handle=config.instapay_handle,
            whatsapp=config.whatsapp,
            pages=list(m.Page.objects.values("name", "en", "slug")),
        )
    if path.startswith("pages/"):
        return m.Page.objects.values().get(slug=path[6:])
    if path == "categories":
        return list(m.Category.objects.values())
    if path == "collections":
        return (
            list(m.Collection.objects.values())
            if config.modules.get("collections")
            else []
        )
    if path == "geo/governorates":
        return [
            {
                **named(g),
                "fee": g.fee,
                "days": g.days,
                "areas": [named(a) for a in g.areas.all()],
            }
            for g in m.Governorate.objects.prefetch_related("areas")
            .all()
            .order_by("id")
        ]
    if path.startswith("geo/governorates/") and path.endswith("/areas"):
        return [
            named(a)
            for a in m.Area.objects.filter(governorate_id=integer(path.split("/")[2]))
        ]
    if path == "gift/options":
        return (
            {
                "boxes": list(m.Gift.objects.exclude(stock=0).values()),
                "cards": list(m.Card.objects.exclude(stock=0).values()),
            }
            if config.modules.get("gifts")
            else {"boxes": [], "cards": []}
        )
    qs = s.products(config)
    if path == "sitemap-data":
        return {
            "products": list(qs.values_list("slug", flat=True)),
            "pages": list(m.Page.objects.values_list("slug", flat=True)),
        }
    if path in ("products", "home"):
        term = string(q.get("q", ""), 0, 100)
        if term:
            qs = qs.filter(
                s.Q(name__icontains=term)
                | s.Q(en__icontains=term)
                | s.Q(description__icontains=term)
            )
        for k, field in [
            ("category", "category__slug"),
            ("collection", "collection__slug"),
            ("material", "material"),
            ("color", "variants__color"),
            ("size", "variants__size"),
            ("min_price", "variants__price__gte"),
            ("max_price", "variants__price__lte"),
        ]:
            if q.get(k):
                qs = qs.filter(**{field: q[k]})
        if q.get("in_stock") == "1":
            qs = qs.filter(variants__stock__gt=0)
        if q.get("sort") in ["price", "-price"]:
            from django.db.models import Min

            qs = qs.annotate(low=Min("variants__price")).order_by(
                ("-" if q["sort"][0] == "-" else "") + "low", "id"
            )
        start = (integer(q.get("page", 1)) - 1) * 24
        return {
            "items": [s.product_view(p) for p in qs[start : start + 24]],
            "count": qs.count(),
        }
    if path.startswith("products/"):
        p = qs.get(slug=path.split("/")[1])
        if path == f"products/{p.slug}/related":
            return [
                s.product_view(x) for x in qs.exclude(pk=p.pk).order_by("-featured")[:4]
            ]
        if path == f"products/{p.slug}/reviews":
            return (
                [
                    dict(
                        rating=r.rating,
                        text=r.text,
                        photo=r.photo.url if r.photo else "",
                    )
                    for r in p.review_set.filter(approved=True)[:100]
                ]
                if config.modules.get("reviews")
                else []
            )
        if path == f"products/{p.slug}":
            return s.product_view(p)
    require(False, "NOT_FOUND", 404)


def session_cart(request, customer):
    cart = m.Cart.objects.filter(
        pk=request.session.get("cart"), customer=customer
    ).first()
    if not cart:
        cart = m.Cart.objects.create(customer=customer)
        request.session["cart"] = cart.pk
    return cart


@transaction.atomic
def basket(request, path, data, config, customer):
    cart = m.Cart.objects.select_for_update().get(pk=session_cart(request, customer).pk)
    method = request.method
    gov = request.GET.get("governorate")
    if path == "cart" and method == "DELETE":
        cart.items = {}
        cart.gift = cart.card = None
        cart.coupon = cart.message = ""
        cart.save()
        return s.quote(cart, config)[0]
    if (
        path == "cart/items"
        and method == "POST"
        or path.startswith("cart/items/")
        and method in ("PATCH", "DELETE")
    ):
        key = str(
            integer(data.get("variant_id") if method == "POST" else path.split("/")[-1])
        )
        if method != "POST":
            require(key in cart.items, "NOT_FOUND", 404)
        if method == "DELETE":
            del cart.items[key]
        else:
            qty = integer(data.get("quantity", 1), 1, 10) + (
                cart.items.get(key, 0) if method == "POST" else 0
            )
            require(qty <= 10 and len(cart.items) < 50, "OUT_OF_RANGE")
            cart.items[key] = qty
            require(not s.quote(cart, config)[0]["unavailable"], "OUT_OF_STOCK", 409)
    elif path == "cart/coupon" and method in ("POST", "DELETE"):
        cart.coupon = (
            string(data.get("code"), 1, 32).upper() if method == "POST" else ""
        )
        if cart.coupon:
            require(s.quote(cart, config)[0]["coupon_valid"], "INVALID_COUPON")
    elif path in ("cart/gift", "gift/quote") and method in ("PUT", "POST"):
        require(config.modules.get("gifts"), "DISABLED", 404)
        box = data.get("box_id") or data.get("gift_id")
        cart.gift = (
            m.Gift.objects.exclude(stock=0).get(pk=integer(box))
            if box and data.get("enabled") is not False
            else None
        )
        cart.card = (
            m.Card.objects.exclude(stock=0).get(pk=integer(data["card_id"]))
            if data.get("card_id") and cart.gift
            else None
        )
        if path == "gift/quote" and "items" in data:
            require(isinstance(data["items"], list) and 1 <= len(data["items"]) <= 50)
            cart.items = {}
            cart.coupon = ""
            for item in data["items"]:
                require(isinstance(item, dict))
                key = str(integer(item.get("variant_id")))
                require(key not in cart.items)
                cart.items[key] = integer(item.get("quantity"), 1, 10)
            require(not s.quote(cart, config)[0]["unavailable"], "OUT_OF_STOCK", 409)
        cart.message = string(data.get("message", ""), 0, 250)
        if cart.gift:
            require(sum(cart.items.values()) <= cart.gift.capacity, "GIFT_CAPACITY")
    elif not (
        path == "cart"
        and method in ("POST", "GET")
        or path == "cart/shipping-estimate"
        and method == "GET"
    ):
        require(False, "METHOD_NOT_ALLOWED", 405)
    if path != "gift/quote" and method != "GET":
        cart.recovered = False
        cart.save()
    return s.quote(
        cart, config, m.Governorate.objects.get(pk=integer(gov)) if gov else None
    )[0]


def auth(request, path, d, user):
    if path == "auth/me" and request.method == "GET":
        return (
            dict(name=user.name, phone=user.phone, marketing=user.marketing)
            if user
            else {}
        )
    require(request.method == "POST", "METHOD_NOT_ALLOWED", 405)
    if path == "auth/logout":
        request.session.flush()
        return {}
    mobile = phone(d.get("phone"))
    key = "otp:" + hashlib.sha256(mobile.encode()).hexdigest()
    if path == "auth/otp/request":
        limit(key + "send", 3, 600)
        code = f"{secrets.randbelow(1000000):06}"
        if not settings.DEBUG or os.getenv("WHATSAPP_TOKEN"):
            from .providers import whatsapp

            whatsapp(mobile, "otp", [code])
        cache.set(key, signing.Signer().signature(code), 300)
        return (
            {"demo_code": code}
            if settings.DEBUG and not os.getenv("WHATSAPP_TOKEN")
            else {"sent": True}
        )
    require(path == "auth/otp/verify", "NOT_FOUND", 404)
    limit(key + "verify", 5, 300)
    require(
        hmac.compare_digest(
            cache.get(key, ""), signing.Signer().signature(string(d.get("code"), 6, 6))
        )
        and cache.delete(key),
        "INVALID_OTP",
    )
    with transaction.atomic():
        user, _ = m.Customer.objects.select_for_update().get_or_create(phone=mobile)
        old = request.session.get("cart")
        guest = m.Cart.objects.select_for_update().filter(pk=old, customer=None).first()
        cart = (
            m.Cart.objects.select_for_update()
            .filter(customer=user)
            .order_by("-updated")
            .first()
        )
        if not cart:
            cart = guest or m.Cart()
            cart.customer = user
            cart.save()
        elif guest and guest.items:
            for key, qty in guest.items.items():
                cart.items[key] = min(10, cart.items.get(key, 0) + qty)
            if guest.gift_id:
                cart.gift, cart.card, cart.message = (
                    guest.gift,
                    guest.card,
                    guest.message,
                )
            cart.coupon = guest.coupon or cart.coupon
            cart.save()
            guest.items = {}
            guest.save()
    request.session["cart"] = cart.pk
    request.session.cycle_key()
    request.session["customer"] = user.pk
    return {"name": user.name, "phone": user.phone}


def account(request, path, d, user, config):
    require(user, "LOGIN_REQUIRED", 401)
    verb = request.method
    parts = path.split("/")
    if path == "me" and verb == "PATCH":
        user.name = string(d.get("name"), 2)
        user.marketing = d.get("marketing") is True
        user.save()
        return {"name": user.name}
    if path == "me/rewards" and verb == "GET":
        return (
            list(user.coupon_set.filter(remaining__gt=0).values("code", "percent"))
            + [
                dict(**r, share=True)
                for r in user.referrals.filter(remaining__gt=0).values(
                    "code", "percent"
                )
            ]
            if config.modules.get("rewards")
            else []
        )
    if parts[:2] == ["me", "addresses"]:
        if verb == "POST":
            user.address_set.create(data=s.address(d))
        elif verb in ["PATCH", "DELETE"]:
            item = user.address_set.get(pk=integer(parts[-1]))
            if verb == "DELETE":
                item.delete()
            else:
                item.data = s.address(d)
                item.save()
        else:
            require(verb == "GET")
        return list(user.address_set.values("id", "data"))
    if parts[:2] == ["me", "orders"]:
        if path == "me/orders" and verb == "GET":
            return [order_view(o) for o in user.order_set.order_by("-id")[:100]]
        order = user.order_set.get(number=parts[2])
        if verb == "POST" and parts[-1] == "return":
            require(
                order.status == "delivered"
                and (now() - datetime.fromisoformat(order.timeline[-1]["time"])).days
                < 14,
                "RETURN_UNAVAILABLE",
            )
            m.ReturnRequest.objects.create(
                order=order,
                reason=string(d.get("reason"), 3, 250),
                exchange=d.get("exchange") is True,
            )
        else:
            require(verb == "GET")
        view = order_view(order)
        if order.status == "delivered":
            view["review_token"] = signing.dumps(order.number, salt="review")
        return view
    if parts[0] == "wishlist" and config.modules.get("wishlist"):
        if verb == "POST":
            user.wishlist_set.get_or_create(
                product=s.products(config).get(pk=integer(d.get("product_id")))
            )
        elif verb == "DELETE":
            user.wishlist_set.filter(product_id=integer(parts[-1])).delete()
        else:
            require(verb == "GET")
        return [
            s.product_view(p)
            for p in s.products(config).filter(wishlist__customer=user)
        ]
    if path == "stock-alerts" and verb == "POST" and config.modules.get("alerts"):
        user.alert_set.get_or_create(
            variant=m.Variant.objects.get(
                pk=integer(d.get("variant_id")), active=True, stock=0
            )
        )
        return {"saved": True}
    require(False, "NOT_FOUND", 404)


def orders(request, path, d):
    parts = path.split("/")
    if path == "orders/track" and request.method in ["GET", "POST"]:
        q = request.GET if request.method == "GET" else d
        order = m.Order.objects.get(
            number=string(q.get("number")).upper(),
            customer__phone=phone(q.get("phone")),
        )
        return dict(
            number=order.number,
            status=order.status,
            timeline=order.timeline,
            tracking=order.tracking,
        )
    token = request.headers.get("X-Signed-Token") or request.session.get(
        "order:" + parts[1], ""
    )
    if token:
        require(
            signing.loads(token, salt="order", max_age=86400) == parts[1],
            "FORBIDDEN",
            403,
        )
        order = m.Order.objects.get(number=parts[1])
    else:
        order = m.Order.objects.get(
            number=parts[1], customer_id=request.session.get("customer")
        )
    if request.method == "GET":
        return order_view(order)
    require(
        request.method == "POST" and order.status == "awaiting_payment",
        "NOT_PAYABLE",
        409,
    )
    if parts[-1] == "transfer-proof" and order.method == "instapay_manual":
        order.reference = string(d.get("reference", ""), 0, 64)
        if d.get("proof_image"):
            order.proof = upload(d["proof_image"])
        require(order.reference or order.proof)
        order.attention = True
        with transaction.atomic():
            locked = m.Order.objects.select_for_update().get(pk=order.pk)
            require(
                locked.status == "awaiting_payment"
                and not locked.reference
                and not locked.proof,
                "NOT_PAYABLE",
                409,
            )
            order.save(update_fields=["proof", "reference", "attention"])
        return order_view(order)
    if path.endswith("/payment/start") and order.method not in [
        "cod",
        "instapay_manual",
    ]:
        from .providers import paymob

        return paymob(order)
    require(False, "NOT_FOUND", 404)


def dispatch(request, path):
    require(
        hmac.compare_digest(
            request.headers.get("X-Internal-Secret", "").encode(),
            settings.INTERNAL_SECRET.encode(),
        ),
        "FORBIDDEN",
        403,
    )
    verb = request.method
    ip = request.headers.get("X-Client-IP", request.META.get("REMOTE_ADDR", "local"))
    if request.headers.get("X-Client-IP") or verb != "GET":
        limit("store:" + ip, 300)
    if path in ["orders/track", "checkout", "auth/otp/request", "auth/otp/verify"]:
        limit(path + ip, 15)
    config = m.StoreSettings.objects.get(pk=1)
    user = m.Customer.objects.filter(pk=request.session.get("customer")).first()
    d = request.data
    require(isinstance(d, dict))
    if path.startswith("auth/"):
        return auth(request, path, d, user)
    if path.split("/")[0] in ["me", "wishlist", "stock-alerts"]:
        return account(request, path, d, user, config)
    if path.startswith("orders/"):
        return orders(request, path, d)
    if path.split("/")[0] == "cart" or path == "gift/quote":
        return basket(request, path, d, config, user)
    if path == "checkout" and verb == "POST":
        order = s.checkout(
            session_cart(request, user),
            config,
            d,
            request.headers.get("Idempotency-Key"),
        )
        request.session["order:" + order.number] = signing.dumps(
            order.number, salt="order"
        )
        return order_view(order)
    if path == "gift/finder" and verb == "POST" and config.modules.get("finder"):
        candidates = [
            s.product_view(x)
            for x in s.products(config).filter(
                variants__price__lte=integer(
                    d.get("budget_max_piasters", d.get("budget"))
                ),
                variants__stock__gt=0,
            )
        ]
        return sorted(
            candidates,
            key=lambda x: (
                x["category"] == d.get("category"),
                x["collection"] == d.get("style"),
            ),
            reverse=True,
        )[:3]
    if path in ["reviews/prepare", "reviews"] and config.modules.get("reviews"):
        token = request.GET.get("token") if verb == "GET" else d.get("token")
        order = m.Order.objects.get(
            number=signing.loads(string(token, 1, 512), salt="review", max_age=2592000),
            status="delivered",
        )
        if path == "reviews/prepare" and verb == "GET":
            return order.items
        require(verb == "POST")
        pid = integer(d.get("product_id"))
        require(pid in [x["product_id"] for x in order.items])
        m.Review.objects.create(
            order=order,
            product_id=pid,
            rating=integer(d.get("rating"), 1, 5),
            text=string(d.get("text"), 2, 800),
            photo=upload(d["photo"]) if d.get("photo") else "",
        )
        return {"saved": True}
    require(verb == "GET", "METHOD_NOT_ALLOWED", 405)
    return public(path, request.GET, config)


@api_view(["GET", "POST", "DELETE", "PATCH", "PUT"])
def api(request, path):
    try:
        return Response(dispatch(request, path))
    except (ObjectDoesNotExist, signing.BadSignature):
        return Response({"code": "NOT_FOUND"}, 404)
    except (ValueError, KeyError, IndexError, OverflowError):
        return Response({"code": "VALIDATION_FAILED"}, 400)
    except IntegrityError:
        return Response({"code": "CONFLICT"}, 409)
