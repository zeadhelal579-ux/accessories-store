# LUMA · front-end

واجهة Next.js للمتجر والسلة ومسار API الوسيط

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

- [app/Store.tsx](../../front-end/app/Store.tsx) — `Store`، `fail`، `run`، `toggle`، `add`، `Header`، `language`، `Screen`
- [app/[[...path]]/page.tsx](../../front-end/app/%5B%5B...path%5D%5D/page.tsx) — `Route`، `detail`، `generateMetadata`، `Page`
- [app/account.tsx](../../front-end/app/account.tsx) — `Login`، `Addresses`، `Account`، `Status`، `Timeline`، `Tracking`، `OrderScreen`، `ReviewForm`
- [app/analytics.tsx](../../front-end/app/analytics.tsx) — `Queue`، `Metrics`، `google`، `init`، `track`، `Consent`، `choose`
- [app/api/[...path]/route.ts](../../front-end/app/api/%5B...path%5D/route.ts) — `proxy`
- [app/catalog.tsx](../../front-end/app/catalog.tsx) — `Save`، `Grid`، `Countdown`، `Catalog`، `Details`، `Finder`
- [app/checkout.tsx](../../front-end/app/checkout.tsx) — `Lines`، `change`، `Wrapping`، `Totals`، `Empty`، `Basket`، `AddressFields`، `Checkout`، `submit`
- [app/error.tsx](../../front-end/app/error.tsx) — `ErrorPage`
- [app/internal/revalidate/route.ts](../../front-end/app/internal/revalidate/route.ts) — `POST`
- [app/layout.tsx](../../front-end/app/layout.tsx) — `Layout`
- [app/not-found.tsx](../../front-end/app/not-found.tsx) — `Missing`
- [app/robots.ts](../../front-end/app/robots.ts) — `robots`
- [app/server.ts](../../front-end/app/server.ts) — `read`
- [app/shop.tsx](../../front-end/app/shop.tsx) — `api`، `Shop`، `useShop`، `fields`، `go`
- [app/sitemap.ts](../../front-end/app/sitemap.ts) — `sitemap`
- [app/types.ts](../../front-end/app/types.ts) — `Named`، `Group`، `Config`، `Product`، `Catalog`، `Review`، `Line`، `Cart`، `Order`، `Gov`، `Gift`، `Address`، `User`، `Props`
- [next-env.d.ts](../../front-end/next-env.d.ts)
- [next.config.mjs](../../front-end/next.config.mjs)
- [package.json](../../front-end/package.json)
- [postcss.config.mjs](../../front-end/postcss.config.mjs)
- [tsconfig.json](../../front-end/tsconfig.json)

[مخطط النظام](../ARCHITECTURE.md)
