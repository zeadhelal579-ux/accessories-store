# LUMA | متجر الإكسسوارات والهدايا

يجمع المتجر اختيار الهدية ومراجعة تكلفة التوصيل ومتابعة الطلب في رحلة واحدة. المشتري يختار القطع، ومسؤول المتجر يدير المخزون والطلب من Django.

[الدليل المصوّر](docs/Project-Overview.pdf) · [مصدر قابل للتعديل](docs/Project-Overview.html) · [تقرير الفحص](CHECK-REPORT.md)

## تجربة العميل

من جذر المشروع على Linux باستخدام Python 3 شغّل

```bash
python3 -m http.server 9323 --bind 127.0.0.1 --directory front-deploy/public
```

افتح http://127.0.0.1:9323/ واضغط **zead** أو اكتب `zeadtest@gmail.com` و`12345`. الحساب عام ومحلي في العرض. أضف سوارًا بقيمة 180 جنيهًا واختر التوصيل للقاهرة ثم أكّد الطلب. يعرض الإيصال 215 جنيهًا شاملاً 35 جنيهًا للتوصيل ويقل المخزون قطعة.

أسعار وقطع افتراضية. لا تُرسل رسائل ولا يُطلب دفع أو شحن فعلي. [إعدادات Vercel والعرض](front-deploy/README.md)

## التشغيل من الجذر

افتح http://127.0.0.1:3000/account/login واضغط **zead** أسفل زر إرسال الكود لفتح العرض المعزول دون طلب رمز هاتف.

المتطلبات على Linux تشمل Bash وNode 24 وnpm وuv وPython 3.13 وBash. يفتح Django على 8100 والواجهة على 3000. استخدم بيئة محلية خالية من مفاتيح المزودين. الأمر يطبق الترحيلات ويجهّز بيانات المتجر التجريبي في SQLite.

```bash
bash demo.sh
```

العنوان عند تجهيز بيئة التطبيق http://127.0.0.1:3000 . أوقف التشغيل من نفس الطرفية باستخدام Ctrl+C.

## ملفات المشروع

[النطاق](docs/BLUEPRINT.md) · [التدفق](docs/FLOW.md) · [الاعتماديات](docs/TOOLS.md) · [المعمارية](docs/ARCHITECTURE.md) · [أمر التشغيل](RUN.txt)

- [front-end](docs/architecture/front-end.md) — واجهة Next.js للمتجر والسلة ومسار API الوسيط
- [back-end](docs/architecture/back-end.md) — Django لإدارة العملاء والمخزون والطلبات والمهام
- [clients](docs/architecture/clients.md) — clients لتهيئة بيانات المتجر التجريبي عبر configure_store
- [front-deploy](docs/architecture/front-deploy.md) — عرض مستقل للعميل

[مراجع التصميم الأصلية](docs/reference/) · [تقرير الاختبار السابق](docs/audit/REPORT.md)
