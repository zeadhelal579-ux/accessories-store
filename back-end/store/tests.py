# Integration and concurrency tests use Django's disposable test database.
import json
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from unittest.mock import patch

from django.conf import settings
from django.core.cache import cache
from django.core.management import call_command
from django.db import connection, connections
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.utils.timezone import now
from rest_framework.exceptions import APIException

from . import models as m
from . import services as s
from . import tasks


def setup_store():
    call_command("seed")
    area = m.Area.objects.order_by("id").first()
    return {
        "customer": {"name": "Test User", "phone": "01000000000"},
        "payment_method": "cod",
        "address": {
            "area_id": area.id,
            "governorate_id": area.governorate_id,
            "street": "Test address",
            "landmark": "Test landmark",
        },
    }


@override_settings(
    DEBUG=True,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "store-audit",
        }
    },
)
class ApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.data = setup_store()
        self.variant = m.Variant.objects.first()
        self.key = str(uuid.uuid4())
        self.client = Client(HTTP_X_INTERNAL_SECRET=settings.INTERNAL_SECRET)

    def call(self, path, body=None, method="POST", expected=200):
        r = self.client.generic(
            method,
            "/api/v1/" + path,
            json.dumps(body or {}) if method != "GET" else b"",
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY=self.key,
        )
        self.assertEqual(r.status_code, expected, r.content[:150])
        return r.json()

    def add(self):
        return self.call("cart/items", {"variant_id": self.variant.id})

    def order(self):
        self.add()
        self.call("checkout", self.data)
        return m.Order.objects.get()

    def login(self):
        d = {"phone": self.data["customer"]["phone"]}
        code = self.call("auth/otp/request", d)["demo_code"]
        self.call("auth/otp/verify", {**d, "code": code})
        return code

    def test_public_routes(self):
        for path in [
            "home",
            "categories",
            "collections",
            "store/config",
            "gift/options",
            "geo/governorates",
            "products",
            "products/sun-pendant",
            "products/sun-pendant/related",
            "products/sun-pendant/reviews",
            "pages/returns",
            "sitemap-data",
        ]:
            self.call(path, method="GET")

    def test_seed_idempotent(self):
        call_command("seed")
        self.assertEqual(m.Product.objects.count(), 9)
        self.assertEqual(m.Governorate.objects.count(), 27)

    def test_cart(self):
        self.add()
        self.add()
        path = "cart/items/" + str(self.variant.pk)
        self.assertEqual(
            self.call(path, {"quantity": 3}, "PATCH")["totals"]["subtotal"],
            3 * self.variant.price,
        )
        self.assertEqual(self.call(path, method="DELETE")["items"], [])

    def test_discount_shipping(self):
        self.add()
        self.call("cart/coupon", {"code": "luma10"})
        self.call("cart/gift", {"gift_id": m.Gift.objects.first().id}, "PUT")
        self.assertEqual(
            self.call("checkout", {**self.data, "total": 1})["total"], 73600
        )

    def test_rollback(self):
        self.add()
        self.call("checkout", {**self.data, "expected_total": 1}, expected=409)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 15)
        self.assertFalse(m.Order.objects.exists())

    def test_idempotent(self):
        order = self.order()
        self.assertEqual(order.number, self.call("checkout", self.data)["number"])
        self.call("checkout", {**self.data, "notes": "changed"}, expected=409)
        self.assertEqual(m.Order.objects.count(), 1)

    def test_saved_cart_merge(self):
        self.login()
        self.add()
        self.call("auth/logout")
        self.add()
        self.login()
        cart = self.call("cart", method="GET")
        self.assertEqual(cart["items"][0]["quantity"], 2)

    def test_referral(self):
        first = self.order()
        for status in ["confirmed", "preparing", "shipped", "delivered"]:
            s.transition(first.pk, status)
        code = first.customer.referrals.get().code
        self.key = str(uuid.uuid4())
        self.add()
        self.call("cart/coupon", {"code": code})
        self.call("checkout", self.data, expected=409)
        self.data["customer"]["phone"] = "01100000000"
        number = self.call("checkout", self.data)["number"]
        new = m.Order.objects.get(number=number)
        self.assertEqual(new.total, 67100)
        for status in ["confirmed", "preparing", "shipped", "delivered"]:
            s.transition(new.pk, status)
        self.assertEqual(first.customer.coupon_set.count(), 2)

    def test_quote_does_not_change_cart(self):
        gift = m.Gift.objects.first()
        result = self.call(
            "gift/quote",
            {
                "box_id": gift.id,
                "items": [{"variant_id": self.variant.id, "quantity": 2}],
            },
        )
        self.assertEqual(result["totals"]["total"], 2 * self.variant.price + gift.price)
        self.assertFalse(self.call("cart", method="GET")["items"])

    def test_blocklist(self):
        m.BlockedPhone.objects.create(phone="+201000000000")
        self.add()
        self.call("checkout", self.data, expected=403)

    def test_validation(self):
        for n in [0, -1, 11, True, {}, None]:
            self.call(
                "cart/items",
                {"variant_id": self.variant.pk, "quantity": n},
                expected=400,
            )
        self.call("checkout", self.data, expected=409)
        self.call("checkout", {**self.data, "payment_method": "wallet"}, expected=400)

    def test_gift_capacity(self):
        self.call("cart/items", {"variant_id": self.variant.id, "quantity": 4})
        self.call("cart/gift", {"gift_id": m.Gift.objects.first().pk}, "PUT", 400)

    def test_cancel_once(self):
        order = self.order()
        for _ in range(2):
            s.transition(order.pk, "cancelled")
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 15)
        with self.assertRaises(APIException):
            s.transition(order.pk, "shipped")

    def test_bundle(self):
        second = m.Variant.objects.last()
        self.variant.product.components.add(second)
        order = self.order()
        second.refresh_from_db()
        self.assertEqual(second.stock, 14)
        s.transition(order.pk, "cancelled")
        second.refresh_from_db()
        self.assertEqual(second.stock, 15)

    def test_manual(self):
        m.StoreSettings.objects.update(instapay_handle="demo")
        self.data["payment_method"] = "instapay_manual"
        order = self.order()
        with self.assertRaises(APIException):
            s.transition(order.pk, "confirmed")
        self.call("orders/" + order.number + "/transfer-proof", {"reference": "sample"})
        self.assertTrue(s.transition(order.pk, "confirmed").paid)

    def test_timeout(self):
        m.StoreSettings.objects.update(instapay_handle="demo")
        self.data["payment_method"] = "instapay_manual"
        order = self.order()
        m.Order.objects.update(created=now() - timedelta(hours=2))
        tasks.maintain()
        order.refresh_from_db()
        self.assertEqual(order.status, "cancelled")

    def test_deliver_return_review(self):
        order = self.order()
        for target in ["confirmed", "preparing", "shipped", "delivered"]:
            s.transition(order.pk, target)
        self.login()
        self.assertEqual(len(self.call("me/rewards", method="GET")), 2)
        path = "me/orders/" + order.number
        token = self.call(path, method="GET")["review_token"]
        self.call(
            "reviews",
            dict(
                token=token, rating=5, text="Great", product_id=self.variant.product_id
            ),
        )
        self.assertFalse(m.Review.objects.get().approved)
        self.call(path + "/return", dict(reason="Wrong size", exchange=True))
        self.assertTrue(m.ReturnRequest.objects.get().exchange)

    def test_session(self):
        self.call("me/orders", method="GET", expected=401)
        code = self.login()
        self.call(
            "auth/otp/verify", {"phone": "01000000000", "code": code}, expected=400
        )
        self.call("auth/logout")
        self.call("me/addresses", method="GET", expected=401)

    def test_private_order(self):
        order = self.order()
        self.call("orders/" + order.number, method="GET")
        self.client = Client(HTTP_X_INTERNAL_SECRET=settings.INTERNAL_SECRET)
        self.call("orders/" + order.number, method="GET", expected=404)
        self.assertEqual(Client().get("/api/v1/cart").status_code, 403)

    def test_address_ownership(self):
        self.login()
        aid = self.call("me/addresses", self.data["address"])[0]["id"]
        self.call("auth/logout")
        self.data["customer"]["phone"] = "01100000000"
        self.login()
        self.call("me/addresses/" + str(aid), method="DELETE", expected=404)

    def test_alerts_wishlist(self):
        self.login()
        self.call("wishlist", {"product_id": self.variant.product_id})
        self.assertEqual(len(self.call("wishlist", method="GET")), 1)
        m.Variant.objects.update(stock=0)
        self.call("stock-alerts", {"variant_id": self.variant.id})
        self.call("cart/items", {"variant_id": self.variant.id}, expected=409)

    def test_finder(self):
        result = self.call(
            "gift/finder", {"style": "gold", "category": "rings", "budget": 50000}
        )
        self.assertEqual(result[0]["slug"], "wave-ring")

    def test_admin_permissions(self):
        from django.contrib.auth import get_user_model

        user = get_user_model().objects.create_user("operator", is_staff=True)
        self.client.force_login(
            user, backend="django.contrib.auth.backends.ModelBackend"
        )
        self.assertEqual(self.client.get("/admin/reports/").status_code, 403)
        user.is_superuser = True
        user.save()
        self.assertEqual(self.client.get("/admin/reports/").status_code, 200)

    @patch.dict(
        os.environ, {"BOSTA_SECRET": "test-only", "BOSTA_STATES": '{"1":"shipped"}'}
    )
    def test_duplicate_shipment(self):
        order = self.order()
        s.transition(order.pk, "confirmed")
        s.transition(order.pk, "preparing")
        m.Order.objects.update(courier="Bosta", tracking="123")
        for _ in range(2):
            r = self.client.post(
                "/webhooks/bosta",
                {"state": 1, "trackingNumber": "123"},
                content_type="application/json",
                HTTP_AUTHORIZATION="test-only",
            )
            self.assertEqual(r.status_code, 200)
        order.refresh_from_db()
        self.assertEqual(len(order.timeline), 4)

    def test_admin_login_required(self):
        self.assertEqual(self.client.get("/admin/").status_code, 302)


