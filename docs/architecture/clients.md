# LUMA · clients

clients لتهيئة بيانات المتجر التجريبي عبر configure_store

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

- [demo/store.json](../../ops/clients/demo/store.json)

[مخطط النظام](../ARCHITECTURE.md)
