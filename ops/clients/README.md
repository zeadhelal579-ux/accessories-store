# إعداد المتجر التجريبي

يحتوي [store.json](demo/store.json) على إعدادات العرض. بعد تشغيل demo.sh يمكن إعادة تطبيقها من جذر المشروع على قاعدة التجربة المحلية.

```bash
(cd back-end && .venv/bin/python manage.py configure_store ../ops/clients/demo/store.json)
```

[تفاصيل الإعداد والاختبار](../../docs/architecture/clients.md) · [دليل المشروع](../../main.md)