class ConcurrentCheckout(TransactionTestCase):
    def test_last_piece(self):
        if connection.vendor != "postgresql":
            self.skipTest("Requires PostgreSQL")
        data = setup_store()
        v = m.Variant.objects.first()
        m.Variant.objects.filter(pk=v.id).update(stock=1)
        carts = [m.Cart.objects.create(items={str(v.pk): 1}) for _ in range(2)]

        def buy(cart):
            try:
                s.checkout(cart, m.StoreSettings.objects.get(), data, str(uuid.uuid4()))
                return True
            except APIException:
                return False
            finally:
                connections.close_all()

        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(buy, carts)), 1)
        v.refresh_from_db()
        self.assertEqual(v.stock, 0)


@override_settings(
    DEBUG=True,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "store-audit",
        }
    },
)
class ProviderTests(TestCase):
    def setUp(self):
        cache.clear()
        self.data = setup_store()
        self.variant = m.Variant.objects.first()
        self.config = m.StoreSettings.objects.get()
        self.cart = m.Cart.objects.create(items={str(self.variant.pk): 1})

    def test_boxes_and_cards(self):
        box = m.Gift.objects.first()
        card = m.Card.objects.first()
        for choice in (box, card):
            choice.stock = 1
            choice.save()
        self.cart.gift = box
        self.cart.card = card
        self.cart.save()
        order = s.checkout(self.cart, self.config, self.data, str(uuid.uuid4()))
        self.assertEqual(order.total, 74000 + box.price + card.price)
        for choice in (box, card):
            choice.refresh_from_db()
            self.assertEqual(choice.stock, 0)
        s.transition(order.pk, "cancelled")
        for choice in (box, card):
            choice.refresh_from_db()
            self.assertEqual(choice.stock, 1)

    @patch.dict(
        os.environ,
        {
            "PAYMOB_SECRET": "test",
            "PAYMOB_PUBLIC": "test",
            "PAYMOB_HMAC": "test",
            "PAYMOB_CARD": "54",
            "SITE_URL": "https://example.invalid",
        },
    )
    @patch(
        "store.providers.send",
        return_value={"intention_order_id": 123, "client_secret": "dummy"},
    )
    def test_payment_callback(self, send):
        import hashlib
        import hmac

        from .providers import paymob

        self.data["payment_method"] = "card"
        order = s.checkout(self.cart, self.config, self.data, str(uuid.uuid4()))
        paymob(order)
        self.assertEqual(send.call_args.args[2]["amount"], 74000)
        obj = {
            "amount_cents": 74000,
            "created_at": "time",
            "currency": "EGP",
            "error_occured": False,
            "has_parent_transaction": False,
            "id": 42,
            "integration_id": 54,
            "is_3d_secure": True,
            "is_auth": False,
            "is_capture": False,
            "is_refunded": False,
            "is_standalone_payment": True,
            "is_voided": False,
            "order": {"id": 123},
            "owner": 90,
            "pending": False,
            "source_data": {"pan": "1111", "sub_type": "Visa", "type": "card"},
            "success": True,
        }
        mac = hmac.new(
            b"test",
            b"74000timeEGPfalsefalse4254truefalsefalsefalsetruefalse12390false1111Visacardtrue",
            hashlib.sha512,
        ).hexdigest()
        for _ in range(2):
            response = self.client.post(
                "/webhooks/paymob?hmac=" + mac,
                {"obj": obj},
                content_type="application/json",
            )
            self.assertEqual(response.status_code, 200)
        order.refresh_from_db()
        self.assertTrue(order.paid)
        self.assertEqual(len(order.timeline), 2)

    @patch.dict(os.environ, {"WA_SECRET": "demo"})
    def test_cod_confirmation(self):
        import hashlib
        import hmac

        order = s.checkout(self.cart, self.config, self.data, str(uuid.uuid4()))
        msg = {
            "id": "demo",
            "from": "201000000000",
            "button": {"payload": "CONFIRM:" + order.number},
        }
        body = json.dumps(
            {"entry": [{"changes": [{"value": {"messages": [msg]}}]}]}
        ).encode()
        signature = hmac.new(b"demo", body, hashlib.sha256).hexdigest()
        r = self.client.post(
            "/webhooks/whatsapp",
            body,
            content_type="application/json",
            HTTP_X_HUB_SIGNATURE_256="sha256=" + signature,
        )
        self.assertEqual(r.status_code, 200)
        order.refresh_from_db()
        self.assertEqual(order.status, "confirmed")

    def test_upload(self):
        import io

        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image

        from .api import upload

        output = io.BytesIO()
        Image.new("RGB", (12, 12)).save(output, "PNG")
        safe = upload(SimpleUploadedFile("test.png", output.getvalue()))
        self.assertEqual(Image.open(safe).format, "WEBP")
        with self.assertRaises(APIException):
            upload(SimpleUploadedFile("test.png", b"bad data"))

    def test_price_snapshot(self):
        order = s.checkout(self.cart, self.config, self.data, str(uuid.uuid4()))
        m.Variant.objects.update(price=1)
        order.refresh_from_db()
        self.assertEqual(order.items[0]["price"], 69000)

    def test_otp_enforced(self):
        from django.contrib.auth import get_user_model
        from django.test import RequestFactory
        from django_otp.admin import OTPAdminSite

        req = RequestFactory().get("/admin/")
        req.user = get_user_model().objects.create_user("staff", is_staff=True)
        req.user.is_verified = lambda: False
        self.assertFalse(OTPAdminSite().has_permission(req))

    def test_stock_alert_outbox(self):
        c = m.Customer.objects.create(phone="+201000000000")
        m.Alert.objects.create(customer=c, variant=self.variant)
        with (
            patch.dict(os.environ, {"WHATSAPP_TOKEN": "test"}),
            patch("store.providers.whatsapp") as send,
        ):
            tasks.maintain()
            tasks.maintain()
            self.assertEqual(send.call_count, 1)
