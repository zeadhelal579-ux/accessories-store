# LUMA · back-end

Django لإدارة العملاء والمخزون والطلبات والمهام

## حدود المسؤولية

تعالج front-end/app/[[...path]]/page.tsx واجهة المتجر. تمر الطلبات عبر وسيط Next.js إلى /api/v1 في back-end/config/urls.py ثم store/api.py وservices.py.

المنتج له خيارات ومخزون. تتحول بنود السلة إلى طلب بسعر وشحن محسوبين على الخادم. تُدار الجداول عبر store/migrations مع SQLite للعرض وPostgreSQL للتشغيل المتزامن.

## التعامل مع الإخفاق

عند نفاد الكمية حدّث السلة وأعد حساب الإجمالي. تتطلب مهام الخلفية Celery وRedis وتعالج providers.py تكاملات الشحن والإشعارات بإعداد مستقل.

## التشغيل والاختبار

Node 24 وnpm وuv وPython 3.13 وBash. يفتح Django على 8100 والواجهة على 3000. استخدم بيئة محلية خالية من مفاتيح المزودين. الأمر يطبق الترحيلات ويجهّز بيانات المتجر التجريبي في SQLite.

بعد التثبيت شغّل من الجذر داخل بيئة المشروع

```bash
(cd back-end && .venv/bin/python manage.py test) && npm --prefix front-end run check
```

## ملفات التنفيذ والرموز

- [config/__init__.py](../../back-end/config/__init__.py)
- [config/celery.py](../../back-end/config/celery.py)
- [config/settings.py](../../back-end/config/settings.py)
- [config/urls.py](../../back-end/config/urls.py) — `media`، `admin/reports/`، `admin/`، `api/v1/<path:path>`، `webhooks/<slug:provider>`، `health`
- [config/wsgi.py](../../back-end/config/wsgi.py)
- [manage.py](../../back-end/manage.py)
- [pyproject.toml](../../back-end/pyproject.toml)
- [store/__init__.py](../../back-end/store/__init__.py)
- [store/admin.py](../../back-end/store/admin.py) — `VariantInline`، `Products`، `Inventory`، `action`، `apply`، `Orders`، `waybill`، `has_add_permission`، `has_delete_permission`، `receipt`، `get_urls`، `awb`، `proof`، `Events`، `has_add_permission`، `Reviews`، `report`، `<int:pk>/awb/`، `<int:pk>/proof/`
- [store/api.py](../../back-end/store/api.py) — `upload`، `limit`، `order_view`، `named`، `public`، `session_cart`، `basket`، `auth`، `account`، `orders`، `dispatch`، `api`
- [store/management/__init__.py](../../back-end/store/management/__init__.py)
- [store/management/commands/__init__.py](../../back-end/store/management/commands/__init__.py)
- [store/management/commands/bootstrap.py](../../back-end/store/management/commands/bootstrap.py) — `Command`، `handle`، `provision_roles`
- [store/management/commands/configure_store.py](../../back-end/store/management/commands/configure_store.py) — `Command`، `add_arguments`، `handle`
- [store/management/commands/enroll_staff.py](../../back-end/store/management/commands/enroll_staff.py) — `Command`، `add_arguments`، `handle`
- [store/management/commands/seed.py](../../back-end/store/management/commands/seed.py) — `Command`، `handle`
- [store/migrations/0001_initial.py](../../back-end/store/migrations/0001_initial.py) — `Migration`
- [store/migrations/0002_card_gift_stock_order_analytics_consent_order_awb_and_more.py](../../back-end/store/migrations/0002_card_gift_stock_order_analytics_consent_order_awb_and_more.py) — `Migration`
- [store/migrations/0003_coupon_referrer.py](../../back-end/store/migrations/0003_coupon_referrer.py) — `Migration`
- [store/migrations/0004_storesettings_headline_storesettings_headline_en_and_more.py](../../back-end/store/migrations/0004_storesettings_headline_storesettings_headline_en_and_more.py) — `Migration`
- [store/migrations/__init__.py](../../back-end/store/migrations/__init__.py)
- [store/models.py](../../back-end/store/models.py) — `number`، `modules`، `StoreSettings`، `save`، `Named`، `__str__`، `Meta`، `Category`، `Collection`، `Page`، `Product`، `Variant`، `__str__`، `Governorate`، `Area`، `Card`، `Gift`، `Customer`، `__str__`، `BlockedPhone`، `Address`، `Coupon`، `Cart`، `Order`، `__str__`، `ReturnRequest`، `Wishlist`، `Meta`، `Alert`، `Meta`، `Review`، `Meta`، `Event`
- [store/providers.py](../../back-end/store/providers.py) — `send`، `whatsapp`، `paymob`، `shipment`، `signature`، `first`، `payment_callback`، `webhook`، `conversion`
- [store/services.py](../../back-end/store/services.py) — `require`، `string`، `integer`، `phone`، `address`، `methods`، `products`، `image`، `product_view`، `quote`، `timeline`، `checkout`، `enqueue`، `transition`
- [store/tasks.py](../../back-end/store/tasks.py) — `maintain`، `deliver`
- [store/tests.py](../../back-end/store/tests.py) — `setup_store`، `ApiTests`، `setUp`، `call`، `add`، `order`، `login`، `test_public_routes`، `test_seed_idempotent`، `test_cart`، `test_discount_shipping`، `test_rollback`، `test_idempotent`، `test_saved_cart_merge`، `test_referral`، `test_quote_does_not_change_cart`، `test_blocklist`، `test_validation`، `test_gift_capacity`، `test_cancel_once`، `test_bundle`، `test_manual`، `test_timeout`، `test_deliver_return_review`، `test_session`، `test_private_order`، `test_address_ownership`، `test_alerts_wishlist`، `test_finder`، `test_admin_permissions`، `test_duplicate_shipment`، `test_admin_login_required`، `ConcurrentCheckout`، `test_last_piece`، `buy`، `ProviderTests`، `setUp`، `test_boxes_and_cards`، `test_payment_callback`، `test_cod_confirmation`، `test_upload`، `test_price_snapshot`، `test_otp_enforced`، `test_stock_alert_outbox`

[مخطط النظام](../ARCHITECTURE.md)
