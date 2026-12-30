# LUMA | معمارية التنفيذ

```mermaid
flowchart LR
  A["Next.js"] -->|HTTP| B["Django"] --> C["PostgreSQL"]
```

تعالج front-end/app/[[...path]]/page.tsx واجهة المتجر. تمر الطلبات عبر وسيط Next.js إلى /api/v1 في back-end/config/urls.py ثم store/api.py وservices.py.

المنتج له خيارات ومخزون. تتحول بنود السلة إلى طلب بسعر وشحن محسوبين على الخادم. تُدار الجداول عبر store/migrations مع SQLite للعرض وPostgreSQL للتشغيل المتزامن.

## فصل البيئات

ملفات Caddy والنسخ الاحتياطي موجودة في ops. تُحاكي التجربة سلة منفصلة. أسعار وقطع افتراضية. لا تُرسل رسائل ولا يُطلب دفع أو شحن فعلي. لا تُضاف بيانات دخول العرض إلى مخزن الهوية الفعلي.

## مراجع التنفيذ

- [front-end](architecture/front-end.md) — واجهة Next.js للمتجر والسلة ومسار API الوسيط
- [back-end](architecture/back-end.md) — Django لإدارة العملاء والمخزون والطلبات والمهام
- [clients](architecture/clients.md) — clients لتهيئة بيانات المتجر التجريبي عبر configure_store
- [front-deploy](architecture/front-deploy.md) — عرض مستقل للعميل
