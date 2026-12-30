# Backend & Database Architecture — Accessories Platform

**الوثيقة:** 2 من 4 (overview ← **backend-database** ← frontend ← infrastructure)
**مبنية على:** `architecture-overview.md` (العقد) + `tools.md` + `blueprint.md` + `flows.md` + Discovery Report
**Mode:** Full — **آخر تحديث:** 15 نوفمبر 2026
**مكانها في الريبو:** `docs/deep/backend-database-architecture.md`

**علامات الثقة:** ✅ اتحقق منه من مصدر رسمي. ⚠️ مصدر ثانوي أو يتأكد وقت التثبيت. *(افتراض)* قرار أو رقم مني محتاج موافقتك.

---

## 1. أهداف الوثيقة (Goals)

الوثيقة دي هي **مخطط التنفيذ التفصيلي للـ backend وقاعدة البيانات**: كل ملف هيتكتب في `backend/`، وكل جدول، وكل endpoint، وإزاي كل feature بتمشي من أول ضغطة لحد الـ database. بيقراها أنت وأداة كتابة الكود، ولازم أي ملف يتكتب منها من غير ما حد يسأل سؤال.

**أولويات التصميم بالترتيب** (لو اتعارضت أولويتين، الأعلى بتكسب):

1. **صحة الفلوس والمخزون:** كل حاجة بتمس سعر أو مخزون أو حالة طلب بتحصل جوه transaction واحدة وبقاعدة مكتوبة، لأن غلطة هنا بتكلّف أكتر من أي بطء.
2. **مطابقة العقد حرفيًا:** أسماء الـ endpoints والحقول والأخطاء والأحداث زي `architecture-overview.md` بالظبط (`API-01..53`). أي اختلاف بيتسجل كـ Blueprint delta مش بيتعمل بالصمت.
3. **الـ side effects ما توقفش الطلب ولا تتكرر:** الواتساب والشحن والـ Pixels كلها بعد الـ commit، في Celery، وكل مهمة تتنفذ مرتين من غير ضرر (idempotent).
4. **إعادة الاستخدام لكل عميل:** الاختلاف بين العملاء بالـ Config ثم Adapter ثم Extension، ومفيش `if client == ...` في الـ core أبدًا.
5. **أبسط تشغيل لمطور واحد:** modular monolith، من غير microservices.

**الوثيقة دي بتغطي:** الـ Django project بالكامل (`backend/`)، والـ 55 جدول، والـ 53 endpoint (API-01..API-53)، وشاشات الإدارة الـ16 (P-22..P-37). **ملفات تانية بتغطي الباقي:** `architecture-overview.md` (العقد المشترك)، `frontend-architecture.md` (Next.js و`API-54` والـ BFF)، `infrastructure-deployment.md` (Dockerfile، Compose، Caddy، الـ CI/CD والـ backups).

**قراءة الوثيقة:** كل رقم `API-nn` و`P-nn` و`LD-nn` و`BD-nn` و`OQ-nn` بيشاور على `architecture-overview.md`. أرقام `W-nn` (walkthroughs) و`I-nn` (invariants) و`T-nn` (جداول) بتتعرّف هنا.

---

## 2. الـ Tech stack وليه

الأدوات من `tools.md`، والإصدارات اتراجعت النهارده. ✅ = اتحقق من مصدر رسمي أو توثيق المكتبة، ⚠️ = يتأكد وقت التثبيت (`uv.lock` هو اللي بيثبّت الإصدار الفعلي).

| الاهتمام | الاختيار | الإصدار | التحقق | ليه (مربوط بالمشروع ده) |
|---|---|---|---|---|
| اللغة | Python | 3.13 | ✅ Django 6.1 بيدعم 3.12 و3.13 و3.14 | الإصدار الوسط من المدعوم، وأنت متعلم Python |
| الإطار | Django | 6.1.x | ✅ نزل 5 أغسطس 2026، الدعم العادي لأبريل 2027 والممتد لديسمبر 2027، وLTS (6.2) في أبريل 2027 | لوحة التحكم جاهزة (أكبر شغلانة في المتجر)، والـ ORM والـ migrations، وأمان أساسي |
| الـ API | Django REST Framework | 3.17.x | ✅ 3.17 بيدعم Django 6.0 رسميًا (3.17.1 في 24 مارس 2026). ⚠️ دعم Django 6.1 يتأكد (`OQ-08`) | throttling جاهز، serializers، الـ permissions |
| OpenAPI | `drf-spectacular` | ⚠️ | ⚠️ | بيولّد الـ schema اللي منه الـ frontend بيولّد الـ types (`LD-07`) |
| الفلترة | `django-filter` | ⚠️ | ⚠️ | فلاتر المنتجات (سعر، لون، خامة) من غير كود يدوي |
| قاعدة البيانات | PostgreSQL | 18.x | ✅ (من `tools.md`) | transactions و`select_for_update` وconstraints وpartial indexes وtrigram |
| الـ driver | `psycopg` (v3) | ⚠️ | ⚠️ | الـ driver الحديث الموصى به مع Django |
| المهام | Celery + Celery Beat | 5.6.x | ✅ | واتساب وشحن وretries ومهام مجدولة. بديل مرفوض: Django Tasks (بيوفر الـ API بس من غير worker) |
| Broker وcache | Redis | ⚠️ | ⚠️ | broker لـ Celery، وعدّادات الـ rate limit، وcache الـ sessions |
| التخزين | `django-storages[s3]` + `boto3` على Cloudflare R2 | ⚠️ | ⚠️ | صور عامة وإيصالات خاصة بـ signed URLs |
| الصور | `Pillow` | ⚠️ | ⚠️ | فحص النوع بالمحتوى، إزالة EXIF (فيها الموقع)، التصغير |
| أرقام الموبايل | `phonenumbers` | ⚠️ | ⚠️ | الرقم هو هوية العميل (`LD-03`) |
| HTTP للخدمات الخارجية | `httpx` | ⚠️ | ⚠️ | timeouts صريحة وسهل نعمله mock بـ `respx` |
| Retry | `tenacity` | ⚠️ | ⚠️ | اختياري: backoff لنداءات Paymob/Bosta/WhatsApp |
| تنظيف HTML | `nh3` | ⚠️ | ⚠️ | **جديد، مش في `tools.md`** (`BD-12`): تنظيف `body_html` لصفحات المحتوى (`OQ-10`) |
| 2FA للأدمن | `django-otp` | ⚠️ | ⚠️ | TOTP للأدمن (طلب الـ Discovery). خطوات الدمج مع الـ admin تتأكد |
| حماية دخول الأدمن | `django-axes` | ⚠️ | ⚠️ | اختياري موصى به: قفل بعد محاولات فاشلة |
| الإعدادات | `django-environ` | ⚠️ | ⚠️ | قراءة `.env` لكل عميل من غير تعديل كود |
| التشغيل | `gunicorn` + `whitenoise` | ⚠️ | ⚠️ | WSGI كفاية (مفيش WebSocket، قسم 8.1 في الـ overview) |
| الأخطاء | `sentry-sdk` | ⚠️ | ⚠️ | اختياري موصى به |
| شكل الأدمن | `django-unfold` | ⚠️ | ⚠️ | اختياري، **يتجرب دعم RTL قبل الاعتماد عليه** |
| استيراد وتصدير | `django-import-export` | ⚠️ | ⚠️ | اختياري: استيراد المنتجات من CSV |
| الاختبارات | `pytest` + `pytest-django` + `factory-boy` + `respx` | ⚠️ | ⚠️ | `respx` بيعمل mock لـ `httpx` (Paymob/Bosta/WhatsApp) |
| الجودة | `ruff` (+ `mypy` و`django-stubs` اختياري) | ⚠️ | ⚠️ | lint وformat بأداة واحدة |
| الإدارة | `uv` | ⚠️ | ⚠️ | python + packages + lockfile |

**3 ميزات في Django 6.1 اتحققت من الـ release notes وهتتستخدم:**
- **`MAILERS`** بدل `EMAIL_*` المهجّرة (`BD-07`): إعدادات الإيميل بتتبني من متغيرات `SMTP_*` في `config/settings/base.py`.
- **`QuerySet.fetch_mode(models.FETCH_PEERS)`** كشبكة أمان في الـ selectors: لو حقل اتجاب lazily جوه loop، بيتحول من N+1 لـ 2 query. الأساس يفضل `select_related`/`prefetch_related` الصريح، والاختبارات بتحط حد أقصى لعدد الـ queries.
- **`ForeignKey.on_delete` على مستوى الـ DB** (`DB_CASCADE`): **مش هنستخدمها** في الجداول اللي عليها signals (الكتالوج مثلًا)، لأنها بتتخطى `pre_delete/post_delete` اللي بنعتمد عليها في تجديد الكاش.

---

## 3. الـ High-level architecture

### 3.1 طبقات الـ app الواحد

كل app في `apps/` بيتبع نفس الترتيب، والطلب بيمشي من فوق لتحت:

```mermaid
flowchart TD
  R["طلب من Next (headers + body)"] --> M["config/ + core/middleware.py: Request ID، السر الداخلي، client IP"]
  M --> V["views.py + serializers.py: النقل (transport): فحص الشكل بس"]
  V --> S["services.py: التطبيق (application): قواعد العمل، transaction.atomic"]
  S --> D["models.py + state_machine.py + pricing.py: الدومين: القواعد الخالصة والثوابت"]
  S --> Q["selectors.py: الوصول للبيانات: كل الـ queries"]
  S --> A["adapters/: الخدمات الخارجية"]
  S --> E["core/events.py: publish بعد الـ commit"]
  Q --> DB[("PostgreSQL")]
  E --> C["Celery: handlers + tasks"]
  A --> X["Paymob / Bosta / WhatsApp"]
```

| الطبقة | الملفات | مسؤوليتها | ممنوع عليها |
|---|---|---|---|
| Transport | `views.py`، `serializers.py`، `urls.py`، `webhooks.py` | تتأكد من شكل الطلب، تنادي service، ترجّع response بالشكل الموحد | أي business logic، أي query مباشر على الـ ORM |
| Application | `services.py`، `services/*.py`، `handlers.py`، `tasks.py` | القواعد بخطوات مرتبة، حدود الـ transaction، نداء الـ adapters، نشر الأحداث | قراءة request أو response، تكوين JSON |
| Domain | `models.py`، `state_machine.py`، `pricing.py`، `quiz.py`، `status_map.py` | القيود والثوابت، ودوال خالصة من غير DB ولا شبكة | نداء خدمات خارجية أو أي app تاني |
| Data access | `selectors.py` | كل الـ queries للقراءة بـ `select_related`/`prefetch_related` والـ indexes اللي بتخدمها | الكتابة |
| Integration | `adapters/*` | كل التعامل مع Paymob/Bosta/WhatsApp ورا واجهة موحدة | منطق الطلبات (بتترجم بس) |

**ليه الحدود هنا؟** الـ views رقيقة عشان نفس القاعدة (مثلًا "حجز المخزون") بتتنادى من الـ checkout ومن الـ admin ومن الـ tasks. وعشان الـ selectors مفصولة، أي query بطيء مكانه معروف وبيتفهرس في مكان واحد. والـ adapters مفصولة عشان تبديل Paymob بـ Kashier ما يلمسش `orders`.

### 3.2 قاعدة الاعتماد بين الـ apps (الأهم في الوثيقة)

كل app بيعتمد على اللي **تحته** بس. الاستيراد لفوق ممنوع، وبيتبلّغ لفوق عن طريق الـ domain events (قسم 8.2 في الـ overview).

| الطبقة | الـ apps | بتعتمد على | ملاحظة |
|---|---|---|---|
| L0 | `core` | — | أدوات مشتركة، ما بتعرفش أي app تاني |
| L1 | `storefront_config`، `geo`، `notifications` | `core` | الـ config والمحافظات وإرسال الرسائل |
| L2 | `catalog`، `customers`، `shipping`، `payments` | `core`، `geo` (لـ customers وshipping) | `payments` وshipping ما يستوردوش `orders` (`BD-03`) |
| L3 | `inventory`، `promotions`، `gifting` | `catalog` (و`inventory` لـ gifting) | `gifting` ما تستوردش `orders` (`BD-02`) |
| L4 | `cart` | `catalog`، `inventory`، `promotions`، `gifting`، `shipping`، `customers` | |
| L5 | `orders` | `cart`، `payments`، `shipping`، `inventory`، `gifting`، `promotions`، `customers`، `geo` | قلب النظام |
| L6 | `reviews`، `wishlist`، `loyalty`، `analytics` | `orders`، `catalog`، `customers`، `promotions`، `notifications`، `shipping`، `geo` | الـ modules الاختيارية والتقارير |
| Composition roots | `config/`، أوامر `manage.py` | أي app | مسموح لهم يستوردوا من الكل لأنهم نقطة التجميع |

**8 قواعد بتتطبق:**
1. **R1:** الاستيراد لتحت بس. اختبار `tests/contract/test_api_catalog.py` بيفحص الاستيرادات بـ `ast` ويكسر الـ CI لو app استورد app أعلى منه.
2. **R2:** الـ FK لجدول في app أعلى بيتكتب بـ lazy reference نصي (`"orders.Order"`) من غير استيراد: `shipping_shipment.order` و`payments_payment.order` و`gifting_ordergift.order`.
3. **R3:** الـ app بتكتب جداولها هي بس. كتابة جدول app تانية بتتم عن طريق service بتاعتها (مثلًا `orders` بتنادي `inventory.services.reserve`).
4. **R4:** كل كتابة جوه `transaction.atomic` في الـ service، مش في الـ view.
5. **R5:** أي side effect (رسالة، شحنة، Pixel، revalidate) بيتجدول بـ `transaction.on_commit` ويتنفذ في Celery، والـ task لازم تكون idempotent.
6. **R6:** أي خدمة خارجية ورا Adapter (واجهة + implementation + Fake).
7. **R7:** الـ views ما بتستدعيش ORM. بتنادي `selectors` للقراءة و`services` للكتابة.
8. **R8:** **الـ config و`seed` و`check_deployment` هم composition roots**: بيستوردوا من أي app. `config/views.py` فيه الـ endpoints اللي بتجمّع بيانات من أكتر من app (API-02 وAPI-04 وAPI-11 وAPI-53)، لأن أي app تاني يمتلكها هيعكس الاعتماد.

### 3.3 إزاي الـ apps بتتكلم

| الاتجاه | الطريقة | مثال |
|---|---|---|
| لتحت (استدعاء مباشر) | `services` و`selectors` بتاعة الـ app الأسفل | `orders.services.checkout` ← `inventory.services.reserve()` |
| لفوق (إبلاغ) | `core.events.publish("payment.paid", {...})` بعد الـ commit، والـ app الأعلى مشتركة بـ `subscribe` في `apps.py` | `payments` ← `payment.paid` ← handler في `orders.handlers` |
| جانبي (نفس الطبقة) | ممنوع: لو احتجت، انزل الجزء المشترك لتحت أو استخدم event | `notifications` وgeo ما يعرفوش بعض |

**أحداث جديدة اتضافت أثناء التصميم** (محتاجة تتضاف لجدول 8.2 في الـ overview، `BD-13`): `customer.logged_in` (من `customers` بـ `{customer_id, cart_token}` عشان `cart` و`wishlist` يدمجوا)، و`whatsapp.button_pressed` (من `notifications` بـ `{order_number, action, wa_message_id}` عشان `orders` يعالج CONFIRM/EDIT_ADDRESS/CANCEL). وبقى payload الأحداث بيحمل بيانات كفاية (مثل `items` في `order.confirmed`) عشان المستهلك ما يحتاجش يستورد من الـ producer.

### 3.4 قواعد الـ transaction والـ side effects

- **الـ checkout** (`orders/services/checkout.py`) هو الـ transaction الأهم: الطلب والبنود والحجز والـ Payment وslot الـ idempotency في commit واحد. لو أي خطوة فشلت كله بيرجع.
- **الأحداث:** `publish()` بتسجل الحدث في ذاكرة الـ transaction الحالية وتبعته بعد الـ commit (`transaction.on_commit`) لـ Celery. لو الـ transaction رجعت، مفيش حدث.
- **الـ handlers:** كل handler بيتنفذ في task مستقلة بـ retry، فخطأ في handler ما يوقفش التاني. كل handler idempotent (بيفحص الحالة قبل ما يعمل).
- **شبكة الأمان:** مهام Reconciliation دورية (`payments.tasks`، `shipping.tasks`) بتصلح أي حاجة ضاعت: webhook اتأخر، أو شحنة محتاجة حالة.
- **الـ webhooks:** تحقق ← `core_webhookevent` (unique) ← `200` ← task. ما بنعالجش جوه الـ request.

### 3.5 نمط الـ Adapter

| الواجهة | ملف الواجهة | الـ implementations | الاختيار |
|---|---|---|---|
| الدفع | `payments/adapters/base.py` `PaymentAdapter` | `paymob`، `manual_transfer`، `cod`، `fake` | `registry.get_adapter(method)` حسب `payment_method` والإعدادات |
| الكورير | `shipping/adapters/base.py` `CourierAdapter` | `bosta`، `manual`، `fake` | `registry.get_courier()` حسب `StoreSettings.courier` |
| الرسائل | `notifications/adapters/base.py` `MessageAdapter` | `whatsapp`، `email`، `fake` | حسب قناة القالب |

**القاعدة:** الـ adapter بيترجم بس (طلب داخلي ← طلب المزود، ورد المزود ← dataclass داخلي). أي قاعدة عمل (متى نعمل شحنة، متى نكرر) في الـ service. و`fake.py` بيتفعّل في `dev` و`test` فبنشغّل الـ checkout كامل من غير حساب Paymob.


---

## 4. هيكل المشروع (Project structure)

### 4.1 الشجرة الكاملة

**229 ملف** بيتكتبوا بإيدك: 153 ليهم مواصفة كاملة، و76 مواصفة مختصرة (urls، apps.py، الاختبارات، ملفات الدخول). كل مجلد فيه `__init__.py` فاضي (علامة package) وما بيتعدّش. الـ Dockerfile والـ Compose وCaddy في `infrastructure-deployment.md`، وبيانات كل عميل في `clients/` (برّه `backend/`).

```text
backend/
├── apps/
│   ├── core/
│   │   ├── admin.py   # mixins الأدوار + شاشات AuditLog/WebhookEvent
│   │   ├── events.py   # نظام الـ domain events (publish/subscribe)
│   │   ├── exceptions.py   # شكل الخطأ الموحد وأخطاء الدومين
│   │   ├── idempotency.py   # منطق الـ Idempotency-Key
│   │   ├── images.py   # فحص الصور وإزالة EXIF والتصغير
│   │   ├── logging.py   # JSON logging وإخفاء البيانات الحساسة
│   │   ├── middleware.py   # Request ID + فحص السر الداخلي + client IP
│   │   ├── models.py   # IdempotencyKey, AuditLog, WebhookEvent
│   │   ├── openapi.py   # hooks الـ drf-spectacular (operationId = API-ID)
│   │   ├── pagination.py   # الـ pagination بصيغة items/total
│   │   ├── permissions.py   # صلاحية IsInternalCaller
│   │   ├── phone.py   # تطبيع أرقام الموبايل E.164
│   │   ├── storage.py   # تخزين R2 العام والخاص
│   │   ├── tasks.py   # revalidate + تنظيف الجداول المشتركة
│   │   ├── throttling.py   # scopes الـ rate limit
│   │   └── tokens.py   # الـ signed tokens
│   ├── storefront_config/
│   │   ├── management/
│   │   │   └── commands/
│   │   │       ├── check_deployment.py   # فحص المتغيرات والاتصالات
│   │   │       └── seed.py   # أمر seed (المحافظات، Owner، demo)
│   │   ├── admin.py   # شاشات P-35 (Content)
│   │   ├── admin_views.py   # ADM-04 (Store settings)
│   │   ├── models.py   # StoreSettings, Page, Banner, HomeSection
│   │   ├── sanitize.py   # تنظيف HTML صفحات المحتوى
│   │   ├── selectors.py   # قراءة الـ config والصفحات والبنرات
│   │   ├── serializers.py   # StoreConfig وPage
│   │   ├── services.py   # تجميع الـ config وتحديث الإعدادات
│   │   ├── urls.py   # مسارات الـ app
│   │   └── views.py   # API-01, API-03
│   ├── geo/
│   │   ├── admin.py   # إدارة المحافظات وخرائط الكورير
│   │   ├── models.py   # Governorate, City, Area, CourierAreaMap
│   │   ├── selectors.py   # قوائم المحافظات والمناطق
│   │   ├── serializers.py   # Governorate وArea
│   │   ├── services.py   # upsert المناطق وoverride الأدمن
│   │   ├── urls.py   # مسارات الـ app
│   │   └── views.py   # API-12
│   ├── notifications/
│   │   ├── adapters/
│   │   │   ├── base.py   # واجهة MessageAdapter
│   │   │   ├── email.py   # إيميل عبر MAILERS
│   │   │   ├── fake.py   # Fake للاختبار والتطوير
│   │   │   └── whatsapp.py   # تنفيذ WhatsApp Cloud API
│   │   ├── admin.py   # شاشة P-37
│   │   ├── apps.py   # تسجيل الـ handlers
│   │   ├── handlers.py   # مستهلك الأحداث وإرسال الرسائل
│   │   ├── models.py   # MessageTemplate, NotificationLog
│   │   ├── services.py   # إرسال القوالب وتسجيلها
│   │   ├── tasks.py   # الإرسال بـ retry وتحديث الحالات
│   │   ├── templates.py   # تعريف القوالب (الأسماء والمعاملات)
│   │   ├── urls.py   # مسارات الـ webhook
│   │   └── webhooks.py   # API-51 وAPI-52
│   ├── catalog/
│   │   ├── admin.py   # شاشات P-28 وP-30
│   │   ├── apps.py   # تسجيل الـ signals
│   │   ├── filters.py   # FilterSet للمنتجات
│   │   ├── models.py   # Category, Collection, CollectionProduct, Product, Variant, ProductMedia, OptionValue
│   │   ├── selectors.py   # قوائم المنتجات والبحث والتفاصيل
│   │   ├── serializers.py   # ProductCard, ProductDetail, Variant, Media
│   │   ├── services.py   # نشر المنتج، ملخص التقييم، best sellers
│   │   ├── signals.py   # تحديث search_text وإطلاق catalog.changed
│   │   ├── text.py   # تطبيع النص العربي للبحث
│   │   ├── urls.py   # مسارات الـ app
│   │   └── views.py   # API-05..09
│   ├── customers/
│   │   ├── admin.py   # شاشة P-34
│   │   ├── authentication.py   # SessionTokenAuthentication
│   │   ├── models.py   # Customer, Address, OTPChallenge, BlockedPhone
│   │   ├── otp.py   # توليد الـ OTP والتحقق منه
│   │   ├── selectors.py   # قراءة العملاء والعناوين
│   │   ├── serializers.py   # Customer وAddress
│   │   ├── services.py   # get_or_create، العناوين، الحظر
│   │   ├── tasks.py   # تنظيف الـ OTP والـ sessions
│   │   ├── urls.py   # مسارات الـ app
│   │   └── views.py   # API-27..31, API-34..37
│   ├── shipping/
│   │   ├── adapters/
│   │   │   ├── base.py   # واجهة CourierAdapter
│   │   │   ├── bosta.py   # تنفيذ Bosta
│   │   │   ├── fake.py   # Fake للاختبار والتطوير
│   │   │   ├── manual.py   # كورير يدوي بدون API
│   │   │   └── registry.py   # اختيار الـ adapter من الإعدادات
│   │   ├── admin.py   # شاشات المناطق والشحنات
│   │   ├── admin_views.py   # ADM-03 (Shipments board)
│   │   ├── models.py   # ShippingZone, ShippingZoneGovernorate, Shipment, ShipmentEvent
│   │   ├── selectors.py   # المناطق والشحنات النشطة
│   │   ├── services.py   # تقدير الشحن وإنشاء الشحنة
│   │   ├── status_map.py   # ترجمة حالات الكورير للحالات الداخلية
│   │   ├── tasks.py   # إنشاء الشحنة، polling، مزامنة المناطق
│   │   ├── urls.py   # مسار الـ webhook
│   │   └── webhooks.py   # API-50
│   ├── payments/
│   │   ├── adapters/
│   │   │   ├── base.py   # واجهة PaymentAdapter
│   │   │   ├── cod.py   # الدفع عند الاستلام
│   │   │   ├── fake.py   # Fake للاختبار والتطوير
│   │   │   ├── manual_transfer.py   # InstaPay اليدوي
│   │   │   ├── paymob.py   # تنفيذ Paymob (Intention + HMAC)
│   │   │   └── registry.py   # اختيار الـ adapter حسب طريقة الدفع
│   │   ├── admin.py   # شاشة P-26
│   │   ├── models.py   # Payment, PaymentAttempt, TransferProof
│   │   ├── selectors.py   # قراءة الدفعات
│   │   ├── services.py   # بدء الدفع ومعالجة النتائج والإيصالات
│   │   ├── tasks.py   # Reconciliation وانتهاء الدفع
│   │   ├── urls.py   # مسار الـ webhook
│   │   └── webhooks.py   # API-49
│   ├── inventory/
│   │   ├── admin.py   # شاشة P-29
│   │   ├── apps.py   # تسجيل الـ handlers
│   │   ├── handlers.py   # مستهلك order.cancelled/shipped/returned
│   │   ├── models.py   # InventoryItem, StockMovement
│   │   ├── selectors.py   # المتاح والمخزون المنخفض
│   │   └── services.py   # reserve/release/deduct/adjust
│   ├── promotions/
│   │   ├── admin.py   # شاشة P-31
│   │   ├── models.py   # Coupon, CouponRedemption, Promotion, BundleRule
│   │   ├── selectors.py   # قراءة الكوبونات والعروض النشطة
│   │   └── services.py   # تقييم الكوبون والـ bundles والشحن المجاني
│   ├── gifting/
│   │   ├── admin.py   # شاشة P-32
│   │   ├── models.py   # GiftBox, GiftCard, OrderGift, QuizRule
│   │   ├── quiz.py   # قواعد Gift Finder
│   │   ├── selectors.py   # العلب والكروت المتاحة
│   │   ├── serializers.py   # GiftSelection والخيارات
│   │   ├── services.py   # التحقق من الهدية والتسعير
│   │   ├── urls.py   # مسارات الـ app
│   │   └── views.py   # API-46..48
│   ├── cart/
│   │   ├── apps.py   # تسجيل الـ handlers
│   │   ├── handlers.py   # مستهلك customer.logged_in
│   │   ├── models.py   # Cart, CartItem
│   │   ├── pricing.py   # حساب الإجماليات (دوال خالصة)
│   │   ├── selectors.py   # تحميل السلة بالبنود
│   │   ├── serializers.py   # CartView
│   │   ├── services.py   # إدارة السلة والمزج عند الدخول
│   │   ├── tasks.py   # انتهاء السلات واسترجاع المتروكة
│   │   ├── urls.py   # مسارات الـ app
│   │   └── views.py   # API-13..21
│   ├── orders/
│   │   ├── services/
│   │   │   ├── checkout.py   # إنشاء الطلب (API-22)
│   │   │   ├── returns.py   # طلبات الاسترجاع والاستبدال
│   │   │   └── transitions.py   # تغيير حالة الطلب
│   │   ├── admin.py   # شاشات P-23 وP-27
│   │   ├── admin_views.py   # ADM-02 (COD queue)
│   │   ├── apps.py   # تسجيل الـ handlers
│   │   ├── handlers.py   # مستهلك payment.* وshipment.* وwhatsapp.*
│   │   ├── models.py   # Order, OrderItem, OrderStatusEvent, ReturnRequest, ReturnRequestItem
│   │   ├── numbering.py   # توليد رقم الطلب
│   │   ├── selectors.py   # قراءة الطلبات والتتبع
│   │   ├── serializers.py   # OrderView وTrackView وغيرهم
│   │   ├── state_machine.py   # الانتقالات المسموحة للحالات
│   │   ├── tasks.py   # انتهاء الطلبات والـ COD المعلّق وإنشاء الشحنة
│   │   ├── urls.py   # مسارات الـ app
│   │   └── views.py   # API-22..26, API-32, API-33, API-38
│   ├── reviews/
│   │   ├── admin.py   # شاشة P-33
│   │   ├── models.py   # Review, ReviewPhoto
│   │   ├── selectors.py   # قوائم التقييمات والملخص
│   │   ├── serializers.py   # ReviewView
│   │   ├── services.py   # إرسال التقييم والموافقة
│   │   ├── tasks.py   # طلب التقييم بعد التسليم
│   │   ├── urls.py   # مسارات الـ app
│   │   └── views.py   # API-10, API-44, API-45
│   ├── wishlist/
│   │   ├── apps.py   # تسجيل الـ handlers
│   │   ├── handlers.py   # مستهلك inventory.restocked وcustomer.logged_in
│   │   ├── models.py   # WishlistItem, StockAlert
│   │   ├── selectors.py   # قراءة المفضلة
│   │   ├── serializers.py   # عناصر المفضلة
│   │   ├── services.py   # المفضلة وتنبيهات الرجوع
│   │   ├── tasks.py   # تنظيف مفضلة الزوار القديمة
│   │   ├── urls.py   # مسارات الـ app
│   │   └── views.py   # API-40..43
│   ├── loyalty/
│   │   ├── admin.py   # إدارة الأكواد
│   │   ├── apps.py   # تسجيل الـ handlers
│   │   ├── handlers.py   # مستهلك order.delivered
│   │   ├── models.py   # RewardCoupon, Referral
│   │   ├── selectors.py   # قراءة أكواد العميل
│   │   ├── serializers.py   # RewardView
│   │   ├── services.py   # إصدار أكواد المكافأة والإحالة
│   │   ├── urls.py   # مسارات الـ app
│   │   └── views.py   # API-39
│   └── analytics/
│       ├── admin.py   # إدارة EventOutbox
│       ├── admin_views.py   # ADM-01 (Dashboard)
│       ├── apps.py   # تسجيل الـ handlers
│       ├── capi.py   # Meta CAPI وTikTok Events API
│       ├── handlers.py   # مستهلك order.confirmed
│       ├── models.py   # EventOutbox
│       ├── services.py   # التقارير وBest sellers
│       └── tasks.py   # إرسال الـ outbox وتحديث best sellers
├── config/
│   ├── settings/
│   │   ├── base.py   # الإعدادات المشتركة لكل البيئات
│   │   ├── dev.py   # إعدادات التطوير المحلي
│   │   ├── prod.py   # إعدادات الإنتاج (أمان وlogging)
│   │   └── test.py   # إعدادات الاختبار
│   ├── __init__.py   # بيحمّل Celery app مع Django
│   ├── celery.py   # Celery app وجدول Beat
│   ├── urls.py   # جذر الـ URLs وتركيب كل الـ apps
│   ├── views.py   # الـ views اللي بتجمّع من أكتر من app (API-02, 04, 11, 53)
│   └── wsgi.py   # نقطة دخول gunicorn
├── tests/
│   ├── core/
│   │   ├── test_exceptions.py   # اختبار exceptions
│   │   ├── test_idempotency.py   # اختبار idempotency
│   │   ├── test_middleware.py   # اختبار middleware
│   │   ├── test_phone.py   # اختبار phone
│   │   └── test_tokens.py   # اختبار tokens
│   ├── storefront_config/
│   │   ├── test_config_api.py   # اختبار config api
│   │   └── test_seed.py   # اختبار seed
│   ├── geo/
│   │   └── test_geo_api.py   # اختبار geo api
│   ├── notifications/
│   │   ├── test_templates.py   # اختبار templates
│   │   └── test_whatsapp_webhook.py   # اختبار whatsapp webhook
│   ├── catalog/
│   │   ├── test_catalog_api.py   # اختبار catalog api
│   │   ├── test_search_text.py   # اختبار search text
│   │   └── test_services.py   # اختبار services
│   ├── customers/
│   │   ├── test_addresses_api.py   # اختبار addresses api
│   │   ├── test_auth_api.py   # اختبار auth api
│   │   └── test_otp.py   # اختبار otp
│   ├── shipping/
│   │   ├── test_bosta_adapter.py   # اختبار bosta adapter
│   │   ├── test_shipping_webhook.py   # اختبار shipping webhook
│   │   └── test_status_map.py   # اختبار status map
│   ├── payments/
│   │   ├── test_payment_webhook.py   # اختبار payment webhook
│   │   ├── test_paymob_adapter.py   # اختبار paymob adapter
│   │   └── test_transfer_proof.py   # اختبار transfer proof
│   ├── inventory/
│   │   ├── test_concurrency.py   # اختبار concurrency
│   │   └── test_reservation.py   # اختبار reservation
│   ├── promotions/
│   │   └── test_coupons.py   # اختبار coupons
│   ├── gifting/
│   │   └── test_gifting.py   # اختبار gifting
│   ├── cart/
│   │   ├── test_cart_api.py   # اختبار cart api
│   │   └── test_pricing.py   # اختبار pricing
│   ├── orders/
│   │   ├── test_checkout.py   # اختبار checkout
│   │   ├── test_checkout_idempotency.py   # اختبار checkout idempotency
│   │   ├── test_cod_flow.py   # اختبار cod flow
│   │   ├── test_returns.py   # اختبار returns
│   │   ├── test_state_machine.py   # اختبار state machine
│   │   └── test_tracking.py   # اختبار tracking
│   ├── reviews/
│   │   └── test_reviews_api.py   # اختبار reviews api
│   ├── wishlist/
│   │   └── test_wishlist_api.py   # اختبار wishlist api
│   ├── loyalty/
│   │   └── test_rewards.py   # اختبار rewards
│   ├── analytics/
│   │   ├── test_capi_outbox.py   # اختبار capi outbox
│   │   └── test_reports.py   # اختبار reports
│   ├── contract/
│   │   ├── test_api_catalog.py   # اختبار api catalog
│   │   ├── test_enums.py   # اختبار enums
│   │   ├── test_error_shape.py   # اختبار error shape
│   │   └── test_openapi.py   # اختبار openapi
│   └── factories.py   # factory-boy factories لكل الـ models
├── .env.example   # قالب متغيرات البيئة (51 متغير)
├── conftest.py   # fixtures مشتركة للاختبارات
├── manage.py   # نقطة دخول أوامر Django
└── pyproject.toml   # الاعتماديات وإعدادات ruff/pytest/mypy
```

**ملفات بتتولّد ومش بتتعدّل بإيدك:** `uv.lock`، وملفات الـ migrations اللي بتطلع من `makemigrations` (ترتيبها ومواصفتها في قسم 7.3)، وملفات `static/` المجمّعة من `collectstatic`، وملف `openapi.json` اللي بيتولّد في الـ CI. الـ migrations **اليدوية** (data migrations والـ sequence بتاع رقم الطلب والـ constraints الخاصة) متذكورة في فصل 7 بالاسم.

### 4.2 النمط المختار وليه

**Modular monolith بطبقات خفيفة (services و selectors).** كل app مسؤول عن مجال (كتالوج، طلبات، شحن) وجواه نفس الترتيب: `models` ← `services` / `selectors` ← `views`. البديل اللي اتفكر فيه: **Domain-Driven كامل** (repositories وaggregates وunit of work). اترفض لأن مطور واحد، والـ Django ORM بالفعل بيعمل دور الـ repository، وإضافة طبقة فوقه هتزوّد ملفات من غير requirement. والبديل التاني: **كل app بيستخدم `models.py` و`views.py` بس** (نمط Django الافتراضي). اترفض لأن قواعد زي حجز المخزون هتتكرر بين الـ admin والـ checkout والـ tasks.

**اختبار الاعتماد:** لو احتجت تستورد من app أعلى منك، يبقى الكود ده مكانه غلط (انزله أو استخدم event). قاعدة R1 في قسم 3.2.

### 4.3 المجلدات واحد واحد

#### `backend/` (الجذر)
**فيه:** `manage.py`، `pyproject.toml` (الاعتماديات والأدوات)، `.env.example`، `conftest.py` (الـ fixtures)، ومجلدات `config/` و`apps/` و`tests/`. **ممنوع فيه:** أي كود business. **أين يروح الكود؟** لو فيه business logic ← `apps/<app>/`، ولو إعداد ← `config/settings/`.

#### `config/` (composition root)
**فيه:** `settings/` (4 ملفات: `base` المشتركة، و`dev` و`prod` و`test` بتورّث منها وتغيّر الفرق بس)، و`urls.py` (بيركّب `/api/v1` و`/webhooks` و`/admin`)، و`celery.py` (الـ app وجدول Beat)، و`views.py` (الـ endpoints اللي بتجمّع من أكتر من app: API-02 وAPI-04 وAPI-11 وAPI-53)، و`wsgi.py`. **ممنوع فيه:** models أو services. **أين يروح الكود؟** إعداد مشترك ← `base.py`، وفرق بيئة ← الملف بتاعها، وendpoint بيجمّع من 3 apps أو أكتر ← `views.py`.

#### `apps/core/` (L0: الأدوات المشتركة)
**فيه:** الـ 16 ملف اللي كل app بيستخدمها: الأحداث، الـ idempotency، تطبيع الموبايل، الـ signed tokens، الـ middleware، شكل الخطأ، الـ pagination، الـ throttling، الصور، التخزين، الـ logging، وجداول `IdempotencyKey` و`AuditLog` و`WebhookEvent`. **ممنوع فيه:** أي اعتماد على app تاني، وأي مفهوم دومين (طلب، منتج). **اختبار المكان:** لو الكود بيذكر كلمة من مجال المتجر، مكانه مش `core`. ولو بيستخدمه app واحد بس، مكانه الـ app ده.

#### `apps/storefront_config/` (L1)
**بتملك:** `StoreSettings` (singleton)، `Page`، `Banner`، `HomeSection`. **بتقدّم:** `API-01` و`API-03`، وشاشات P-35 وADM-04 (إعدادات المتجر)، وأمري `seed` و`check_deployment`. **ممنوع فيها:** كتالوج أو طلبات.

#### `apps/geo/` (L1)
**بتملك:** `Governorate` و`City` و`Area` و`CourierAreaMap`. **بتقدّم:** `API-12` (مناطق محافظة). `API-11` (قائمة المحافظات مع `is_served`) مش هنا لأنه محتاج بيانات `shipping` (L2) و`geo` L1 ما تستوردهاش، فهو في `config/views.py`. المزامنة من الكورير مش هنا (في `shipping`)، `geo` بس بتوفّر `services.upsert_courier_area()` و`set_override()`.

#### `apps/notifications/` (L1)
**بتملك:** `MessageTemplate` و`NotificationLog`، وكل التعامل مع واتساب والإيميل. **بتقدّم:** `API-51` و`API-52` (الـ webhooks)، وشاشة P-37. **ما بتعرفش `orders`:** لما العميل يضغط زر، بتنشر حدث `whatsapp.button_pressed` و`orders` هي اللي بتتصرف.

#### `apps/catalog/` (L2)
**بتملك:** `Category` و`Collection` و`CollectionProduct` و`Product` و`Variant` و`ProductMedia` و`OptionValue`. **بتقدّم:** `API-05..09`، وشاشات P-28 وP-30. `text.py` بيطبّع النص العربي للبحث (توحيد الألف والياء والتاء المربوطة وإزالة التشكيل)، و`signals.py` بيحدّث `search_text` وبيطلق `catalog.changed`.

#### `apps/customers/` (L2)
**بتملك:** `Customer` و`Address` و`OTPChallenge` و`BlockedPhone`. **بتقدّم:** `API-27..31` و`API-34..37`، وشاشة P-34. `authentication.py` بيفك `X-Session-Token`، و`otp.py` فيه توليد الكود والتحقق (منفصل عشان قواعده بتتختبر لوحدها).

#### `apps/shipping/` (L2)
**بتملك:** `ShippingZone` و`ShippingZoneGovernorate` و`Shipment` و`ShipmentEvent`. **بتقدّم:** `API-50` (webhook Bosta)، وشاشات المناطق والشحنات وADM-03. تقدير الشحن (`API-20`) بيتنادى من `cart/views.py` بس الحساب في `shipping.services.estimate()`.

#### `apps/payments/` (L2)
**بتملك:** `Payment` و`PaymentAttempt` و`TransferProof`. **بتقدّم:** `API-49` (webhook Paymob)، وشاشة P-26. `API-24` و`API-25` (بدء الدفع ورفع الإيصال) بيتنادوا من `orders/views.py` لأن الطلب (L5) هو اللي بيتحقق من الـ signed token.

#### `apps/inventory/` (L3)
**بتملك:** `InventoryItem` و`StockMovement`. **بتقدّم:** `reserve` و`release` و`deduct` و`adjust`، وشاشة P-29. مفيش endpoints عامة.

#### `apps/promotions/` (L3)
**بتملك:** `Coupon` و`CouponRedemption` و`Promotion` و`BundleRule`. **بتقدّم:** تقييم الكوبون والـ bundles والشحن المجاني، وشاشة P-31. مفيش endpoints (بتتنادى من `cart`).

#### `apps/gifting/` (L3)
**بتملك:** `GiftBox` و`GiftCard` و`OrderGift` و`QuizRule`. **بتقدّم:** `API-46..48`، وشاشة P-32. `PUT /cart/gift` (`API-21`) بيتنادى من `cart/views.py` بس الـ validation في `gifting.services`.

#### `apps/cart/` (L4)
**بتملك:** `Cart` و`CartItem`. **بتقدّم:** `API-13..21`. `pricing.py` فيه حساب الإجماليات كدوال خالصة (من غير DB) عشان تتختبر بأرقام بس.

#### `apps/orders/` (L5)
**بتملك:** `Order` و`OrderItem` و`OrderStatusEvent` و`ReturnRequest` و`ReturnRequestItem`. **بتقدّم:** `API-22..26` و`API-32` و`API-33` و`API-38`، وشاشات P-23 وP-27 وADM-02 (COD queue). `services/` مقسّمة لـ 3 ملفات لأن الـ checkout والـ transitions والـ returns كل واحد ليه قواعد مختلفة، و`state_machine.py` هو المكان الوحيد اللي بيعرّف الانتقالات المسموحة.

#### `apps/reviews/`، `apps/wishlist/`، `apps/loyalty/` (L6)
**modules اختيارية** بتتقفل بـ `StoreSettings.modules`. `reviews` فيها `API-10` و`API-44` و`API-45`، و`wishlist` فيها `API-40..43`، و`loyalty` فيها `API-39`.

#### `apps/analytics/` (L6)
**بتملك:** `EventOutbox`. **بتقدّم:** إرسال أحداث Meta/TikTok من السيرفر (`capi.py`)، وتحديث الـ best sellers (`tasks.py`)، وشاشة ADM-01 (Dashboard) والتقارير.

#### داخل كل app (المعنى الثابت للملفات)
| الملف | بيحتوي |
|---|---|
| `models.py` | الجداول والـ constraints والـ indexes، وطرق بسيطة بتحمي ثوابت الكائن |
| `services.py` | الكتابة وقواعد العمل |
| `selectors.py` | كل القراءات |
| `serializers.py` | تحويل الـ model لشكل الـ API وفحص مدخلات الـ request |
| `views.py` | الـ endpoints (بتنادي service أو selector وبترجّع) |
| `urls.py` | تعريف المسارات |
| `admin.py` / `admin_views.py` | شاشات الإدارة (`ModelAdmin`) والـ views الكاستم |
| `handlers.py` | مستهلكات الـ domain events |
| `tasks.py` | مهام Celery (بتنادي services) |
| `adapters/` | واجهة الخدمة الخارجية وتنفيذاتها |
| `webhooks.py` | endpoint واحد لكل مزود (تحقق ← تسجيل ← `200`) |
| `apps.py` | تسجيل الـ handlers والـ signals في `ready()` |

#### `tests/`
**فيه:** مجلد لكل app بنفس أسماء الـ apps، ومجلد `contract/` للاختبارات اللي بتحمي العقد (OpenAPI، شكل الخطأ، الـ enums، اتجاه الاستيراد)، و`factories.py`. **ممنوع فيه:** كود غير الاختبارات. **أين يروح الاختبار؟** بجوار الـ app اللي بيختبرها في `tests/<app>/`، وأي اختبار بيمس أكتر من app في `tests/orders/` (لأن `orders` هي اللي بتجمّع).

### 4.4 "أين يروح الكود ده؟" (جدول القرار)

| السؤال | الإجابة |
|---|---|
| بيقرا من الـ DB؟ | `selectors.py` |
| بيكتب في الـ DB أو بيطبّق قاعدة عمل؟ | `services.py` (جوه `atomic`) |
| بيكلم Paymob/Bosta/WhatsApp؟ | `adapters/` فقط |
| دالة خالصة من غير DB (حساب، قاعدة)؟ | ملف الدومين (`pricing.py` أو `state_machine.py` أو `quiz.py` أو `status_map.py`) |
| بيتنفذ بعد حاجة حصلت في app تانية؟ | `handlers.py` |
| بيتنفذ بجدول زمني أو بـ retry؟ | `tasks.py` (+ جدول Beat في `config/celery.py`) |
| بيجمّع بيانات من 3 apps؟ | `config/views.py` |
| بيتشارك بين كل الـ apps ومالوش علاقة بمجال؟ | `core/` |


---

## 5. مواصفات الملفات (File-by-file)

**القراءة:** كل ملف في الشجرة (قسم 4.1) له مواصفة هنا بنفس المسار (نسبةً لـ `backend/`). الملفات **الكاملة** ليها العناوين `####`، والملفات **المختصرة** (urls وapps.py والاختبارات وملفات الدخول) في قائمة نقطية تحت كل مجموعة، بنفس مسار الملف. الترتيب بترتيب طبقات الـ apps. **الجداول** مواصفاتها في قسم 7.2، والـ **endpoints** في قسم 8، فالمواصفات هنا بتشاور عليهم (`T-nn` و`API-nn`) مش بتكررهم.

### 5.1 الجذر والإعدادات

#### `manage.py`
- `manage.py` — نقطة دخول أوامر Django (`runserver`، `migrate`، `seed`...). بيضبط `DJANGO_SETTINGS_MODULE` من البيئة (الافتراضي `config.settings.dev`) وبينادي `execute_from_command_line`. مفيش منطق.

#### `pyproject.toml`
**In plain words:** القائمة الوحيدة للاعتماديات وإعدادات الأدوات للـ backend.
**Responsibility:** تعريف الـ packages (بإصدارات ranges، والـ `uv.lock` هو اللي بيثبّتها) وإعدادات `ruff` و`pytest` و`mypy`. **Must not:** أي سر أو مسار بيئة.
**Contains:** `[project]` بـ Python `>=3.13,<3.15`؛ **الاعتماديات المطلوبة:** `django`، `djangorestframework`، `drf-spectacular`، `django-filter`، `psycopg[binary]`، `celery[redis]`، `django-storages[s3]`، `boto3`، `pillow`، `phonenumbers`، `httpx`، `django-otp`، `django-environ`، `gunicorn`، `whitenoise`، `nh3`؛ **اختيارية (extras):** `tenacity`، `django-axes`، `sentry-sdk`، `django-unfold`، `django-import-export`؛ **dev:** `pytest`، `pytest-django`، `factory-boy`، `respx`، `ruff`، `mypy`، `django-stubs`، `pre-commit`.
**How it works:** `[tool.ruff]` بـ `line-length = 100` وقواعد `E,F,I,B,UP,DJ,S`، و`[tool.pytest.ini_options]` بـ `DJANGO_SETTINGS_MODULE = config.settings.test` و`--reuse-db` و`testpaths = ["tests"]`، و`[tool.mypy]` بـ `django-stubs` (اختياري).
**Depends on / Used by:** بيقراه `uv sync` والـ CI وDockerfile (في infrastructure doc).
**Edge cases:** لو DRF مش بيدعم Django 6.1 (`OQ-08`) بيتثبّت `django>=5.2,<5.3`. **Related / Tested by:** CI (`uv sync --locked`).

#### `.env.example`
**In plain words:** قالب ملف البيئة، بنسخه لكل عميل وبيتملى.
**Responsibility:** كل متغيرات قسم 9 في الـ overview (1–43 للتطبيق) بأسماء ثابتة وقيم نائبة وتعليق لكل مجموعة. **Must not:** أسرار حقيقية.
**Contains:** مجموعات: shared، Django، Storage، Paymob، Bosta، WhatsApp، SMTP، Analytics، Sentry. المطلوب بتتعلّم `# REQUIRED`، والمشروط بـ adapter بتتعلّم `# REQUIRED if <adapter>`.
**How it works:** `check_deployment` بيقراه كمرجع للمتغيرات المطلوبة. **Related / Tested by:** اختبار في `tests/contract/test_api_catalog.py` بيقارن أسماء المتغيرات بجدول الـ overview.

#### `conftest.py`
**In plain words:** الـ fixtures اللي كل الاختبارات بتستخدمها.
**Responsibility:** تجهيز بيئة الاختبار: adapters وهمية، الـ client، ومصانع البيانات. **Must not:** منطق اختبار نفسه.
**Contains:** `api_client` (DRF `APIClient` بـ `HTTP_X_INTERNAL_SECRET` صح)؛ `customer_client` (بـ session حقيقية)؛ `store_settings` (صف `StoreSettings` بقيم الاختبار، وكل الـ modules مفعّلة)؛ `fake_adapters` (autouse: `COURIER=fake`، Paymob Fake، رسائل Fake، `CELERY_TASK_ALWAYS_EAGER=True`)؛ `signed_order_token(order)`؛ `django_assert_max_num_queries` من pytest-django.
**How it works:** `fake_adapters` بتحط الـ Fakes في الـ registries، فأي اختبار checkout كامل بيشتغل من غير شبكة. الـ DB بتتعمل مرة بـ `--reuse-db`.
**Edge cases:** الـ `on_commit` بتتنفذ في الاختبارات بـ `django_capture_on_commit_callbacks(execute=True)`. **Related / Tested by:** كل الاختبارات.

#### `config/__init__.py`
- `config/__init__.py` — بيستورد `app` من `config.celery` ويعرّضه كـ `celery_app` عشان Celery يتحمّل مع Django. سطرين.

#### `config/settings/base.py`
**In plain words:** كل الإعدادات المشتركة، وبتتقرا من البيئة.
**Responsibility:** تعريف كل إعداد Django والـ packages بقيم آمنة افتراضيًا. **Must not:** قيم خاصة ببيئة (للـ dev/prod).
**Contains:**
- **البيئة:** `django-environ` بيقرا `.env`. `SECRET_KEY` و`ALLOWED_HOSTS` و`DEBUG` (افتراضي `False`).
- **`INSTALLED_APPS`:** `django.contrib.*` (admin، auth، contenttypes، sessions، messages، staticfiles، postgres)، `django_otp` و`django_otp.plugins.otp_totp`، `rest_framework`، `drf_spectacular`، `django_filters`، `storages`، ثم الـ 17 app بترتيب الطبقات (`core` أولًا).
- **`MIDDLEWARE`:** `core.middleware.RequestIdMiddleware`، `SecurityMiddleware`، `WhiteNoiseMiddleware`، `core.middleware.InternalSecretMiddleware`، `SessionMiddleware` (للأدمن)، `CommonMiddleware`، `CsrfViewMiddleware` (للأدمن)، `AuthenticationMiddleware`، `django_otp.middleware.OTPMiddleware`، `MessageMiddleware`.
- **`REST_FRAMEWORK`:** `DEFAULT_PERMISSION_CLASSES = [core.permissions.IsInternalCaller]`، `DEFAULT_AUTHENTICATION_CLASSES = []` (كل endpoint بيحدد بتاعه)، `EXCEPTION_HANDLER = core.exceptions.handler`، `DEFAULT_PAGINATION_CLASS = core.pagination.StandardPagination`، `DEFAULT_THROTTLE_CLASSES = []` والـ rates لكل scope (قسم 4.11 في الـ overview)، `DEFAULT_SCHEMA_CLASS = drf_spectacular.openapi.AutoSchema`، parsers: JSON وMultiPart، renderer: JSON فقط.
- **`SPECTACULAR_SETTINGS`:** `POSTPROCESSING_HOOKS`/`PREPROCESSING_HOOKS` من `core.openapi`، و`ENUM_NAME_OVERRIDES` للـ enums المشتركة.
- **DB:** `DATABASES["default"] = env.db("DATABASE_URL")` مع `CONN_MAX_AGE = 60` و`ATOMIC_REQUESTS = False` (كل transaction صريحة في الـ service).
- **Sessions:** `SESSION_ENGINE = cached_db`، **كوكي الأدمن:** `SESSION_COOKIE_NAME = admin_session`، `SESSION_COOKIE_PATH = /admin/`، `SESSION_COOKIE_AGE = 8h`، `SESSION_COOKIE_HTTPONLY/SECURE = True`، `SESSION_COOKIE_SAMESITE = Lax`. **session العميل:** `CUSTOMER_SESSION_AGE = 30 يوم` و`CUSTOMER_SESSION_MAX_AGE = 90 يوم` (بتتقرا في `customers/authentication.py`).
- **Celery:** `CELERY_BROKER_URL = REDIS_URL`، `CELERY_TASK_ACKS_LATE = True`، `CELERY_TASK_REJECT_ON_WORKER_LOST = True`، `CELERY_TASK_TIME_LIMIT = 120`، `CELERY_TIMEZONE = UTC`، `CELERY_BROKER_TRANSPORT_OPTIONS = {"visibility_timeout": 3600}`.
- **التخزين (`STORAGES`):** `default` = `core.storage.PublicMediaStorage` (R2 عام)، و`private` = `PrivateMediaStorage`، و`staticfiles` = WhiteNoise.
- **الإيميل:** `MAILERS = {"default": {"BACKEND": "...smtp.EmailBackend", "OPTIONS": {host, port, user, password, use_tls}}}` من `SMTP_*` ✅ (Django 6.1)، و`DEFAULT_FROM_EMAIL`.
- **اللغة والوقت:** `LANGUAGE_CODE = "ar"`، `TIME_ZONE = "UTC"`، `USE_TZ = True`، `ADMIN_TIME_ZONE = "Africa/Cairo"` للعرض في الأدمن.
- **الأمان:** `SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")`، `CSRF_TRUSTED_ORIGINS = [PUBLIC_SITE_URL]`، `SECURE_CONTENT_TYPE_NOSNIFF`، `X_FRAME_OPTIONS = DENY`، password validators للأدمن، و`DATA_UPLOAD_MAX_MEMORY_SIZE = 12MB` (4 صور × 5MB + هامش).
- **ثوابت المتجر:** `LOYALTY_REWARD_DISCOUNT_PERCENT = 10`، `LOYALTY_REFERRAL_DISCOUNT_PERCENT = 10`، `LOYALTY_REWARD_VALID_DAYS = 60` *(افتراضات)*، `OTP_TTL_SECONDS = 300`، `OTP_MAX_ATTEMPTS = 5`، `OTP_RESEND_SECONDS = 60`، `ORDER_TOKEN_MAX_AGE_DAYS = 30`، `REVIEW_TOKEN_MAX_AGE_DAYS = 30`.
**How it works:** `dev` و`prod` و`test` بيعملوا `from .base import *` وبيغيّروا الفرق. **Edge cases:** متغير مطلوب ناقص ← `ImproperlyConfigured` عند الإقلاع (أفضل من فشل وقت التشغيل). **Related / Tested by:** `check_deployment`، `tests/core/test_middleware.py`.

#### `config/settings/dev.py`
**In plain words:** الإعدادات المحلية للتطوير.
**Responsibility:** تسهيل التطوير من غير حسابات خارجية. **Must not:** يتحمّل في production.
**Contains:** `DEBUG = True`، `ALLOWED_HOSTS` محلية، `CELERY_TASK_ALWAYS_EAGER = True` (المهام بتتنفذ في نفس العملية)، التخزين على `FileSystemStorage` بدل R2، `COURIER_ADAPTER = "fake"` و`PAYMENT_PROVIDER = "fake"` و`MESSAGE_ADAPTER = "fake"` (بتطبع الرسائل في الـ console)، إيميل `console`، وتفعيل `django-debug-toolbar` غير مطلوب.
**How it works:** `docker compose up` بيشغّل بـ `DJANGO_SETTINGS_MODULE=config.settings.dev`. **Edge cases:** `seed --demo` مسموح هنا بس. **Related / Tested by:** `test_seed.py`.

#### `config/settings/prod.py`
**In plain words:** إعدادات الإنتاج المشددة.
**Responsibility:** فرض الأمان وتشغيل الـ adapters الحقيقية. **Must not:** `DEBUG = True`.
**Contains:** `DEBUG = False` (وبيرفع خطأ لو `True`)، `SECURE_SSL_REDIRECT = False` (Caddy/Cloudflare بيتولوا ده) مع `SECURE_HSTS_SECONDS = 31536000`، `SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True`، `LOGGING` بـ `core.logging.JsonFormatter` وإخفاء البيانات الحساسة، تفعيل `sentry-sdk` لو `SENTRY_DSN`، `ALLOWED_HOSTS` من البيئة (بدون `*`).
**How it works:** بيتحمّل بـ `DJANGO_SETTINGS_MODULE=config.settings.prod` في الـ image. `seed --demo` بيرفض هنا. **Edge cases:** adapters الـ Fake بترفع خطأ لو اتفعّلت (اختبار في `check_deployment`). **Related / Tested by:** `check_deployment`.

#### `config/settings/test.py`
**In plain words:** إعدادات الاختبار السريعة.
**Responsibility:** اختبارات سريعة ومعزولة. **Must not:** نداء شبكة.
**Contains:** `PASSWORD_HASHERS = [MD5]` للسرعة، `CELERY_TASK_ALWAYS_EAGER = True` و`CELERY_TASK_EAGER_PROPAGATES = True`، `DEFAULT_FILE_STORAGE` في ذاكرة/مجلد مؤقت، كل الـ adapters Fake، `THROTTLE_RATES` عالية (إلا في اختبارات الـ throttle بتتغيّر)، `INTERNAL_API_SECRET = "test-secret"`، `CACHES = locmem`.
**Related / Tested by:** كل الاختبارات.

#### `config/urls.py`
**In plain words:** جذر الـ URLs: بيجمّع كل الـ apps تحت مساراتها.
**Responsibility:** تركيب `/api/v1/*` و`/webhooks/*` و`/health` و`/admin/` و`/api/schema/`. **Must not:** logic.
**Contains:** `path("api/v1/", include([...]))` بـ `include` لـ `urls.py` بتاع: `storefront_config`، `geo`، `catalog`، `cart`، `orders`، `customers` (`auth/` و`me/`)، `wishlist`، `reviews`، `gifting`، `loyalty`، ومعاهم `config.views` (`home`، `sitemap-data`، `geo/governorates`)؛ `path("webhooks/", include([...]))` لـ `payments` و`shipping` و`notifications`؛ `path("health", config.views.health)`؛ `path("admin/", admin.site.urls)` مع صفحات الـ custom (ADM-01..04)؛ و`/api/schema/` (OpenAPI، **في `dev` و`test` بس**).
**How it works:** ترتيب الـ includes بيحسم تعارض المسارات (`orders/track` قبل `orders/<number>`). **Edge cases:** `/api/schema/` مش مركّب في prod (الـ schema بتتولّد في الـ CI). **Related / Tested by:** `tests/contract/test_api_catalog.py` (كل API-ID ليه route).

#### `config/views.py`
**In plain words:** الـ views اللي بتجمّع من أكتر من app (`R8`).
**Responsibility:** `API-02` (`home`) و`API-04` (`sitemap_data`) و`API-11` (`governorates`) و`API-53` (`health`). **Must not:** كتابة في الـ DB.
**Contains:** 4 دوال/views (`HomeView` و`SitemapDataView` و`GovernoratesView` و`HealthView`). الأول والتاني والتالت بـ `IsInternalCaller` الافتراضية، والرابع بـ `AllowAny` (من غير secret).
**How it works:** بتنادي selectors من apps مختلفة وبتركّب الرد (مواصفة كل واحد في قسم 8). `health`: `connection.cursor().execute("SELECT 1")` و`redis.ping()` بـ timeout ثانية. الـ cache في Redis بمفاتيح `home:{lang}` و`sitemap` و`governorates:{lang}`.
**Depends on / Used by:** `storefront_config/catalog/geo/shipping/reviews selectors`. **States and errors:** `503` لو فحص الـ health فشل. **Related / Tested by:** `tests/storefront_config/test_config_api.py`، `tests/geo/test_geo_api.py`، `tests/contract/test_api_catalog.py`.

#### `config/celery.py`
**In plain words:** تعريف Celery وجدول المهام الدورية.
**Responsibility:** إنشاء `Celery("accessories")` وقراءة الإعدادات من Django وتحديد جدول Beat. **Must not:** منطق مهام.
**Contains:** `app = Celery(...)`، `app.config_from_object("django.conf:settings", namespace="CELERY")`، `app.autodiscover_tasks()`، و`app.conf.beat_schedule`:

| المهمة | الدورية | الـ app |
|---|---|---|
| `payments.tasks.reconcile_pending` | كل 10 دقايق | payments |
| `payments.tasks.expire_stale_payments` | كل 10 دقايق | payments |
| `orders.tasks.expire_unpaid_orders` | كل 10 دقايق | orders |
| `orders.tasks.flag_stale_cod` | كل 30 دقيقة | orders |
| `shipping.tasks.poll_active_shipments` | كل ساعة | shipping |
| `shipping.tasks.sync_courier_areas` | يوميًا 03:00 | shipping |
| `cart.tasks.expire_carts` | يوميًا 03:30 | cart |
| `cart.tasks.recover_abandoned` | كل 30 دقيقة (لو `modules.cart_recovery`) | cart |
| `reviews.tasks.send_review_requests` | كل ساعة (لو `modules.reviews`) | reviews |
| `analytics.tasks.send_outbox` | كل 5 دقايق | analytics |
| `analytics.tasks.refresh_best_sellers` | كل ساعة | analytics |
| `notifications.tasks.retry_failed` | كل 10 دقايق | notifications |
| `customers.tasks.purge_otp` | كل ساعة | customers |
| `wishlist.tasks.purge_guest_items` | يوميًا 04:00 | wishlist |
| `core.tasks.cleanup_expired` | يوميًا 04:30 | core |

**How it works:** الجدول ثابت في الكود (مش في DB)، وبيتشغّل بـ `celery -A config beat`. المهام اللي بتعتمد على module بتفحص الـ flag جواها. **Edge cases:** مهمة تعدّت ميعادها بسبب توقف الـ worker بتتنفذ مرة واحدة عند الرجوع. **Related / Tested by:** اختبار بيتأكد إن كل مهمة في الجدول موجودة ومسجّلة.

#### `config/wsgi.py`
- `config/wsgi.py` — `get_wsgi_application()` اللي gunicorn بيشغّله. **مفيش `asgi.py`** (مفيش WebSocket، قسم 8.1 في الـ overview).

### 5.2 `apps/core/` (L0)

#### `apps/core/models.py`
**In plain words:** جداول الأدوات المشتركة.
**Responsibility:** تعريف T-01 (`IdempotencyKey`) وT-02 (`AuditLog`) وT-03 (`WebhookEvent`) بالأعمدة والقيود في قسم 7.2. **Must not:** استيراد أي app تاني.
**Contains:** 3 models. `AuditLog.save()` بترفض التعديل على صف موجود (`I-15`). `WebhookEvent` فيها `mark_processed()` و`mark_failed(error)`.
**How it works:** الـ `Meta` بتعرّف الـ constraints والـ indexes زي T-01..T-03. **Depends on / Used by:** كل الـ apps بتكتب في `WebhookEvent`، والـ checkout في `IdempotencyKey`، والأدمن في `AuditLog`.
**Edge cases:** `AuditLog` ما بتتمسحش من الأدمن. **Related / Tested by:** `tests/core/test_idempotency.py`.

#### `apps/core/events.py`
**In plain words:** نظام الأحداث الداخلية اللي بيربط الـ apps من غير ما تستورد بعض.
**Responsibility:** `publish(name, payload)` و`subscribe(name)` والتنفيذ بعد الـ commit في Celery. **Must not:** يعرف أي handler بعينه.
**Contains:** `EVENT_NAMES` (الـ 17 حدث: الـ 14 في قسم 8.2 من الـ overview + `customer.logged_in` و`whatsapp.button_pressed` و`payment.proof_submitted`)، `_REGISTRY: dict[str, list[str]]` (اسم الحدث ← مسارات الـ handlers كنص)، `subscribe(name)` (decorator بيسجّل `module.path:func`)، `publish(name, payload)`، ومهمة `dispatch_event(name, payload)` ومهمة `run_handler(handler_path, name, payload)`.
**How it works:** `publish()` بتتحقق إن `name` معروف وإن الـ payload JSON-serializable، وبتنادي `transaction.on_commit(lambda: dispatch_event.delay(name, payload))`. `dispatch_event` بتعمل `run_handler.delay(...)` **لكل handler مسجّل** (عزل: handler بيفشل ما يوقفش التاني، وكل واحد بـ retry بـ backoff أقصى 5 مرات). الـ handlers بتتسجّل وقت `apps.py:ready()` (استيراد `handlers.py`).
**Depends on / Used by:** Celery؛ كل `handlers.py` و`services.py` اللي بتنشر. **Data in/out:** الـ payload dict بسيط (أرقام ونصوص). **States and errors:** اسم حدث مش معروف ← `ValueError` وقت `publish` (بيكسر الاختبار بدري). **Edge cases:** لو `publish` اتنادت برا transaction، `on_commit` بتتنفذ فورًا. الحدث ممكن يتنفذ أكتر من مرة، فالـ handlers لازم idempotent. **Related / Tested by:** اختبار في `tests/core/test_idempotency.py` ومعظم اختبارات الـ apps.

#### `apps/core/idempotency.py`
**In plain words:** منطق منع تكرار الطلب بنفس الـ `Idempotency-Key`.
**Responsibility:** `begin(scope, key, body)` و`complete(record, status, body)`. **Must not:** يعرف حاجة عن الطلبات.
**Contains:** `canonical_hash(body)` (SHA-256 على JSON مرتب المفاتيح ومن غير مسافات)، `begin()`، `complete()`، `Replay` (dataclass: `status`, `body`)، و`IdempotencyConflict`.
**How it works:** `begin()` جوه الـ transaction بتعمل `INSERT` (unique `(scope, key)`). لو الـ unique اتكسر: بتجيب الصف (`select_for_update`)، ولو `response_status` مش `null` وـ `request_hash` مطابق ← ترجع `Replay`، ومختلف ← `IdempotencyConflict`. الصف الجديد بيرجع للـ service لتكمله بـ `complete()` في آخر الـ transaction.
**Depends on / Used by:** `orders.services.checkout`. **States and errors:** `IdempotencyConflict` ← `409 IDEMPOTENCY_CONFLICT`. **Edge cases:** طلبين متزامنين: التاني بيستنى commit الأول عند الـ unique index. المفتاح لازم UUID. **Related / Tested by:** `tests/core/test_idempotency.py`، `tests/orders/test_checkout_idempotency.py`.

#### `apps/core/phone.py`
**In plain words:** تطبيع أرقام الموبايل المصرية.
**Responsibility:** `normalize_egypt_mobile(raw) -> str` (E.164) و`mask(phone)` و`is_valid`. **Must not:** DB.
**Contains:** الدوال الثلاثة. التطبيع بـ `phonenumbers` بمنطقة `EG`: يقبل `01012345678` و`+201012345678` و`201012345678` و`00201012345678` ويرفض الأرقام الأرضية والأجنبية.
**How it works:** `parse(raw, "EG")` ← `is_valid_number` ← نوع `MOBILE` ← `format E164`. `mask("+201012345678") = "+20 10******78"`. **States and errors:** `InvalidPhone` (بتتحول لـ `VALIDATION_FAILED` بـ `INVALID_PHONE`). **Edge cases:** أرقام عربية-هندية (`٠١٠...`) بتتحول لغربية قبل التحليل. **Related / Tested by:** `tests/core/test_phone.py`.

#### `apps/core/tokens.py`
**In plain words:** الـ signed tokens لروابط الطلب والتقييم.
**Responsibility:** `issue(purpose, subject)` و`verify(token, purpose, subject=None)`. **Must not:** DB.
**Contains:** `TimestampSigner` بـ salt مختلف لكل غرض (`order_view`، `review`)، و`MAX_AGE = {order_view: 30d, review: 30d}` من الـ settings، و`TokenError`/`TokenExpired`.
**How it works:** `issue` بتوقّع `"{purpose}:{subject}"`. `verify` بتفك التوقيع وبتتأكد من الغرض ومن مطابقة `subject` (رقم الطلب) لو اتمرّر، وبتحترم `max_age`. **States and errors:** توقيع غلط أو غرض مختلف ← `SIGNATURE_INVALID`؛ منتهي ← `LINK_EXPIRED`. **Edge cases:** token طلب مش بيفتح تقييم ولا العكس (salt مختلف). **Related / Tested by:** `tests/core/test_tokens.py`.

#### `apps/core/middleware.py`
**In plain words:** الـ middleware اللي بيجهّز كل request.
**Responsibility:** `RequestIdMiddleware` و`InternalSecretMiddleware`. **Must not:** business logic.
**Contains:** (1) `RequestIdMiddleware`: بيقرا `X-Request-Id` (لو UUID صالح) أو بيولّد، وبيحطه على `request.request_id` وعلى الـ response وفي `contextvars` للّوج. (2) `InternalSecretMiddleware`: على مسارات `/api/v1/*` بس، بيقارن `X-Internal-Secret` بـ `INTERNAL_API_SECRET` بـ `hmac.compare_digest`؛ غلط أو غايب ← `403` بشكل الخطأ الموحد (`FORBIDDEN`). لو صح بيحط `request.client_ip` من `X-Client-IP`؛ غير كده `REMOTE_ADDR`.
**How it works:** مسارات `/webhooks/*` و`/admin/*` و`/health` **مستثناة** من الفحص (ليها تحقق خاص). **Edge cases:** الشكل الموحد بيتبني يدويًا هنا لأن الـ DRF handler مش شغال قبل الـ view. **Related / Tested by:** `tests/core/test_middleware.py`.

#### `apps/core/permissions.py`
**In plain words:** صلاحية DRF الافتراضية.
**Responsibility:** `IsInternalCaller`: تسمح فقط لو `InternalSecretMiddleware` وافق. **Must not:** تقارن السر تاني.
**Contains:** `IsInternalCaller.has_permission` بترجّع `getattr(request, "internal_ok", False)`. (الـ middleware بيحط `internal_ok=True` لما السر يطابق.) و`AllowAny` للـ health والـ webhooks.
**How it works:** دفاع على مرحلتين: الـ middleware بيرفض، والـ permission بتضمن إن view جديدة ما تتنسيش من غير الفحص. **Related / Tested by:** `tests/core/test_middleware.py`.

#### `apps/core/exceptions.py`
**In plain words:** شكل الخطأ الموحد وأخطاء الدومين.
**Responsibility:** `handler` (DRF exception handler) وهيراركي `DomainError`. **Must not:** نص عربي (`LD-13`).
**Contains:** `DomainError(code, status, details)` ومنها الـ 26 كود (قسم 7.1 في الـ overview) كـ subclasses أو factory (`OutOfStock(details)`، `CouponInvalid(reason)`...)؛ `handler(exc, context)`.
**How it works:** `handler` بيحوّل: `DomainError` ← `{error: {code, message, details, request_id}}` بالـ status بتاعه؛ `ValidationError` من DRF ← `VALIDATION_FAILED` و`details` بـ `{field, code}` (مسار منقّط، وأكواد الحقول من القائمة المغلقة)؛ `Throttled` ← `RATE_LIMITED` + `Retry-After`؛ `NotAuthenticated` ← `UNAUTHENTICATED`؛ `Http404` ← `NOT_FOUND`؛ أي استثناء تاني ← `INTERNAL_ERROR` (500) بدون تفاصيل، ويتسجل في Sentry واللوج.
**Depends on / Used by:** كل الـ views. **Edge cases:** `message` إنجليزي للمطور فقط. **Related / Tested by:** `tests/core/test_exceptions.py`، `tests/contract/test_error_shape.py`.

#### `apps/core/pagination.py`
**In plain words:** الـ pagination بالشكل المتفق عليه.
**Responsibility:** `StandardPagination` بالرد `{items, page, page_size, total, total_pages}`. **Must not:** استخدام `results`/`next`.
**Contains:** `PageNumberPagination` بـ `page_size = 24`، `page_size_query_param = "page_size"`، `max_page_size = 48`، و`get_paginated_response` مخصص. صفحة خارج المدى ← قائمة فاضية بـ `200` (مش `404`).
**Edge cases:** `page_size` أكبر من 48 ← `VALIDATION_FAILED` (`OUT_OF_RANGE`) مش تقليم صامت. **Related / Tested by:** `tests/catalog/test_catalog_api.py`.

#### `apps/core/throttling.py`
**In plain words:** scopes الـ rate limit.
**Responsibility:** كلاسات throttle بمفاتيح مختلفة. **Must not:** منطق دومين.
**Contains:** `PhoneScopedThrottle` (المفتاح الرقم من الـ body بعد التطبيع)، `IpScopedThrottle` (من `request.client_ip`)، `CartScopedThrottle` (من `X-Cart-Token`)، `OrderScopedThrottle` (رقم الطلب من الـ path)، `TokenScopedThrottle` (hash الـ signed token). و`SCOPES` بتربط كل scope من قسم 4.11 بالكلاس: `otp_request_phone`، `otp_request_ip`، `otp_verify_phone`، `track`، `coupon`، `checkout`، `stock_alert`، `review_upload`، `transfer_proof`، و`cart_create` (`BD-15`).
**How it works:** العدّادات في Redis عن طريق cache الـ DRF، والمعدلات في `DEFAULT_THROTTLE_RATES`. التجاوز ← `Throttled` ← `429 RATE_LIMITED` + `Retry-After`.
**Edge cases:** IP غايب ← مفتاح `unknown` (محدود مشترك). **Related / Tested by:** اختبارات الـ throttle في `tests/customers/test_otp.py` و`tests/orders/test_tracking.py`.

#### `apps/core/images.py`
**In plain words:** فحص الصور ومعالجتها قبل التخزين.
**Responsibility:** `validate_and_process(file, max_bytes, max_side) -> ProcessedImage`. **Must not:** كتابة في التخزين (ده `storage.py`).
**Contains:** `ProcessedImage` (bytes, content_type, width, height)، `validate_and_process`، `ALLOWED = {jpeg, png, webp}`.
**How it works:** (1) حجم أكبر من `max_bytes` ← `FILE_TOO_LARGE`. (2) `Pillow.open` ثم `verify()` والنوع من `image.format` **مش من الامتداد ولا الـ content-type** ← غير المسموح `UNSUPPORTED_FILE_TYPE`. (3) تصحيح الاتجاه من EXIF ثم **إزالة كل الـ EXIF** (فيه الموقع). (4) تصغير للأقصى `max_side` بنسبة ثابتة. (5) إعادة حفظ بنفس الصيغة (jpeg بجودة 85).
**Edge cases:** صور ضخمة (decompression bomb): `Image.MAX_IMAGE_PIXELS` مضبوط ← `UNSUPPORTED_FILE_TYPE`. ملف تالف ← نفس الخطأ. **Related / Tested by:** `tests/payments/test_transfer_proof.py`، `tests/reviews/test_reviews_api.py`.

#### `apps/core/storage.py`
**In plain words:** تخزين الملفات على R2.
**Responsibility:** `PublicMediaStorage` و`PrivateMediaStorage` و`signed_url(path, seconds)`. **Must not:** معالجة صور.
**Contains:** كلاسين فوق `S3Boto3Storage`: العام (`R2_BUCKET_PUBLIC`، `querystring_auth=False`، `custom_domain` من `MEDIA_PUBLIC_BASE_URL`)، والخاص (`R2_BUCKET_PRIVATE`، `querystring_auth=True`، `default_acl=None`). `public_url(path)` و`signed_url(path, 600)` للإيصالات.
**How it works:** `endpoint_url = R2_ENDPOINT_URL` و`signature_version="s3v4"` و`region_name="auto"` ⚠️ (إعدادات R2 تتأكد). المسارات بتتولّد بـ UUID (`receipts/{number}/{uuid}.jpg`). **Edge cases:** الإيصالات مش بتتعرض إلا بـ signed URL 10 دقايق للـ Operator. **Related / Tested by:** اختبارات الرفع.

#### `apps/core/logging.py`
**In plain words:** JSON logging وإخفاء البيانات الشخصية.
**Responsibility:** `JsonFormatter` و`RedactingFilter` و`request_id_var`. **Must not:** يسجّل أرقام موبايل أو عناوين.
**Contains:** formatter بيطلّع `{ts, level, logger, message, request_id, ...extra}`، وفلتر بيستبدل أنماط الأرقام المصرية بـ `mask()` وبيمسح مفاتيح (`phone`, `street`, `landmark`, `notes`, `code`, `authorization`, `token`, `secret`, `hmac`) من الـ extras.
**How it works:** `contextvars` بيمرر `request_id` للّوج من الـ middleware والـ Celery (بيتنقل في headers المهمة). **Edge cases:** الـ OTP والـ tokens ما بيتسجلوش حتى في DEBUG. **Related / Tested by:** اختبار بيتأكد إن رقم موبايل في رسالة log بيطلع مخفي.

#### `apps/core/tasks.py`
**In plain words:** مهام الـ core: تجديد صفحات الـ storefront والتنظيف.
**Responsibility:** `revalidate_storefront(tags, paths)` و`cleanup_expired()`. **Must not:** تنظيف جداول apps تانية.
**Contains:** (1) `revalidate_storefront`: `POST {STOREFRONT_INTERNAL_URL}/internal/revalidate` بـ header `X-Revalidate-Secret` و`{tags, paths}` عن طريق `httpx` بـ timeout 5 ثواني؛ retry أقصاه 5 بـ backoff؛ الفشل النهائي بيتسجل وما بيوقفش حاجة (الصفحات هتتجدد بانتهاء الـ ISR). (2) `cleanup_expired`: يمسح `IdempotencyKey` المنتهية، ويفرّغ `payload` لـ `WebhookEvent` الأقدم من 30 يوم.
**How it works:** بيتنادى من handler الحدث `catalog.changed` (مسجّل في `core`). `revalidate` بيجمّع الـ tags المتكررة خلال 2 ثانية في نداء واحد (debounce بـ Redis) عشان تعديل منتج ما يعملش 10 نداءات. **Related / Tested by:** `tests/core/test_idempotency.py`.

#### `apps/core/admin.py`
**In plain words:** أدوات صلاحيات الأدمن المشتركة وشاشتين للمراجعة.
**Responsibility:** `RoleRequiredMixin` و`ReadOnlyAdmin` و`log_change(...)` و`AuditLogAdmin` و`WebhookEventAdmin`. **Must not:** صلاحيات خاصة بـ app.
**Contains:** `RoleRequiredMixin` (خصائص `view_roles` و`edit_roles` من المصفوفة في قسم 3.3 في الـ overview، وبيطبّقها على `has_view/change/add/delete_permission` حسب مجموعة المستخدم `owner/operator/content`)؛ `ReadOnlyAdmin` (بدون إضافة أو تعديل أو حذف)؛ `log_change(request, action, target, changes, reason)` بتكتب `AuditLog` وبتخفي الحقول الحساسة؛ `AuditLogAdmin` و`WebhookEventAdmin` للقراءة فقط (Owner).
**How it works:** كل `ModelAdmin` في المشروع بيورّث `RoleRequiredMixin`. بتشترط 2FA (`request.user.is_verified()`) في `has_module_permission`. **Edge cases:** superuser الطوارئ بيتخطى الأدوار. **Related / Tested by:** اختبار صلاحيات الأدمن (Integration، `blueprint.md` قسم 16).

#### `apps/core/openapi.py`
**In plain words:** ربط الـ OpenAPI بالعقد.
**Responsibility:** تحويل `operationId` لـ `api_NN_*`، وإضافة شكل الخطأ، وتجميد الـ enums. **Must not:** تعديل سلوك الـ views.
**Contains:** `OPERATION_IDS: dict[(method, path_template), str]` (53 مدخل بترتيب API-01..53)، وhook `preprocess`/`postprocess` بيضبط `operationId` وبيضيف مكوّن `Error` (قسم 7) كرد لكل `4xx/5xx` وheaders `X-Internal-Secret` و`X-Cart-Token` و`X-Session-Token` و`X-Signed-Token` و`Idempotency-Key` كـ parameters.
**How it works:** مسار من غير مدخل ← بيفشل الـ schema generation (`--fail-on-warn`). **Related / Tested by:** `tests/contract/test_openapi.py`، `test_api_catalog.py`.

**الاختبارات (`tests/core/`):**
- `tests/core/test_idempotency.py` — `begin/complete` والتكرار (نفس الـ body ← replay، body مختلف ← conflict)، وطلبين متزامنين على نفس الـ key.
- `tests/core/test_phone.py` — كل صيغ الأرقام الصحيحة والمرفوضة (أرضي، أجنبي، قصير)، والأرقام العربية-الهندية، و`mask`.
- `tests/core/test_tokens.py` — توقيع صح، انتهاء (`LINK_EXPIRED`)، غرض مختلف، رقم طلب مختلف.
- `tests/core/test_exceptions.py` — كل نوع استثناء ← شكل الخطأ وكوده وstatus، وإن مفيش stack trace في الرد.
- `tests/core/test_middleware.py` — السر الداخلي (غلط وغايب وصح)، `X-Request-Id`، `X-Client-IP`، واستثناء `/webhooks` و`/health`.


### 5.3 `apps/storefront_config/` (L1)

#### `apps/storefront_config/models.py`
**In plain words:** إعدادات المتجر والصفحات والبنرات وأقسام الرئيسية.
**Responsibility:** T-04..T-07 بقيودها (قسم 7.2). **Must not:** يستورد كتالوج أو طلبات.
**Contains:** `StoreSettings` (`save()` بتفرض `id = 1`؛ `get()` classmethod بترجّع الصف الوحيد؛ `module_enabled(name)`)، `Page`، `Banner`، `HomeSection`.
**How it works:** `StoreSettings.save()` بتمسح كاش `config:*` وبتطلق `catalog.changed` بـ tag `config`. `Page.save()` بتنادي `sanitize.clean_html` على `body_ar/body_en`. **Edge cases:** `StoreSettings.objects.create` تاني بعد الصف الأول ← خطأ. **Related / Tested by:** `tests/storefront_config/test_config_api.py`.

#### `apps/storefront_config/services.py`
**In plain words:** الكتابة على الإعدادات.
**Responsibility:** `update_settings(data, actor)` و`validate_payment_methods(list)` و`set_module(name, enabled)`. **Must not:** تعدّل أسرار.
**How it works:** `update_settings` جوه `atomic`: بتتحقق إن أكواد `payment_methods` من الـ enum، وإن `locales` فيها `default_locale`، وإن `modules` أسماؤها من القائمة، وبتكتب `AuditLog` بالفرق. **Depends on / Used by:** ADM-04. **States and errors:** قيمة غلط ← `ValidationError` تظهر في الأدمن. **Related / Tested by:** `test_config_api.py`.

#### `apps/storefront_config/selectors.py`
**In plain words:** قراءة الإعدادات والصفحات والبنرات.
**Responsibility:** `get_store_config(lang)` و`get_published_page(slug)` و`list_policy_pages()` و`active_banner(kind)` و`home_sections()` و`list_page_slugs()`. **Must not:** كتابة.
**How it works:** `get_store_config` بتفلتر `payment_methods` بحسب جاهزية الـ adapters (`API-01`، قسم 8) وبتخزّن النتيجة في Redis 60 ثانية. الـ queries: `StoreSettings.objects.get(pk=1)` (مفيش index محتاج)، وصفحات `(is_published, show_in_footer, sort_order)`. **Related / Tested by:** `test_config_api.py`.

#### `apps/storefront_config/sanitize.py`
**In plain words:** تنظيف HTML صفحات المحتوى.
**Responsibility:** `clean_html(html) -> str`. **Must not:** تسمح بـ script أو style أو event handlers.
**Contains:** دالة واحدة بـ `nh3.clean` وقائمة سماح: وسوم (`p, h2, h3, h4, ul, ol, li, strong, em, a, br, table, thead, tbody, tr, th, td, blockquote, hr`)، وخصائص (`a: href, title`)، وبروتوكولات (`http, https, mailto, tel`)، و`rel="noopener noreferrer"` بيتضاف على الروابط الخارجية.
**Edge cases:** HTML تالف بيتصلح؛ نص فاضي ← `""`. **Related / Tested by:** `test_config_api.py` (حالة `<script>`).

#### `apps/storefront_config/serializers.py`
- `apps/storefront_config/serializers.py` — `StoreConfigSerializer` (شكل `StoreConfig`، كل الحقول للقراءة، و`payment_methods` من الـ selector) و`PageSerializer` (`slug/title/body_html/seo`). مفيش serializer للكتابة (الأدمن بيعدّل من `ModelAdmin`).

#### `apps/storefront_config/views.py`
**In plain words:** endpoints الإعدادات والصفحات.
**Responsibility:** `StoreConfigView` (`API-01`) و`PageDetailView` (`API-03`). **Must not:** ORM مباشر.
**How it works:** `GET` بتنادي `selectors` وبترجّع `Serializer(...).data`. `lang` بيتفحص بـ serializer مشترك. صفحة مش منشورة ← `NotFound`. **Related / Tested by:** `test_config_api.py`.

#### `apps/storefront_config/urls.py`
- `apps/storefront_config/urls.py` — `store/config` (API-01) و`pages/<slug:slug>` (API-03).

#### `apps/storefront_config/admin.py`
**In plain words:** شاشة المحتوى (P-35) وإدارة الصفحات والبنرات وأقسام الرئيسية.
**Responsibility:** `PageAdmin` و`BannerAdmin` و`HomeSectionAdmin` (Content وOwner: `E`). **Must not:** إضافة `StoreSettings` (ده ADM-04).
**How it works:** `PageAdmin`: `prepopulated` بالـ slug اللاتيني، معاينة النص المنظّف، وaction "نشر/إلغاء نشر". `BannerAdmin`: `list_filter` بالنوع والنشط. `HomeSectionAdmin`: التعديل فقط (بدون إضافة أو حذف). كل حفظ بيطلق `catalog.changed` (`home` أو `page:{slug}`). **Related / Tested by:** اختبار صلاحيات الأدمن.

#### `apps/storefront_config/admin_views.py`
**In plain words:** شاشة إعدادات المتجر (ADM-04).
**Responsibility:** view كاستم على `/admin/settings/store/` (Owner فقط). **Must not:** يظهر أسرار.
**How it works:** `ModelForm` على `StoreSettings` مقسّم أقسام (الهوية، الـ modules، طرق الدفع، الشحن والحدود، البائع، التحليلات)، و`save` بينادي `services.update_settings`. بيعرض تحذيرات `check_deployment` (محافظة من غير منطقة شحن، قالب واتساب غير معتمد). **Related / Tested by:** اختبار صلاحيات الأدمن.

#### `apps/storefront_config/management/commands/seed.py`
**In plain words:** أمر البيانات الأولية (قسم 7.4).
**Responsibility:** تنفيذ جدول الـ seed بالظبط. **Must not:** يكتب بيانات demo في production.
**Contains:** `Command` بـ `--demo` و`--owner-email` و`--noinput`. دوال: `seed_governorates` (27 محافظة ⚠️)، `seed_groups`، `seed_owner`، `seed_pages`، `seed_lite_box`، `seed_demo` (4 تصنيفات، قيم الألوان والمقاسات، 25 منتج بـ Variants ومخزون وصور نائبة من Pillow، علبتين وكارتين، كوبون `DEMO10`، منطقتين شحن، بانر hero، 30 منطقة من `FakeCourier`).
**How it works:** كل دالة `update_or_create` بمفتاح طبيعي (idempotent). `seed_owner` بيطلب كلمة سر تفاعليًا وبيطبع رابط TOTP. `--demo` مع `DEBUG=False` أو ملف `prod` ← `CommandError`. **Edge cases:** تشغيله على DB فاضية من غير migrations ← خطأ واضح. **Related / Tested by:** `tests/storefront_config/test_seed.py`.

#### `apps/storefront_config/management/commands/check_deployment.py`
**In plain words:** فحص جاهزية النشر (Flow 11 في `flows.md`).
**Responsibility:** تقرير بكل متغير ناقص وكل اتصال فاشل وكل تحذير إعداد. **Must not:** يغيّر حاجة.
**How it works:** (1) المتغيرات المطلوبة من قسم 9 في الـ overview حسب الـ adapters المفعّلة (Paymob/Bosta/واتساب). (2) اتصال DB وRedis وR2 (list bucket) وSMTP لو مفعّل. (3) تحذيرات: محافظة من غير `ShippingZone`، قالب واتساب مش `approved`، `whatsapp_number` فاضي، adapter Fake في prod، `ALLOWED_HOSTS` فيه `*`. (4) كود الخروج `1` لو فيه خطأ، و`0` مع تحذيرات فقط. **Related / Tested by:** `test_seed.py`، خطوة في CI للـ staging.

**الاختبارات:**
- `tests/storefront_config/test_config_api.py` — `API-01` (طرق الدفع بحسب جاهزية الـ adapters، وإن الأسرار مش بترجع)، `API-03` (منشورة وغير منشورة، `<script>` بيتنضّف)، والـ cache وتجديده.
- `tests/storefront_config/test_seed.py` — `seed` مرتين من غير تكرار، `--demo` مرفوض في prod، 27 محافظة، وإن `check_deployment` بيطلع الناقص.

### 5.4 `apps/geo/` (L1)

#### `apps/geo/models.py`
**In plain words:** شجرة العناوين وربط الكورير.
**Responsibility:** T-08..T-11. **Must not:** يعرف `shipping`.
**Contains:** `Governorate`، `City`، `Area`، `CourierAreaMap` بقيودها (قسم 7.2).
**Related / Tested by:** `tests/geo/test_geo_api.py`.

#### `apps/geo/services.py`
**In plain words:** كتابة المناطق وربطها بالكورير.
**Responsibility:** `upsert_courier_area(courier, external)` و`set_override(area, courier, external_id, actor)`. **Must not:** نداء الكورير (ده `shipping`).
**How it works:** `upsert_courier_area` بتلاقي/تنشئ `City` و`Area` من أسماء الكورير بتطبيع عربي (`catalog.text` مش متاح، فالتطبيع هنا دالة محلية صغيرة بنفس القواعد)، وبتكتب `CourierAreaMap` **إلا** لو `is_override=true`. **States and errors:** تعارض اسمين بعد التطبيع ← بتسجّل تحذير وبتسيب الموجود. **Related / Tested by:** `tests/shipping/test_bosta_adapter.py` (المزامنة).

#### `apps/geo/selectors.py`
**In plain words:** قراءة المحافظات والمناطق.
**Responsibility:** `list_governorates()` و`list_areas(governorate_id)` و`get_area(area_id)` و`area_belongs_to(area_id, governorate_id)`. **Must not:** كتابة.
**How it works:** `list_areas`: `Area` بـ `select_related("city")` حيث `city__governorate_id = X` و`is_active` مرتبة بـ `(city__name_ar, name_ar)`، بالـ index `(city_id, is_active)`. **Related / Tested by:** `test_geo_api.py`.

#### `apps/geo/serializers.py`
- `apps/geo/serializers.py` — `AreaSerializer` (`id`, `name` بحسب `lang`, `city_name`) و`GovernorateSerializer` (`id`, `name`, `is_served` بيتحط من `config/views`).

#### `apps/geo/views.py`
**In plain words:** endpoint مناطق المحافظة (`API-12`).
**Responsibility:** `AreaListView`. **How it works:** محافظة مش موجودة ← `NotFound`؛ غير كده `{items: [...]}`. **Related / Tested by:** `test_geo_api.py`.

#### `apps/geo/urls.py`
- `apps/geo/urls.py` — `geo/governorates/<int:id>/areas` (API-12). (`API-11` في `config/views.py`.)

#### `apps/geo/admin.py`
**In plain words:** إدارة المحافظات والمدن والمناطق وخريطة الكورير.
**Responsibility:** `ModelAdmin` لـ T-08..T-11 (Owner وOperator: `E`، Content: بدون وصول). **How it works:** المناطق: تفعيل/تعطيل بـ action، وبحث بالاسم. `CourierAreaMapAdmin`: تعديل `external_id` يدويًا بيعلّم `is_override=true` ويكتب `AuditLog`. المحافظات للقراءة فقط (من `seed`).

**الاختبارات:**
- `tests/geo/test_geo_api.py` — `API-12` (ترتيب، مناطق غير نشطة بتختفي، محافظة غير موجودة 404)، و`API-11` (`is_served` حسب منطقة الشحن).

### 5.5 `apps/notifications/` (L1)

#### `apps/notifications/models.py`
**Responsibility:** T-12 و T-13. **Contains:** `MessageTemplate`، `NotificationLog` (`mark_sent/delivered/read/failed`). **How it works:** `NotificationLog.params` بتتنضّف في `save()`: لو `template.name == "otp_login"` بتتحول `code` لـ `"***"`. **Related / Tested by:** `tests/notifications/test_templates.py`.

#### `apps/notifications/services.py`
**In plain words:** إرسال الرسايل وتسجيلها.
**Responsibility:** `send_template(name, *, to_phone=None, to_email=None, params, dedupe_key, order_number="")` و`mark_status(provider_message_id, status)`. **Must not:** يعرف طلبات أو عملاء.
**How it works:** (1) القالب موجود و`is_enabled` و`approved` (للواتساب) وإلا بيسجّل `failed` بـ `TEMPLATE_NOT_APPROVED`. (2) `NotificationLog.get_or_create(dedupe_key)`؛ موجود وغير `failed` ← يرجع من غير إرسال. (3) الإرسال بيتم في task (`tasks.send_message`) مش inline. (4) تحقق من `templates.py` إن المعاملات المطلوبة كلها موجودة. **Depends on / Used by:** handlers كل الـ apps. **States and errors:** معاملة ناقصة ← `ValueError` وقت التطوير. **Edge cases:** نفس `dedupe_key` بيمنع رسالتين لنفس الطلب. **Related / Tested by:** `test_templates.py`.

#### `apps/notifications/templates.py`
**In plain words:** تعريف القوالب الـ 8 (الأسماء والمعاملات).
**Responsibility:** `TEMPLATES: dict[str, TemplateSpec]`. **Must not:** نصوص الرسايل (النص في Meta).
**Contains:** لكل قالب: `name`، `channel`، `category`، `params` المطلوبة بالترتيب (`order_confirm_cod: [customer_name, order_number, total]`...)، `buttons` (`quick_reply` بـ payload `ACTION:{number}` أو `url`)، و`module_flag` لو بتتحكم فيه. نفس الأسماء والمعاملات في قسم 8.3 من الـ overview. **Edge cases:** تغيير اسم قالب بيتطلب migration بيانات. **Related / Tested by:** `test_templates.py`.

#### `apps/notifications/adapters/base.py`
**In plain words:** واجهة موحدة لإرسال الرسايل.
**Responsibility:** `MessageAdapter` (ABC) و`SendResult` (dataclass: `ok`, `provider_message_id`, `error_code`, `error_detail`). **Contains:** `send_template(to, template_name, language, components) -> SendResult`. **Must not:** منطق عمل. **Related:** `whatsapp.py`، `email.py`، `fake.py`.

#### `apps/notifications/adapters/whatsapp.py`
**In plain words:** الإرسال عبر WhatsApp Cloud API.
**Responsibility:** `WhatsAppAdapter.send_template`. **Must not:** يفسّر ردود العملاء (ده webhook).
**How it works:** `POST https://graph.facebook.com/{WHATSAPP_API_VERSION}/{WHATSAPP_PHONE_NUMBER_ID}/messages` بـ `Authorization: Bearer {WHATSAPP_ACCESS_TOKEN}` ✅، والـ body `{messaging_product: "whatsapp", to, type: "template", template: {name, language: {code}, components}}`. `components`: `body` بمعاملات `text`، وزر `quick_reply` بـ `{type: "button", sub_type: "quick_reply", index, parameters: [{type: "payload", payload: "CONFIRM:ORD-1042"}]}` ⚠️ (شكل الـ payload يتأكد من docs ميتا). الرد الناجح فيه `messages[0].id` (`wamid`). `httpx` بـ timeout 5/15 ثانية. أخطاء Meta (مثل قالب مش معتمد أو رقم غير صالح) بتتحول لـ `SendResult(ok=False, error_code=...)` وما بتتعاملش كاستثناء. **Edge cases:** `429` من Meta ← retry من الـ task. الرقم لازم E.164 بدون `+` في الـ API ⚠️. **Related / Tested by:** `tests/notifications/test_whatsapp_webhook.py` (مع `respx`).

#### `apps/notifications/adapters/email.py`
**In plain words:** الإيميل عبر `MAILERS`.
**Responsibility:** `EmailAdapter.send_template` لتنبيهات الأدمن (إيميلات بسيطة نص + HTML من قوالب Django محلية). **How it works:** `send_mail(..., mailer="default")` ✅ (Django 6.1). `SendResult` بدون `provider_message_id`. اختياري: لو `SMTP_HOST` فاضي بيتجاهل بصمت ويسجّل `skipped`.

#### `apps/notifications/adapters/fake.py`
**Responsibility:** `FakeAdapter`: بيخزن كل رسالة في قايمة `sent` (للاختبار) ويطبعها في dev، ويرجّع `ok=True` وID وهمي. **Used by:** dev وtest، ويرفض يشتغل في prod (`check_deployment`).

#### `apps/notifications/webhooks.py`
**In plain words:** webhook واتساب (`API-51` و`API-52`).
**Responsibility:** `WhatsAppWebhookView` (GET/POST). **Must not:** معالجة ثقيلة في الـ request.
**How it works:** مواصفة كاملة في قسم 8: `GET` handshake بـ `hub.verify_token`، و`POST` بتفحص `X-Hub-Signature-256` على `request.body` ثم بتسجّل كل رسالة/حالة في `WebhookEvent` وبتجدول `tasks.process_whatsapp_event`. `AllowAny` (من غير secret داخلي). **Related / Tested by:** `tests/notifications/test_whatsapp_webhook.py`.

#### `apps/notifications/handlers.py`
**In plain words:** مستهلكات الأحداث اللي بتبعت الرسايل.
**Responsibility:** handlers لـ `order.placed` و`order.confirmed` و`order.shipped` و`order.delivered` و`return.requested` و`inventory.low_stock` و`review.submitted` و`payment.proof_submitted`. **Must not:** يستورد `orders`.
**How it works:** كل handler بيبني المعاملات من الـ payload (لازم الـ payload يحمل الاسم والرقم والإجمالي ورقم التتبع)، وبينادي `send_template` بـ `dedupe_key = "{template}:{order_number}"`: `order.placed` ← `order_confirm_cod` لو `payment_method == cod`؛ `order.confirmed` ← `order_received_paid` لو مش COD؛ `order.shipped` ← `order_shipped`؛ `order.delivered` ← `order_delivered`. أحداث الأدمن (`return.requested` وغيره) بتبعت إيميل لـ `ADMIN_ALERT_EMAILS`. **Edge cases:** الـ payload ناقص حقل ← الـ handler بيسجّل خطأ ويكمل. **Related / Tested by:** اختبارات `orders` (`test_cod_flow.py`).

#### `apps/notifications/tasks.py`
**In plain words:** الإرسال بـ retry وتحديث الحالات وإعادة المحاولة.
**Responsibility:** `send_message(log_id)` و`process_whatsapp_event(event_id)` و`retry_failed()` و`purge_old_logs()`. **How it works:** `send_message` بتنادي الـ adapter؛ `SendResult.ok` ← `sent`، غير كده `failed` (retry بـ backoff لحد 4 مرات للأخطاء المؤقتة: `429` و`5xx` وtimeout، ولا retry للأخطاء الدائمة زي قالب غير معتمد). `process_whatsapp_event` (مواصفتها في `API-52`) بتنشر `whatsapp.button_pressed` أو بتحدّث `NotificationLog`. `retry_failed` بتعيد `failed` المؤقتة الأحدث من ساعة. `purge_old_logs` بتمسح اللي أقدم من 90 يوم (T-13). **Edge cases:** `process_whatsapp_event` idempotent (حالة أقدم من الحالية بتتجاهل: `read` ما ترجعش `delivered`). **Related / Tested by:** `test_whatsapp_webhook.py`.

#### `apps/notifications/admin.py`
**In plain words:** شاشة P-37 (القوالب وسجل الإرسال).
**Responsibility:** `MessageTemplateAdmin` (Owner: `E`، Operator: `V`) و`NotificationLogAdmin` (للقراءة فقط). **How it works:** `list_filter` بالحالة والقناة، وaction "إعادة إرسال" للفاشل، وعرض الرقم مخفي (`mask`) في القائمة.

#### `apps/notifications/urls.py`
- `apps/notifications/urls.py` — `whatsapp` (GET وPOST) تحت `/webhooks/`.

#### `apps/notifications/apps.py`
- `apps/notifications/apps.py` — `ready()` بتستورد `handlers` وبتسجّلهم في `core.events`.

**الاختبارات:**
- `tests/notifications/test_whatsapp_webhook.py` — handshake، توقيع غلط (403)، توقيع صح على raw body، ضغطة `CONFIRM:ORD-1042` بتنشر الحدث، رقم غير مطابق، حالة `delivered`، تكرار نفس الرسالة.
- `tests/notifications/test_templates.py` — كل قالب في `TEMPLATES` له معاملاته، `dedupe_key` بيمنع التكرار، الـ OTP بيتخزن `***`، وقالب غير معتمد ← `failed`.

### 5.6 `apps/catalog/` (L2)

#### `apps/catalog/models.py`
**In plain words:** الكتالوج: تصنيفات وتشكيلات ومنتجات وvariants وصور وقيم الخيارات.
**Responsibility:** T-14..T-20. **Must not:** يعرف المخزون (`inventory`) أو التقييمات.
**Contains:** `Category`، `Collection`، `CollectionProduct`، `Product`، `Variant`، `ProductMedia`، `OptionValue`، و`ProductStatus`. `Product.publish_errors()` بترجّع أسباب عدم الجاهزية (مفيش Variant نشط، مفيش صورة `scale`، مفيش سعر، مفيش تصنيف). `Variant.label(lang)` ("ذهبي، 17").
**How it works:** القيود في `Meta` (قسم 7.2). **Edge cases:** منتج `published` بيتمنع تعديله لحالة تفقده الشروط (الأدمن بيعرض الأسباب). **Related / Tested by:** `tests/catalog/test_services.py`.

#### `apps/catalog/services.py`
**In plain words:** كتابة الكتالوج.
**Responsibility:** `publish_product(p)`، `archive_product(p)`، `recompute_prices(product_id)`، `set_stock_flag(product_id)`، `set_rating_summary(product_id, avg, count)`، `set_best_sellers(rank: dict)`، `rebuild_denormalized()`، `on_catalog_changed(...)`. **Must not:** يستورد `inventory`/`reviews` (هما اللي بينادوها).
**How it works:** `publish_product`: `publish_errors()` فاضية وإلا `ValidationError`، `status=published`، `published_at`. `recompute_prices`: أقل `price_piasters` لـ Variants نشطة ← `price_from_*`. `set_stock_flag`: بياخد قيمة محسوبة من الـ caller (`inventory`)؛ لو القيمة اتغيرت بيحدّث ويطلق `catalog.changed`. `set_rating_summary`: يكتب في نفس transaction المستدعي (`I-22`). `set_best_sellers`: bulk update لـ `units_sold_30d`. `on_catalog_changed`: بتحسب الـ tags (`product:{slug}`، `category:{slug}`، `collection:*`، `home`، `catalog`) وبتنشر `catalog.changed` (`LD-22` في الـ overview). **Edge cases:** `rebuild_denormalized` idempotent (admin action). **Related / Tested by:** `tests/catalog/test_services.py`.

#### `apps/catalog/selectors.py`
**In plain words:** كل قراءات الكتالوج.
**Responsibility:** `list_products(filters, sort, lang)` و`facets(base_qs)` و`get_product_detail(slug)` و`related_products(product)` و`list_categories()` و`list_collections()` و`products_for_cards(ids)` و`published_slugs()`. **Must not:** كتابة.
**How it works:** مواصفة `API-07` في قسم 8. كل selector بيحدد `select_related`/`prefetch_related` (أول صورتين بـ `Prefetch(queryset=ProductMedia.order_by("sort_order")[:2])` عن طريق window function)، وبيضيف `.fetch_mode(FETCH_PEERS)`. **الـ indexes اللي بتخدم:** `(status, category, published_at)` للتصنيف بالأحدث، `(status, price_from_piasters)` للسعر، `(status, units_sold_30d)` للأكثر مبيعًا، GIN trigram لـ `q`. **Edge cases:** `q` أقصر من 3 حروف ← `icontains` بدل trigram. **Related / Tested by:** `test_catalog_api.py`.

#### `apps/catalog/filters.py`
**In plain words:** معاملات فلترة `API-07`.
**Responsibility:** `ProductFilter(django_filters.FilterSet)`. **Must not:** ordering (ده في الـ selector).
**Contains:** `category`، `collection`، `min_price`، `max_price`، `color`/`material`/`size` (`MultipleChoice` على الأكواد)، `in_stock`، `q`. **How it works:** `min_price > max_price` ← `ValidationError` (`OUT_OF_RANGE`). الفلاتر المتعددة بتتكرر في الـ query string. **Related / Tested by:** `test_catalog_api.py`.

#### `apps/catalog/text.py`
**In plain words:** تطبيع النص العربي للبحث.
**Responsibility:** `normalize(text) -> str` و`build_search_text(product)`. **Must not:** DB.
**How it works:** (1) حروف صغيرة للإنجليزي. (2) توحيد الألف (`أإآ` ← `ا`)، والياء (`ى` ← `ي`)، والتاء المربوطة (`ة` ← `ه`). (3) إزالة التشكيل والتطويل. (4) توحيد الأرقام العربية-الهندية للغربية. (5) ضغط المسافات. `build_search_text` بتجمع (عنوان عربي + إنجليزي + وصف + خامة + طلاء). **Edge cases:** نص فاضي ← `""`. **Related / Tested by:** `tests/catalog/test_search_text.py`.

#### `apps/catalog/serializers.py`
**In plain words:** أشكال المنتجات.
**Responsibility:** `MediaSerializer` و`ImageRefSerializer` و`VariantSerializer` و`ProductCardSerializer` و`ProductDetailSerializer` (قسم 6.1 في الـ overview). **How it works:** `title`/`description` بتتحل بالـ `lang`. `ProductCard.badges` بتتحسب في الـ serializer من أعمدة جاهزة (مفيش query). `Variant.in_stock` و`max_quantity` من `availability` map بيتمرّر في الـ context (ما بيعملش query لكل variant). **Related / Tested by:** `test_catalog_api.py`.

#### `apps/catalog/views.py`
**Responsibility:** `CategoryListView` (`API-05`)، `CollectionListView` (`API-06`)، `ProductListView` (`API-07`)، `ProductDetailView` (`API-08`)، `RelatedProductsView` (`API-09`). **How it works:** رقيقة: validate ← selector ← serializer. **Related / Tested by:** `test_catalog_api.py`.

#### `apps/catalog/urls.py`
- `apps/catalog/urls.py` — `categories`، `collections`، `products`، `products/<slug>`، `products/<slug>/related` (API-05..09). (`/products/<slug>/reviews` في `reviews/urls.py`.)

#### `apps/catalog/admin.py`
**In plain words:** شاشتي P-28 (المنتجات والـ Variants) وP-30 (التصنيفات والتشكيلات).
**Responsibility:** `ProductAdmin` مع inlines (`VariantInline`، `ProductMediaInline`)، و`CategoryAdmin`، و`CollectionAdmin` (مع `CollectionProductInline`)، و`OptionValueAdmin`. (Content: `E`، Operator: `V`.) **Must not:** تعديل المخزون بعد الإنشاء.
**How it works:** عند إنشاء `Variant` بيتعمل `InventoryItem` بالمخزون الأولي من حقل مؤقت في الـ inline (عن طريق `inventory.services.create_item` بـ `StockMovement(adjust, initial)`). actions: "نشر" (بيعرض أسباب الرفض)، "أرشفة"، "إعادة بناء الأعمدة المحسوبة" (`rebuild_denormalized`). رفع الصور بيمر على `core.images` وبيحسب `width/height`. حفظ أو حذف أي حاجة بيطلق `catalog.changed`. `Variant` المباع ما بيتمسحش (بيتعطّل).

#### `apps/catalog/signals.py`
**In plain words:** إشارات الكتالوج.
**Responsibility:** `post_save`/`post_delete` على `Product` و`Variant` و`ProductMedia` و`CollectionProduct`. **Must not:** منطق ثقيل.
**How it works:** `Product.pre_save`: `search_text = build_search_text(...)`. `Variant.post_save/post_delete`: `recompute_prices`. `ProductMedia.post_delete`: حذف الملف من R2. الكل بيستدعي `on_catalog_changed` بعد الـ commit. **Edge cases:** الـ bulk updates (`set_best_sellers`) بتتخطى الـ signals عن قصد (مفيش تأثير على الكاش). **Related / Tested by:** `tests/catalog/test_services.py`.

#### `apps/catalog/apps.py`
- `apps/catalog/apps.py` — `ready()` بتستورد `signals`.

**الاختبارات:**
- `tests/catalog/test_catalog_api.py` — `API-05..09`: الفلاتر والترتيب والـ facets والـ badges، وعدد الـ queries ثابت (`django_assert_max_num_queries(8)`)، و`draft` بيختفي، وإن رقم المخزون الحقيقي مش بيرجع.
- `tests/catalog/test_search_text.py` — التطبيع (ألف/ياء/تاء/تشكيل/أرقام) والبحث بـ `q` (مطابقة جزئية وtrigram).
- `tests/catalog/test_services.py` — `publish_product` (الأسباب)، `recompute_prices`، `set_rating_summary`، وإن تعديل بيطلق `catalog.changed` بالـ tags الصح.


### 5.7 `apps/customers/` (L2)

#### `apps/customers/models.py`
**Responsibility:** T-21..T-24. **Contains:** `Customer` (فيها `is_authenticated = True` و`is_anonymous = False` كـ properties عشان DRF يعتبره user)، `Address`، `OTPChallenge`، `BlockedPhone`. **How it works:** القيود في قسم 7.2. `Address.clean()` بتتأكد إن `area` تابعة لـ `governorate`. `Customer.save()` بتطبّع `phone` بـ `core.phone`. **Related / Tested by:** `tests/customers/test_auth_api.py`.

#### `apps/customers/services.py`
**In plain words:** كتابة العملاء والعناوين والحظر.
**Responsibility:** `get_or_create_by_phone(phone, name=None, marketing=False)` و`is_blocked(phone)` و`block(phone, reason, actor)` و`unblock` و`add_address(customer, data)` و`update_address` و`delete_address` و`set_default`. **Must not:** يعرف `orders`/`cart`.
**How it works:** `get_or_create_by_phone`: `get_or_create(phone)` (race-safe بالـ unique)، وبيحط `name` لو فاضي بس، و`marketing_opt_in` + `marketing_opt_in_at` عند أول موافقة. العناوين: حد أقصى 10، وأول واحد افتراضي، و`set_default` بيشيل الباقي في نفس `atomic`. **Edge cases:** حذف الافتراضي بيرقّي الأحدث. **Related / Tested by:** `test_addresses_api.py`.

#### `apps/customers/otp.py`
**In plain words:** توليد الـ OTP والتحقق منه.
**Responsibility:** `request_code(phone, ip)` و`verify_code(challenge_id, code)`. **Must not:** يبعت الرسالة بنفسه.
**How it works:** مواصفة `API-27/28` في قسم 8. الكود `f"{secrets.randbelow(10**6):06d}"`. `hash_code(code)` = HMAC-SHA256 بمفتاح مشتق (`hashlib.sha256(SECRET_KEY + b"otp")`). `verify` بتقفل الصف (`select_for_update`)، وبتقارن بـ `hmac.compare_digest`، وبتزوّد `attempts` بـ `F()`. بعد النجاح بتنادي `services.create_session`. الإرسال: `request_code` بترجّع الكود للـ view داخل on_commit عن طريق `notifications.services.send_template("otp_login", ...)` (الكود بيتمرّر للـ task في الـ args فقط، **مش بيتخزن في DB**). **States and errors:** `OTP_INVALID`/`OTP_EXPIRED`/`OTP_LOCKED`. **Edge cases:** الـ challenge المنتهي بيتعلّم `expired` وقت المحاولة. **Related / Tested by:** `tests/customers/test_otp.py`.

#### `apps/customers/authentication.py`
**In plain words:** التعرف على العميل من `X-Session-Token`.
**Responsibility:** `SessionTokenAuthentication` (DRF). **Must not:** CSRF (مفيش كوكيز).
**How it works:** `authenticate(request)`: بيقرا `X-Session-Token`؛ مفيش ← `None` (anonymous)؛ بيفتح `SessionStore(session_key)`؛ مش موجودة ← `AuthenticationFailed`؛ بيتحقق من `customer_id` و`created_at` (عمر مطلق ≤ `CUSTOMER_SESSION_MAX_AGE` 90 يوم) وإن الـ customer `is_active`؛ بيجدد الـ sliding (30 يوم) بكتابة وحدة في الساعة؛ بيرجّع `(customer, session_key)`. `SessionTokenOptionalAuthentication` بتسكت لو الـ session منتهية (للـ `API-30` والمفضلة). **Related / Tested by:** `tests/customers/test_auth_api.py`.

#### `apps/customers/selectors.py`
- `apps/customers/selectors.py` — `get_by_phone(phone)` و`list_addresses(customer, lang)` (بـ `select_related(governorate, area)`، الافتراضي أولًا) و`get_address(customer, id)` (ملكية: `customer=customer` وإلا `None`). الـ index: `(customer_id, is_default DESC)`.

#### `apps/customers/serializers.py`
- `apps/customers/serializers.py` — `CustomerSerializer`، `AddressSerializer`، `AddressInputSerializer` (يتحقق: `area` تابعة لـ `governorate`، `street` 3..255، `landmark` 2..150)، `OTPRequestSerializer` (`phone` بالتطبيع)، `OTPVerifySerializer` (`challenge_id` UUID، `code` 6 أرقام)، `CustomerUpdateSerializer` (`name` 1..80).

#### `apps/customers/views.py`
**Responsibility:** `OTPRequestView` (`API-27`)، `OTPVerifyView` (`API-28`)، `LogoutView` (`API-29`)، `MeView` (`API-30` GET، `API-31` PATCH)، `AddressListCreateView` (`API-34`/`API-35`)، `AddressDetailView` (`API-36`/`API-37`). **How it works:** الـ throttle scopes وauthentication مذكورين في مواصفات الـ endpoints. `MeView.get` بتستخدم الـ optional authentication. **Related / Tested by:** `test_auth_api.py`، `test_addresses_api.py`.

#### `apps/customers/urls.py`
- `apps/customers/urls.py` — `auth/otp/request`، `auth/otp/verify`، `auth/logout`، `auth/me`، `me`، `me/addresses`، `me/addresses/<int:id>`. (`me/orders` في `orders/urls.py` و`me/rewards` في `loyalty/urls.py`.)

#### `apps/customers/tasks.py`
**Responsibility:** `purge_otp()`: يمسح `OTPChallenge` الأقدم من 24 ساعة، وبيمسح sessions العملاء المنتهية (`clearsessions` للمنتهية بس). **How it works:** idempotent، كل ساعة. **Related / Tested by:** `tests/customers/test_otp.py`.

#### `apps/customers/admin.py`
**In plain words:** شاشة P-34 (العملاء وقائمة المحظورين).
**Responsibility:** `CustomerAdmin` (Owner وOperator: `E`)، `BlockedPhoneAdmin`، و`OTPChallengeAdmin` (للقراءة). **How it works:** الرقم بيتعرض مخفي في القائمة والتفاصيل بتعرضه كامل للـ Operator (للتواصل). actions: "حظر الرقم" (بيطلب سبب ويكتب `AuditLog`)، "إيقاف الحساب". مفيش حذف عميل. **Related / Tested by:** اختبار صلاحيات الأدمن.

**الاختبارات:**
- `tests/customers/test_otp.py` — توليد وتحقق، الانتهاء، القفل بعد 5 محاولات، cooldown الإرسال، إن الكود مش بيتخزن ولا بيتسجل، rate limits.
- `tests/customers/test_auth_api.py` — `API-27..31`: رد ثابت للرقم الموجود وغير الموجود، session جديدة عند كل دخول، `me` بدون session، الانتهاء المطلق 90 يوم، والـ logout idempotent.
- `tests/customers/test_addresses_api.py` — `API-34..37`: الملكية (`404` لعنوان غيره)، العنوان الافتراضي الواحد، حد 10، ترقية الافتراضي عند الحذف.

### 5.8 `apps/shipping/` (L2)

#### `apps/shipping/models.py`
**Responsibility:** T-25..T-28. **Contains:** `ShippingZone`، `ShippingZoneGovernorate`، `Shipment` (فيها `is_active` property: ليست في `{delivered, returned, cancelled}`)، `ShipmentEvent`، و`ShipmentStatus`. `Shipment.order` FK نصي `"orders.Order"` (`R2`). **Related / Tested by:** `tests/shipping/test_status_map.py`.

#### `apps/shipping/services.py`
**In plain words:** تقدير الشحن وإنشاء الشحنة وتطبيق الحالات.
**Responsibility:** `estimate(governorate_id, subtotal)` و`zone_for(governorate_id)` و`create_shipment(request: ShipmentRequest)` و`apply_status(shipment, external_status, code, occurred_at, source, payload)` و`sync_areas()` و`cancel_shipment(shipment)`. **Must not:** يستورد `orders` (الـ caller بيمرّر `ShipmentRequest` dataclass).
**How it works:** `estimate`: منطقة نشطة للمحافظة وإلا `SHIPPING_UNAVAILABLE`؛ الحد المجاني الفعلي = أقل واحد بين المنطقة والعام والحملات (عن طريق `promotions` ← لكن `shipping` L2 ما يستوردش `promotions` L3: الحد العام والحملات بيتمرروا من الـ caller `cart/pricing`، و`estimate` بيحسب من حد المنطقة فقط وبيرجّع `zone_threshold`). `create_shipment`: بينشئ `Shipment(pending_creation)` ثم بينادي adapter `create(...)` (برا أي transaction) ويحدّث `external_id/tracking_number/status=created`؛ أي فشل ← يفضل `pending_creation` وتتجدول retry. `apply_status`: بيحوّل (قسم 6.3)، بيكتب `ShipmentEvent` (unique بيمنع التكرار)، يحدّث الشحنة، وينشر `shipment.status_changed` بس لو الحالة الداخلية اتغيرت. **Edge cases:** حالة قديمة (أقدم من آخر حدث) بتتسجل بس مبتغيّرش الشحنة. **Related / Tested by:** `tests/shipping/test_status_map.py`.

#### `apps/shipping/selectors.py`
- `apps/shipping/selectors.py` — `served_governorate_ids()` (المحافظات في منطقة نشطة، للـ `API-11`)، `active_shipment_for(order_id)`، `list_active_shipments()` (لـ polling، بالفهرس `(status, updated_at)`)، `board_rows(filters)` (ADM-03).

#### `apps/shipping/adapters/base.py`
**In plain words:** واجهة الكورير.
**Responsibility:** `CourierAdapter` (ABC) و dataclasses: `ShipmentRequest` (`order_number`, اسم/رقم/عنوان المستلم بالنص وبمعرّفات الكورير، `cod_amount_piasters`, `items_description`, `notes`)، `CreatedShipment` (`external_id`, `tracking_number`, `tracking_url`)، `CourierStatus` (`external_status`, `external_code`, `occurred_at`). **Contains:** `create(req)`, `get_status(external_id)`, `cancel(external_id)`, `awb_pdf(external_id)`, `list_areas()`, `verify_webhook(request)`. **Must not:** منطق عمل.

#### `apps/shipping/adapters/bosta.py`
**In plain words:** تنفيذ Bosta.
**Responsibility:** `BostaAdapter`. **Must not:** تغيير حالات الطلب.
**How it works:** `httpx.Client(base_url=BOSTA_BASE_URL)` بـ `Authorization: <BOSTA_API_KEY>` ⚠️ و timeout 5/20 ثانية. `create`: `POST` إنشاء تسليم بنوع "Send" و`cod` (بالجنيه من القروش)، و`receiver` (الاسم والموبايل)، و`dropOffAddress` (كود المدينة وحيّ/منطقة من `CourierAreaMap`، والعنوان `firstLine=street` و`secondLine=landmark`)، و`businessReference = order_number`، وبيرجّع `_id` ورقم التتبع ⚠️ (أسماء الحقول من SDKs وتتأكد من docs Bosta وقت Phase 6). `get_status`: قراءة التسليم وترجمة `state`. `awb_pdf`: بيجيب الـ AWB للطباعة. `list_areas`: المدن والمناطق والأحياء لمزامنة `geo`. `verify_webhook`: السر المشترك constant-time من header أو query ⚠️ (`OQ-14`). **Edge cases:** `4xx` من Bosta (عنوان غير مطابق) ← `CourierError(permanent=True)` والـ Operator بيعدّل `CourierAreaMap` ويعيد. `5xx`/timeout ← `permanent=False` (retry). **Related / Tested by:** `tests/shipping/test_bosta_adapter.py` (مع `respx`).

#### `apps/shipping/adapters/manual.py`
**Responsibility:** `ManualCourierAdapter`: لعميل من غير API كورير. `create` بيرجّع `CreatedShipment` بـ `external_id=""` وبدون tracking (الـ Operator بيلصق رقم التتبع يدويًا من الأدمن)، و`get_status`/`cancel` no-op، و`list_areas` فاضية، و`verify_webhook` بيرفض كل حاجة. الحالات بتتحدّث يدويًا من ADM-03 (`apply_status(source="manual")`).

#### `apps/shipping/adapters/fake.py`
**Responsibility:** `FakeCourierAdapter` للتطوير والاختبار: `create` بيرجّع رقم تتبع وهمي، `list_areas` فيها 30 منطقة ثابتة (بيستخدمها `seed --demo`)، و`advance(shipment_id)` helper في الاختبارات بيحرّك الحالات. بيرفض الشغل في prod.

#### `apps/shipping/adapters/registry.py`
- `apps/shipping/adapters/registry.py` — `get_courier()` بترجّع الـ adapter حسب `StoreSettings.courier` (`bosta` ← `BostaAdapter`، `manual`، `fake`)؛ في الاختبارات `set_courier(adapter)` للتبديل. كاش instance واحد لكل process.

#### `apps/shipping/status_map.py`
**In plain words:** ترجمة حالات Bosta للحالات الداخلية.
**Responsibility:** `to_internal(external_code, external_status) -> ShipmentStatus`. **Must not:** DB أو شبكة.
**How it works:** جدول ثابت من كود/اسم الحالة عند Bosta لحالات الـ `shipment_status` العشرة (مثلًا: تم الإنشاء ← `created`، تم الاستلام من التاجر ← `picked_up`، في الطريق ← `in_transit`، خرج للتسليم ← `out_for_delivery`، تم التسليم ← `delivered`، فشل التسليم ← `delivery_failed`، راجع للتاجر ← `returning`/`returned`، ملغي ← `cancelled`). **الجدول الفعلي بيتكتب وبيتختبر من توثيق Bosta وقت Phase 6 ⚠️** (`tools.md`). حالة مش معروفة ← بيرجّع `None`، والـ service بتسجّل الحدث الخام من غير ما تغيّر الحالة وتنبّه الأدمن. **Related / Tested by:** `test_status_map.py` (كل حالة خارجية لها داخلية).

#### `apps/shipping/webhooks.py`
**Responsibility:** `BostaWebhookView` (`API-50`). **How it works:** `adapter.verify_webhook` ← `event_id = sha256(canonical(body))` ← `WebhookEvent` (`ON CONFLICT DO NOTHING`) ← `200` ← `process_bosta_event.delay`. `AllowAny`. **Related / Tested by:** `test_shipping_webhook.py`.

#### `apps/shipping/tasks.py`
**In plain words:** مهام الشحن.
**Responsibility:** `create_shipment_task(order_id)` و`process_bosta_event(event_id)` و`poll_active_shipments()` و`sync_courier_areas()`. **How it works:** `create_shipment_task` (من `orders.tasks`): retry أقصاه 5 بـ backoff للأخطاء المؤقتة، والدائمة بتنبّه الأدمن وبتسيب الشحنة `pending_creation`. `process_bosta_event`: يقرا الحالة الحقيقية بـ `get_status` ويطبّقها (`API-50`). `poll_active_shipments`: للشحنات النشطة اللي `last_synced_at` أقدم من ساعة، شبكة أمان لو الـ webhook ضاع. `sync_courier_areas`: `list_areas()` ← `geo.services.upsert_courier_area`. كلها idempotent. **Related / Tested by:** `test_shipping_webhook.py`، `test_bosta_adapter.py`.

#### `apps/shipping/admin.py`
**In plain words:** إدارة مناطق الشحن والشحنات.
**Responsibility:** `ShippingZoneAdmin` (Owner: `E`، Operator: `V`) مع inline المحافظات، و`ShipmentAdmin` (Operator وOwner: `E`، لقراءة وتعديل رقم التتبع يدويًا في الكورير اليدوي). **How it works:** `ShippingZoneGovernorate` بيرفض محافظة في منطقتين (unique). `ShipmentAdmin`: actions "إلغاء الشحنة" و"إعادة المحاولة" و"تعليم COD مُسوّى". **Related / Tested by:** اختبار صلاحيات الأدمن.

#### `apps/shipping/admin_views.py`
**In plain words:** شاشة Shipments board (ADM-03).
**Responsibility:** view على `/admin/shipping/board/` (Operator وOwner). **How it works:** لوح بالشحنات النشطة مقسّمة بالحالة، وتمييز المتأخر (`out_for_delivery` أكتر من 48 ساعة، `delivery_failed`)، وفلتر بالمحافظة والكورير، وزر طباعة AWB (`awb_pdf`)، وزر "إنشاء شحنة" للطلبات `preparing` اللي مالهاش شحنة (بينادي `orders.services.transitions`.. لا: بينادي `create_shipment_task`). الـ queries بالفهرس `(status, updated_at)`. **Related / Tested by:** اختبار صلاحيات الأدمن.

#### `apps/shipping/urls.py`
- `apps/shipping/urls.py` — `bosta` (POST) تحت `/webhooks/`.

**الاختبارات:**
- `tests/shipping/test_bosta_adapter.py` — إنشاء شحنة (جسم الطلب والـ COD بالقروش ← جنيه)، أخطاء `4xx/5xx`/timeout بـ `respx`، `list_areas`، وسر الـ webhook.
- `tests/shipping/test_status_map.py` — كل حالة Bosta لها حالة داخلية، وحالة مجهولة ← `None`.
- `tests/shipping/test_shipping_webhook.py` — سر غلط 403، تكرار الحدث، الحالة الحقيقية من الـ API مش من الـ payload، `shipment.status_changed` بتتنشر مرة، polling بيصلح webhook ضايع.

### 5.9 `apps/payments/` (L2)

#### `apps/payments/models.py`
**Responsibility:** T-29..T-31. **Contains:** `Payment`، `PaymentAttempt`، `TransferProof`، و enums. `Payment.order` FK نصي (`R2`). `Payment.is_online` property. **How it works:** القيود في قسم 7.2. **Related / Tested by:** `tests/payments/test_payment_webhook.py`.

#### `apps/payments/services.py`
**In plain words:** كل قواعد الدفع.
**Responsibility:** `create_payment(order_id, method, amount, expires_at)` و`start_payment(payment, method, order_ctx)` و`handle_paid(payment, attempt, tx_id)` و`handle_failed(attempt, code, message)` و`mark_cod_paid(order_id)` و`record_transfer_proof(payment, image, reference)` و`review_transfer_proof(proof, approve, reason, actor)` و`expire(payment)` و`reconcile(payment)`. **Must not:** يستورد `orders`.
**How it works:** `handle_paid` في `atomic` بتقفل الدفعة وتتأكد إنها `pending` (idempotent: `paid` بالفعل ← لا شيء)، وتحدّث الـ attempt والدفعة (`paid_at`)، وتنشر `payment.paid`. `handle_failed`: الـ attempt `failed` فقط (الدفعة تفضل `pending`) وتنشر `payment.failed`. `review_transfer_proof(approve=True)`: `handle_paid` بدون attempt. `expire`: لو `pending` وعدّى `expires_at` ← `failed`. `reconcile`: بتسأل المزود (`adapter.query`) عن الحالة. `mark_cod_paid` من handler `order.delivered`. **Edge cases:** `amount` ≠ مبلغ المعاملة ← مفيش تغيير وتنبيه (`I-09`). **Related / Tested by:** `test_payment_webhook.py`، `test_transfer_proof.py`.

#### `apps/payments/selectors.py`
- `apps/payments/selectors.py` — `get_payment_for_order(order_id)` و`latest_attempt(payment)` و`pending_online_payments()` (للـ reconcile، فهرس `(status, expires_at)`) و`submitted_proofs()` (فهرس `(status, created_at)`).

#### `apps/payments/adapters/base.py`
**Responsibility:** `PaymentAdapter` (ABC) وdataclasses `IntentionRequest` (`amount_piasters`, `method`, `items`, `billing`, `special_reference`, `notification_url`, `redirection_url`)، `Intention` (`intention_id`, `provider_order_id`, `payment_url`)، `ProviderStatus`. **Contains:** `create_intention`, `query`, `verify_webhook(request) -> ParsedEvent`.

#### `apps/payments/adapters/paymob.py`
**In plain words:** تنفيذ Paymob.
**Responsibility:** `PaymobAdapter`. **Must not:** يغيّر حالة طلب.
**How it works:** `create_intention`: يتحقق إن مجموع `items` = `amount` (`I-23`) ← `POST {PAYMOB_BASE_URL}/v1/intention/` بـ `Authorization: Token {PAYMOB_SECRET_KEY}` ✅ والجسم: `amount` (بالقروش)، `currency="EGP"`، `payment_methods` (من `PAYMOB_INTEGRATION_IDS` حسب `method`)، `items`، `billing_data` (اسم ورقم من الطلب، وباقي الحقول المطلوبة بقيم `NA` ⚠️)، `special_reference`، `notification_url`، `redirection_url` ✅. بيبني `payment_url` من `public_key` و`client_secret` من الرد (unified checkout) ⚠️ شكل الرابط يتأكد. `verify_webhook`: الـ 20 حقل بالترتيب (قسم `API-49`) ← HMAC-SHA512 ← مقارنة constant-time مع `?hmac` ✅، ويرجّع `ParsedEvent` (event_id، transaction_id، provider_order_id، amount_cents، success، pending، is_refunded، is_voided). `query`: بيسأل Paymob عن حالة معاملة (للـ reconcile) ⚠️ endpoint يتأكد. **Edge cases:** الـ `client_secret` ما بيتخزنش. `PAYMOB_*` ناقصة ← الـ adapter مش جاهز ← الطريقة بتختفي من `API-01`. **Related / Tested by:** `tests/payments/test_paymob_adapter.py` (fixtures من docs).

#### `apps/payments/adapters/manual_transfer.py`
**Responsibility:** `ManualTransferAdapter` لـ InstaPay: `create_intention` بيرجّع instructions (من `StoreSettings`) من غير شبكة، و`verify_webhook` غير مدعوم، و`query` بيرجّع حالة الدفعة الحالية. **Edge cases:** `instapay_handle` فاضي ← الـ adapter مش جاهز.

#### `apps/payments/adapters/cod.py`
**Responsibility:** `CodAdapter`: مفيش intention (`create_intention` بيرفع خطأ برمجي)، الدفعة `pending` لحد التسليم. موجود عشان الـ registry يرجّع adapter لكل طريقة بشكل موحد. **Used by:** `registry`.

#### `apps/payments/adapters/fake.py`
**Responsibility:** `FakePaymentAdapter` (dev/test): `create_intention` بيرجّع رابط محلي `/fake-pay/{id}`، و`simulate(payment, success=True)` helper بيبني `ParsedEvent` ويمرره على نفس مسار الـ webhook. بيرفض الشغل في prod.

#### `apps/payments/adapters/registry.py`
- `apps/payments/adapters/registry.py` — `get_adapter(method)`: `card/wallet/apple_pay/installment` ← Paymob (أو Fake)، `instapay_manual` ← ManualTransfer، `cod` ← Cod؛ و`is_ready(method)` (متغيرات الـ adapter مكتملة) اللي `API-01` بيستخدمه؛ `set_adapter(method, adapter)` للاختبارات.

#### `apps/payments/webhooks.py`
**Responsibility:** `PaymobWebhookView` (`API-49`). **How it works:** `adapter.verify_webhook` ← `WebhookEvent` (`ON CONFLICT DO NOTHING`، `event_id` بحالة المعاملة) ← `200` ← `process_paymob_event.delay`. التوقيع غلط ← `403` من غير صف. **Related / Tested by:** `test_payment_webhook.py`.

#### `apps/payments/tasks.py`
**In plain words:** مهام الدفع.
**Responsibility:** `process_paymob_event(event_id)` و`reconcile_pending()` و`expire_stale_payments()` و`purge_old_proofs()`. **How it works:** `process_paymob_event`: مواصفتها في `API-49` (مطابقة المبلغ، `handle_paid`/`handle_failed`). `reconcile_pending`: لكل دفعة أونلاين `pending` عدّى عليها 10 دقايق، بيسأل Paymob (`query`) ويطبّق نفس المعالجة. `expire_stale_payments`: `pending` وعدّى `expires_at` ← `expire` (والطلب بيتلغي من `orders.tasks.expire_unpaid_orders`). `purge_old_proofs`: إيصالات أقدم من 12 شهر: يمسح الصورة من R2 ويفضّي `image`. **Related / Tested by:** `test_payment_webhook.py`.

#### `apps/payments/admin.py`
**In plain words:** شاشة P-26 (مراجعة الدفعات والإيصالات).
**Responsibility:** `PaymentAdmin` (للقراءة) و`TransferProofAdmin` (Operator وOwner: `E`). **How it works:** قائمة الإيصالات `submitted` بصورة مصغّرة عبر `signed_url` لمدة 10 دقايق (الصورة ما بتتخزنش عامة)، وactions "قبول" و"رفض بسبب" ← `review_transfer_proof` (بيكتب `AuditLog`). الدفعات: عرض المحاولات والـ webhooks المرتبطة، وaction "تعليم مُستردة" (يدوي).

#### `apps/payments/urls.py`
- `apps/payments/urls.py` — `paymob` (POST) تحت `/webhooks/`.

**الاختبارات:**
- `tests/payments/test_paymob_adapter.py` — بناء الـ intention (المجموع، الحقول)، HMAC من fixtures رسمية (20 حقل بالترتيب)، توقيع غلط، أخطاء الشبكة بـ `respx`.
- `tests/payments/test_payment_webhook.py` — نجاح، فشل، تكرار (مفيش ازدواج)، متأخر، مبلغ مختلف (مفيش تغيير)، والـ reconcile بيصلح webhook ضايع.
- `tests/payments/test_transfer_proof.py` — رفع إيصال (النوع بالمحتوى، الحجم، EXIF)، قبول ورفض، `signed_url`، و`ORDER_NOT_PAYABLE`.


### 5.10 `apps/inventory/` (L3)

#### `apps/inventory/models.py`
**Responsibility:** T-32 و T-33. **Contains:** `InventoryItem` (property `available = on_hand − reserved`)، `StockMovement` (`save()` بترفض التعديل، و`delete()` بترفض). **How it works:** القيود (`I-02` والاتساق بين `reason` والـ deltas) في `Meta`. **Related / Tested by:** `tests/inventory/test_reservation.py`.

#### `apps/inventory/services.py`
**In plain words:** المكان الوحيد اللي بيغيّر المخزون.
**Responsibility:** `create_item(variant, on_hand, actor)` و`reserve(lines, reference)` و`release(reference)` و`deduct(reference)` و`adjust(variant, delta, note, actor, reference_type)` و`is_available(variant_id, qty)`. **Must not:** يعدّل `InventoryItem` من برا الدوال دي.
**How it works:** كل دالة جوه `atomic`. `reserve(lines)`: بتقفل `InventoryItem` للـ variants **مرتبة بـ `variant_id`** (`select_for_update`)، ولو أي سطر `available < qty` ← `OutOfStock(details)` (من غير تغيير)، غير كده `reserved += qty` وصف `StockMovement(reserve)` لكل سطر. `release(reference)`: بتجيب حركات `reserve` للمرجع اللي ما اتعملهاش release/ship وتعكسها (idempotent: بتتأكد إن مفيش حركة `release` مقابلة). `deduct(reference)`: `on_hand -= qty` و`reserved -= qty` و`StockMovement(ship)`. `adjust`: `on_hand += delta` (`>= reserved` وإلا خطأ) وسبب مطلوب لو يدوي. بعد كل تغيير بتحسب `in_stock` للمنتج وبتنادي `catalog.services.set_stock_flag` لو اتغير، وبتنشر `inventory.low_stock` لو `available` نزل تحت العتبة، و`inventory.restocked` لو طلع من الصفر. **Depends on / Used by:** `orders` (checkout/handlers)، admin، `catalog` (inline). **Edge cases:** قفل مرتّب = مفيش deadlock بين طلبين متعاكسين. **Related / Tested by:** `test_reservation.py`، `test_concurrency.py`.

#### `apps/inventory/selectors.py`
- `apps/inventory/selectors.py` — `available_map(variant_ids) -> dict` (استعلام واحد، للسلة والكتالوج) و`low_stock_items()` (فهرس التعبير `(on_hand - reserved)`) و`get_item(variant_id)` و`movements_for(reference_type, reference_id)`.

#### `apps/inventory/admin.py`
**In plain words:** شاشة P-29 (المخزون والمنخفض).
**Responsibility:** `InventoryItemAdmin` (Operator وOwner: `E`، Content: `V`) و`StockMovementAdmin` (قراءة فقط). **How it works:** `on_hand` و`reserved` للقراءة، والتعديل بـ action "تعديل مخزون" بيطلب `delta` وسبب وبينادي `inventory.services.adjust`. فلتر "منخفض" يستخدم `low_stock_items`.

#### `apps/inventory/handlers.py`
**Responsibility:** مستهلك `order.cancelled` (`release`) و`order.shipped` (`deduct`) و`order.returned` (تنبيه Operator بقرار إعادة المخزون، من غير تعديل تلقائي، `6.4`). **How it works:** الـ payload فيه `order_number` (المرجع) فقط، و`release`/`deduct` idempotent بالمرجع. **Related / Tested by:** `test_reservation.py`.

#### `apps/inventory/apps.py`
- `apps/inventory/apps.py` — `ready()` بتسجّل `handlers`.

**الاختبارات:**
- `tests/inventory/test_reservation.py` — reserve/release/deduct/adjust بالأرقام، `CHECK` على `reserved <= on_hand`، idempotency الـ release، وإن `StockMovement` ما بيتعدلش.
- `tests/inventory/test_concurrency.py` — آخر قطعة لمشتريين متزامنين (threads بـ `transaction=True`): واحد بينجح والتاني `OutOfStock`، ومفيش deadlock بترتيبين متعاكسين.

### 5.11 `apps/promotions/` (L3)

#### `apps/promotions/models.py`
**Responsibility:** T-34..T-37. **Contains:** `Coupon` (`code` بيتخزن حروف كبيرة في `save()`)، `CouponRedemption`، `Promotion`، `BundleRule`. `CouponRedemption.order` FK نصي (`R2`). **Related / Tested by:** `tests/promotions/test_coupons.py`.

#### `apps/promotions/services.py`
**In plain words:** قواعد الخصومات.
**Responsibility:** `validate_coupon(code, subtotal, customer=None, phone=None)` و`compute_discount(coupon, subtotal)` و`redeem(coupon, order_id, phone, discount)` و`release(order_id)` و`create_reward_coupon(customer, kind, value, valid_days, source)` و`free_shipping_threshold(zone_threshold, general_threshold)` و`bundle_discount(items, rules)`. **Must not:** يستورد `cart`/`orders`.
**How it works:** `validate_coupon`: `UNKNOWN` (مش موجود أو غير نشط أو لعميل تاني)، `EXPIRED`، `MIN_ORDER`، `USAGE_LIMIT` (الكلي، ولو `phone` معروف حد الرقم من `CouponRedemption` غير المحررة). `compute_discount`: `percent` = `subtotal × value / 100` مقرّب لأقرب قرش لتحت وبسقف `max_discount`، و`fixed` = `min(value, subtotal)`. `redeem` (من الـ checkout بعد `select_for_update` على الكوبون): `CouponRedemption` و`used_count += 1`. `release`: `released_at = now` و`used_count -= 1` (idempotent). `free_shipping_threshold`: الأقل بين الحد العام وحد المنطقة وأي `Promotion` نشطة (قسم 7.2 T-36). `bundle_discount`: لكل `BundleRule` نشطة، بيجمّع البنود المطابقة للنطاق ويرتّبها بالسعر تنازليًا ويقسمها مجموعات بحجم N، وكل مجموعة كاملة بتاخد `discount_percent` على أرخص قطعة فيها. **Edge cases:** الحساب بالأعداد الصحيحة بس (`//`). **Related / Tested by:** `test_coupons.py`.

#### `apps/promotions/selectors.py`
- `apps/promotions/selectors.py` — `get_coupon(code)` (بالفهرس `UPPER(code)`)، `active_promotions()`، `active_bundle_rules()` (بيحترم `modules.bundles`)، و`redeemed_count(coupon, phone)` (فهرس `(coupon_id, phone) WHERE released_at IS NULL`).

#### `apps/promotions/admin.py`
**Responsibility:** `CouponAdmin` (Owner: `E`، Operator/Content: `V` أو بدون) و`PromotionAdmin` و`BundleRuleAdmin` (شاشة P-31). **How it works:** `used_count` للقراءة، وعرض الاستخدامات inline، وaction "تعطيل". الكوبونات `source != manual` للقراءة فقط (بتتولد من `loyalty`).

**الاختبارات:**
- `tests/promotions/test_coupons.py` — كل أسباب `COUPON_INVALID`، حساب الخصم والسقف بالأرقام الصحيحة، حد الاستخدام لكل رقم، `release` بعد الإلغاء، `bundle_discount` (اشتري 3 والتالتة 50%)، وأقل حد شحن مجاني.

### 5.12 `apps/gifting/` (L3)

#### `apps/gifting/models.py`
**Responsibility:** T-38..T-41. **Contains:** `GiftBox` (`UNIQUE WHERE is_lite`)، `GiftCard`، `OrderGift` (FK نصي لـ `orders.Order`)، `QuizRule`. **Related / Tested by:** `tests/gifting/test_gifting.py`.

#### `apps/gifting/services.py`
**In plain words:** التحقق من الهدية وتسعيرها وربطها بالطلب.
**Responsibility:** `validate_selection(selection, cart_items, modules)` و`fee(selection)` و`quote(items, box_id, card_id)` و`attach_gift(order_id, selection, fees)`. **Must not:** يستورد `orders`/`cart`.
**How it works:** `validate_selection` (مواصفة `API-21`): الـ modules، العلبة/الكارت نشطين وفي مخزون، `gift_eligible` لكل البنود، التاريخ بين النهارده (بتوقيت القاهرة) و+60 يوم، الرسالة ≤200 (مع إزالة أحرف التحكم). `fee`: `box.fee + card.fee`. `attach_gift` (من الـ checkout، داخل `atomic`): `select_for_update` على العلبة لو `stock` مش `null` فتنقص، وتنشئ `OrderGift` بـ snapshots الأسعار. **States and errors:** `GiftUnavailable`/`ModuleDisabled`. **Related / Tested by:** `test_gifting.py`.

#### `apps/gifting/selectors.py`
- `apps/gifting/selectors.py` — `gift_options(lang)` و`get_lite_box()` و`get_box(id)` و`get_card(id)` و`active_quiz_rules()` (فهرس `(is_active, priority DESC)`).

#### `apps/gifting/quiz.py`
**In plain words:** قواعد Gift Finder (دالة خالصة).
**Responsibility:** `suggest(rules, candidates, recipient, occasion, budget_max) -> list[int]`. **Must not:** DB.
**How it works:** مواصفة `API-48`: تصفية القواعد، ترتيب بالـ `priority` ثم `units_sold_30d`، أول 3 مختلفة، التكملة بالأكتر مبيعًا، ثم أقرب 3 فوق الميزانية لو مفيش. الـ `candidates` بتتحمّل من `catalog.selectors` في الـ view. **Related / Tested by:** `test_gifting.py`.

#### `apps/gifting/serializers.py`
- `apps/gifting/serializers.py` — `GiftSelectionSerializer` (إدخال: بدون `fee_piasters`، وإخراج: بيها)، `GiftOptionsSerializer`، `GiftQuoteSerializer`، `GiftFinderSerializer`.

#### `apps/gifting/views.py`
**Responsibility:** `GiftOptionsView` (`API-46`)، `GiftQuoteView` (`API-47`)، `GiftFinderView` (`API-48`). **How it works:** رقيقة، كل واحدة بتفحص الـ module الأول (`MODULE_DISABLED`). **Related / Tested by:** `test_gifting.py`.

#### `apps/gifting/urls.py`
- `apps/gifting/urls.py` — `gift/options`، `gift/quote`، `gift/finder`.

#### `apps/gifting/admin.py`
**Responsibility:** `GiftBoxAdmin` و`GiftCardAdmin` و`QuizRuleAdmin` (شاشة P-32، Owner: `E`). **How it works:** صف `is_lite` ما بيتمسحش، و`stock` فاضي = غير محدود، وعرض عدد الطلبات المرتبطة.

**الاختبارات:**
- `tests/gifting/test_gifting.py` — `API-21` (modules، `gift_eligible`، التاريخ)، `API-46..48`، `attach_gift` بخصم المخزون، `quiz.suggest` (الأولوية، التكملة، أقرب ميزانية).

### 5.13 `apps/cart/` (L4)

#### `apps/cart/models.py`
**Responsibility:** T-42 و T-43. **Contains:** `Cart` (property `gift` بتبني `GiftSelection` من الأعمدة)، `CartItem`. **How it works:** القيود (`I-19` السلة النشطة الواحدة) في `Meta`. **Related / Tested by:** `tests/cart/test_cart_api.py`.

#### `apps/cart/services.py`
**In plain words:** كتابة السلة.
**Responsibility:** `resolve_cart(request, create=False)` و`create_cart(customer)` و`add_item(cart, variant_id, qty)` و`set_quantity(cart, item_id, qty)` و`remove_item` و`apply_coupon(cart, code, customer)` و`remove_coupon` و`set_gift(cart, selection)` و`merge_on_login(customer, cart_token)` و`mark_converted(cart)`. **Must not:** يستورد `orders`.
**How it works:** `resolve_cart`: القاعدة في 8.0 (`X-Cart-Token` ثم سلة العميل). `add_item`/`set_quantity`: `atomic`، فحوصات `API-15` و`API-16` (الحد الأقصى، المتاح من `inventory.selectors.available_map`)، ويضبط `unit_price_at_add` للسعر الحالي. `apply_coupon`: `promotions.services.validate_coupon`. `set_gift`: `gifting.services.validate_selection`. `merge_on_login`: لو للعميل سلة نشطة وفيه سلة الـ token ← بتدمج البنود (يجمع الكميات بحد أقصى وبمراعاة المتاح) وتحوّل الـ token cart لـ `expired`؛ لو مفيش سلة للعميل ← بتربط سلة الـ token بالعميل (`I-19`). **Edge cases:** الدمج idempotent. **Related / Tested by:** `test_cart_api.py`.

#### `apps/cart/selectors.py`
- `apps/cart/selectors.py` — `get_cart_view_data(cart, governorate_id, payment_method)` (يحمّل البنود + Variants + الألوان/المقاسات + المتاح في استعلامات ثابتة)، `get_active_cart_by_token(token)`، `get_customer_cart(customer)`.

#### `apps/cart/pricing.py`
**In plain words:** حساب الأسعار والإجماليات (دالة خالصة، مصدر الحقيقة الوحيد `I-24`).
**Responsibility:** `compute(lines, coupon, bundle_rules, gift_fee, shipping, payment_adjustment) -> PriceBreakdown`. **Must not:** DB أو شبكة أو الوقت.
**Contains:** dataclasses `Line` (`variant_id, unit_price_piasters, quantity, category_id, collection_ids`)، `ShippingInput` (`price, zone_threshold, general_threshold, campaign_threshold`)، `PriceBreakdown` (`subtotal, bundle_discount, coupon_discount, discount, shipping, gift_fee, payment_adjustment, total, free_shipping_remaining`).
**How it works:** (1) `subtotal = Σ unit × qty`. (2) خصم الـ bundles (من `promotions.bundle_discount`). (3) خصم الكوبون على (المجموع الفرعي − bundles) بـ `compute_discount`. (4) `discount = bundles + coupon` (≤ subtotal). (5) الشحن: الحد المجاني = أقل حد معرّف، ولو (المجموع الفرعي − discount) ≥ الحد ← `0`. (6) `total = subtotal − discount + shipping + gift_fee + payment_adjustment` وأقل حد صفر (`I-04`). كله أعداد صحيحة. **Edge cases:** سلة فاضية ← كله صفر. **Related / Tested by:** `tests/cart/test_pricing.py` (جدول حالات بالأرقام).

#### `apps/cart/serializers.py`
- `apps/cart/serializers.py` — `CartViewSerializer` (شكل `CartView`)، `AddItemSerializer` (`variant_id`, `quantity 1..max`)، `UpdateItemSerializer`، `CouponSerializer`، `ShippingEstimateQuerySerializer`، `CartQuerySerializer` (`governorate_id`, `payment_method`).

#### `apps/cart/views.py`
**Responsibility:** `CartCreateView` (`API-13`)، `CartDetailView` (`API-14`)، `CartItemCreateView` (`API-15`)، `CartItemDetailView` (`API-16`/`API-17`)، `CartCouponView` (`API-18`/`API-19`)، `ShippingEstimateView` (`API-20`)، `CartGiftView` (`API-21`). **How it works:** كلها بتحط header `X-Cart-Token` في الرد (`BD-15`)، و`CartDetailView` قراءة فقط. `ShippingEstimateView` بتنادي `shipping.services.estimate` وبتحسب `is_free` بـ `promotions.free_shipping_threshold`. **Related / Tested by:** `test_cart_api.py`.

#### `apps/cart/urls.py`
- `apps/cart/urls.py` — `cart`، `cart/items`، `cart/items/<int:id>`، `cart/coupon`، `cart/shipping-estimate`، `cart/gift`.

#### `apps/cart/handlers.py`
**Responsibility:** مستهلك `customer.logged_in` ← `services.merge_on_login(customer_id, cart_token)`. **How it works:** idempotent. **Related / Tested by:** `test_cart_api.py`.

#### `apps/cart/tasks.py`
**Responsibility:** `expire_carts()` (`active` بدون نشاط 30 يوم ← `expired`، وحذف `expired`/`converted` الأقدم من 30 يوم) و`recover_abandoned()` (لو `modules.cart_recovery`: سلات عملاء مسجّلين فيها بنود، آخر نشاط بين ساعة و24 ساعة، `recovery_sent_at` فاضي، والعميل `marketing_opt_in`: بتبعت قالب `cart_recovery` مرة واحدة وتسجّل `recovery_sent_at`). **Edge cases:** الزوار مستبعدين (`OQ-13`). **Related / Tested by:** `test_cart_api.py`.

#### `apps/cart/apps.py`
- `apps/cart/apps.py` — `ready()` بتسجّل `handlers`.

**الاختبارات:**
- `tests/cart/test_pricing.py` — جدول أرقام: كوبون نسبة وثابت وسقف، bundles، شحن مجاني بأقل حد، خصم دفع مسبق (سالب)، وإن الإجمالي مش بينزل عن صفر.
- `tests/cart/test_cart_api.py` — `API-13..21`: `resolve_cart` بالترتيب، `X-Cart-Token` في الرد، الحد الأقصى والمتاح، التحذيرات (`PRICE_CHANGED` وغيره) في `GET /cart` بدون كتابة، الدمج عند الدخول، وانتهاء السلات.

### 5.14 `apps/orders/` (L5)

#### `apps/orders/models.py`
**Responsibility:** T-44..T-48. **Contains:** `Order`، `OrderItem`، `OrderStatusEvent` (`save()` بتمنع التعديل)، `ReturnRequest`، `ReturnRequestItem`، و enums. `Order.status` field عليه `editable=False`. **How it works:** القيود (`I-04` وغيره) في `Meta`. `Order.can_return(now, window_days)`. **Related / Tested by:** `tests/orders/test_state_machine.py`.

#### `apps/orders/state_machine.py`
**In plain words:** الانتقالات المسموحة (دالة خالصة).
**Responsibility:** `ALLOWED: dict[status, set[status]]` و`can_transition(from, to)` و`InvalidTransition`. **Must not:** DB.
**How it works:** نفس جدول 6.3: `awaiting_payment → {confirmed, cancelled}`، `awaiting_confirmation → {confirmed, cancelled}`، `confirmed → {preparing, cancelled}`، `preparing → {shipped, cancelled}`، `shipped → {delivered, returned}`، `delivered → {returned}`. `cancelled` و`returned` نهائيين. **Related / Tested by:** `test_state_machine.py` (كل زوج: مسموح أو مرفوض).

#### `apps/orders/numbering.py`
**Responsibility:** `next_order_number() -> str`. **How it works:** `SELECT nextval('orders_order_number_seq')` (M-13) والصيغة `{StoreSettings.order_prefix}-{n}`. بتتنادى جوه transaction الـ checkout (الـ sequence بتسيب فجوة لو الـ transaction رجعت، وده مقبول: الرقم فريد مش متصل). **Edge cases:** الـ prefix بيتقرا وقت الإنشاء. **Related / Tested by:** `test_checkout.py`.

#### `apps/orders/services/checkout.py`
**In plain words:** إنشاء الطلب (`API-22`).
**Responsibility:** `place_order(request_ctx, payload, cart, customer_session) -> CheckoutResult`. **Must not:** يتصل بخدمة خارجية.
**How it works:** الـ 16 خطوة بالترتيب في مواصفة `API-22` (قسم 8) جوه `transaction.atomic`: idempotency ← `CART_EMPTY` ← `PHONE_BLOCKED` ← الدفع والعنوان والشحن ← `cart.pricing.compute` بالأسعار الحالية ← قفل المخزون والكوبون والعلبة ← `get_or_create_by_phone` ← إنشاء `Order` و`OrderItem`s و`OrderStatusEvent` ← `inventory.reserve` ← `promotions.redeem` ← `gifting.attach_gift` ← `payments.create_payment` ← السلة `converted` ← `order_token` و`next_step` ← `idempotency.complete`. بعد الـ commit: `publish("order.placed", {...})` بـ payload فيه `order_number`، `customer_name`، `customer_phone`، `total_piasters`، `payment_method`.
**Depends on / Used by:** `cart/pricing`، `inventory`، `promotions`، `gifting`، `payments`، `customers`، `core.idempotency`. **States and errors:** كل أخطاء `API-22`. **Edge cases:** فشل في أي خطوة ← rollback كامل، ومفيش أثر. **Related / Tested by:** `test_checkout.py`، `test_checkout_idempotency.py`، `test_cod_flow.py`.

#### `apps/orders/services/transitions.py`
**In plain words:** المكان الوحيد اللي بيغيّر حالة الطلب (`I-05`).
**Responsibility:** `transition(order, to, actor, reason="", *, publish=True)` و`confirm(order, actor)` و`cancel(order, actor, reason)` و`mark_preparing` و`mark_shipped` و`mark_delivered` و`mark_returned` و`attach_orders_audit`. **Must not:** يغيّر `status` من برا.
**How it works:** `transition`: `atomic` + `select_for_update` على الطلب ← `state_machine.can_transition` وإلا `InvalidTransition` ← تحديث `status` والـ `*_at` المناسب ← صف `OrderStatusEvent` ← `AuditLog` (لو actor admin) ← نشر الحدث المقابل (`order.confirmed|cancelled|shipped|delivered|returned`) بعد الـ commit. `confirm` idempotent (`confirmed` بالفعل ← لا شيء). `cancel`: بيقبل أي حالة قبل `shipped`. **Depends on / Used by:** `handlers`، `tasks`، ADM-02، `ModelAdmin` actions. **Edge cases:** حالتين متزامنتين: القفل بيرتبهم. **Related / Tested by:** `test_state_machine.py`، `test_cod_flow.py`.

#### `apps/orders/services/returns.py`
**Responsibility:** `request_return(order, customer, data)` (مواصفة `API-38`) و`decide(return_request, approve, note, actor)` و`mark_received` و`complete`. **How it works:** `request_return` بتفحص `delivered` والمدة وبتقفل البنود وبتحسب المتبقي (`I-21`)، وتنشر `return.requested`. `decide(approve=True)` ← `approved`، `False` ← `rejected` بسبب. `mark_received` ← `received`، و`complete` ← `completed` (ولو `refund` بيعلّم الأدمن بالاسترداد اليدوي من Paymob/InstaPay). **Edge cases:** `completed` بدون `received` مرفوض. **Related / Tested by:** `test_returns.py`.

#### `apps/orders/selectors.py`
**Responsibility:** `get_order_view(order|number)` و`get_track_view(number, phone=None)` و`list_customer_orders(customer)` و`cod_queue()` و`orders_for_admin(filters)` و`stale_cod(hours)` و`unpaid_expired()`. **How it works:** `get_order_view` بتحمّل البنود والـ timeline والدفعة والإيصال والشحنة النشطة في عدد ثابت من الـ queries، وبتحسب `next_step` و`can_request_return` و`payment.last_attempt`. `cod_queue` بالفهرس الجزئي `(created_at) WHERE status='awaiting_confirmation'`. `unpaid_expired` بالفهرس `(status, created_at) WHERE status='awaiting_payment'`. **Related / Tested by:** `test_tracking.py`.

#### `apps/orders/serializers.py`
- `apps/orders/serializers.py` — `CheckoutSerializer` (إدخال `API-22` بـ `utm` الاختياري)، `OrderViewSerializer`، `TrackViewSerializer`، `OrderSummarySerializer`، `ReturnInputSerializer`، `ReturnViewSerializer`، `PaymentStartSerializer`، `TransferProofSerializer` (multipart).

#### `apps/orders/views.py`
**Responsibility:** `CheckoutView` (`API-22`)، `OrderDetailView` (`API-23`)، `PaymentStartView` (`API-24`)، `TransferProofView` (`API-25`)، `TrackView` (`API-26`)، `MyOrdersView` (`API-32`)، `MyOrderDetailView` (`API-33`)، `ReturnCreateView` (`API-38`). **How it works:** `CheckoutView` تقرأ `Idempotency-Key` وتنادي `place_order`. Views الـ signed بتتحقق بـ `core.tokens.verify`. Views الـ `me/*` بـ `SessionTokenAuthentication` الإلزامية. **Related / Tested by:** `test_checkout.py`، `test_tracking.py`، `test_returns.py`.

#### `apps/orders/urls.py`
- `apps/orders/urls.py` — `checkout`، `orders/track` (**قبل** `orders/<number>`)، `orders/<str:number>`، `orders/<number>/payment/start`، `orders/<number>/transfer-proof`، `me/orders`، `me/orders/<number>`، `me/orders/<number>/return`.

#### `apps/orders/handlers.py`
**In plain words:** رد فعل الطلبات على أحداث الدفع والشحن وواتساب.
**Responsibility:** handlers لـ `payment.paid` و`payment.failed` و`shipment.status_changed` و`whatsapp.button_pressed` و`order.delivered` (لتعليم COD). **Must not:** يغيّر حالة من غير `transition()`.
**How it works:** `payment.paid` ← `confirm(order)` (idempotent). `payment.failed` ← لا تغيير (الطلب يفضل `awaiting_payment`). `shipment.status_changed`: `picked_up` ← `mark_shipped`، `delivered` ← `mark_delivered`، `returned` ← `mark_returned`، `delivery_failed` ← بيعلّم `needs_attention`. `whatsapp.button_pressed`: **بيتحقق إن `from_phone` = `customer_phone` للطلب** وإلا يتجاهل؛ `CONFIRM` ← `confirm`، `CANCEL` ← `cancel(reason="customer_whatsapp")`، `EDIT_ADDRESS` ← `needs_attention=True` و`attention_reason="address_edit"` (يظهر في COD queue). `order.delivered` ← `payments.services.mark_cod_paid`. **Edge cases:** ضغطة على طلب مش `awaiting_confirmation` بتتجاهل. **Related / Tested by:** `test_cod_flow.py`.

#### `apps/orders/tasks.py`
**In plain words:** مهام الطلبات.
**Responsibility:** `expire_unpaid_orders()` و`flag_stale_cod()` و`create_shipment_for_order(order_id)`. **How it works:** `expire_unpaid_orders`: طلبات `awaiting_payment` وعدّى `expires_at` الدفعة ← `cancel(reason="payment_timeout")` (والمخزون بيتحرر عن طريق الحدث). `flag_stale_cod`: `awaiting_confirmation` أقدم من `cod_alert_hours` ← `needs_attention=True` و`stale_cod`. `create_shipment_for_order`: بيبني `ShipmentRequest` من الطلب (الاسم والموبايل والعنوان ومعرّفات الكورير من `CourierAreaMap`، و`cod_amount` = الإجمالي لو COD وغير مدفوع وإلا 0) وينادي `shipping.services.create_shipment`. **Related / Tested by:** `test_cod_flow.py`.

#### `apps/orders/admin.py`
**In plain words:** شاشات P-23 (الطلبات) وP-27 (المرتجعات).
**Responsibility:** `OrderAdmin` (Operator وOwner: `E`) و`ReturnRequestAdmin`. **Must not:** تعديل مباشر لـ `status` أو الأسعار (**read-only**).
**How it works:** `OrderAdmin`: inlines للبنود والـ timeline، وactions: "تأكيد" و"تجهيز" و"إلغاء بسبب" و"إنشاء شحنة" (بتنادي `transition` و`create_shipment_for_order`)، وتعديل العنوان قبل الشحن (بيكتب `AuditLog` وبيحدّث الـ snapshot). `ReturnRequestAdmin`: actions "قبول" و"رفض" و"تم الاستلام" و"إكمال". كل شيء بيمر على الـ services. **Related / Tested by:** اختبار صلاحيات الأدمن.

#### `apps/orders/admin_views.py`
**In plain words:** COD confirmation queue (ADM-02، شاشة P-24).
**Responsibility:** view على `/admin/orders/cod-queue/` (Operator وOwner). **How it works:** الطلبات `awaiting_confirmation` بالأقدم (`cod_queue()`)، فلتر بالمحافظة والقيمة والوقت، وعلامة "متأخر" و"طلب تعديل عنوان"، وdrawer بالتفاصيل وأزرار: واتساب/اتصال، تأكيد، تعديل عنوان، إلغاء بسبب، إضافة للمحظورين (`customers.services.block`). **Related / Tested by:** اختبار صلاحيات الأدمن.

#### `apps/orders/apps.py`
- `apps/orders/apps.py` — `ready()` بتسجّل `handlers`.

**الاختبارات:**
- `tests/orders/test_state_machine.py` — كل زوج حالات (مسموح/مرفوض)، `transition` بيكتب `OrderStatusEvent` والحدث، `confirm` idempotent.
- `tests/orders/test_checkout.py` — `API-22` بكل فروعه: المسار السعيد COD/أونلاين/InstaPay، الأخطاء السبعة، حساب الأسعار من السيرفر، الـ snapshots، رقم الطلب.
- `tests/orders/test_checkout_idempotency.py` — نفس الـ key ونفس الـ body ← نفس الرد، body مختلف ← 409، وطلبين متزامنين ينتجوا طلب واحد.
- `tests/orders/test_tracking.py` — `API-23` و`API-26`: الـ signed token (صح/غلط/منتهي)، الموبايل المطابق، رد `404` متطابق للرقم الغلط، و`phone_masked`، و`next_step`.
- `tests/orders/test_returns.py` — `API-38`: النافذة، الكميات المتبقية، التزامن، والـ decide/receive/complete.
- `tests/orders/test_cod_flow.py` — رحلة COD كاملة: checkout ← `order.placed` ← رسالة Fake ← ضغطة `CONFIRM` (بنفس الرقم وبرقم مختلف) ← شحنة ← تسليم ← الدفعة `paid`.


### 5.15 `apps/reviews/` (L6)

#### `apps/reviews/models.py`
**Responsibility:** T-49 و T-50. **Contains:** `Review`، `ReviewPhoto`. **How it works:** `UNIQUE (order_item_id)` (`I-12`)، والـ partial indexes في قسم 7.2. **Related / Tested by:** `tests/reviews/test_reviews_api.py`.

#### `apps/reviews/services.py`
**In plain words:** إرسال التقييم والمراجعة.
**Responsibility:** `submit_review(order, order_item_id, rating, text, photos)` و`approve(review, actor, featured=False)` و`reject(review, reason, actor)`. **Must not:** نشر صورة قبل الموافقة.
**How it works:** `submit_review` (مواصفة `API-45`): `atomic`، `delivered`، `ALREADY_REVIEWED`، الصور عبر `core.images` (+ `core.storage` باسم UUID)، `Review(pending)`، حدث `review.submitted`. `approve`: `atomic`: `status=approved` وحساب `rating_average/count` للمنتج (`avg` و`count` من التقييمات الموافق عليها) وكتابتهم عن طريق `catalog.services.set_rating_summary` **في نفس الـ transaction** (`I-22`)، و`catalog.changed` لـ `product:{slug}`. `reject`: `status=rejected` وبيمسح ملفات الصور من R2، وبيعيد حساب الملخص لو كان موافق عليه قبل كده. **Edge cases:** رفض تقييم موافق عليه سابقًا يعيد الحساب. **Related / Tested by:** `test_reviews_api.py`.

#### `apps/reviews/selectors.py`
- `apps/reviews/selectors.py` — `product_reviews(product, has_photos, page)` (فهرس `(product_id, created_at DESC) WHERE status='approved'`، مع `prefetch(photos)`)، `summary(product)` (distribution بـ aggregate)، `photo_gallery(product, limit=12)`، `featured_for_home(limit=6)`، `reviewable_items(order)`، `pending_queue()`.

#### `apps/reviews/serializers.py`
- `apps/reviews/serializers.py` — `ReviewViewSerializer`، `ReviewListSerializer` (items + summary + photo_gallery)، `PrepareSerializer`، `SubmitReviewSerializer` (multipart: `rating` 1..5، `text` ≤1000، `photos` ≤4).

#### `apps/reviews/views.py`
**Responsibility:** `ProductReviewsView` (`API-10`)، `ReviewPrepareView` (`API-44`)، `ReviewSubmitView` (`API-45`). **How it works:** كلها بتفحص `modules.reviews`. الاتنين الأخيرين signed `review`. **Related / Tested by:** `test_reviews_api.py`.

#### `apps/reviews/urls.py`
- `apps/reviews/urls.py` — `products/<slug>/reviews`، `reviews/prepare`، `reviews`.

#### `apps/reviews/tasks.py`
**Responsibility:** `send_review_requests()`: لو `modules.reviews`، طلبات `delivered` من يومين فأكتر ومن أقل من 14 يوم، من غير `review_request` متبعت (`NotificationLog` بـ `dedupe_key`)، والعميل `marketing_opt_in`: بتصدر signed token `review` وبتبعت قالب `review_request` (Marketing). **How it works:** idempotent بالـ `dedupe_key = "review_request:{number}"`. **Related / Tested by:** `test_reviews_api.py`.

#### `apps/reviews/admin.py`
**In plain words:** شاشة P-33 (مراجعة التقييمات).
**Responsibility:** `ReviewAdmin` (Content وOwner: `E`) مع inline الصور. **How it works:** القائمة الافتراضية `pending`، وactions: "موافقة" و"موافقة مع تمييز (featured)" و"رفض بسبب" ← `services`. الصور بتتعرض في الأدمن حتى قبل النشر.

**الاختبارات:**
- `tests/reviews/test_reviews_api.py` — `API-10`/`44`/`45`: الملخص والـ distribution، رفع الصور (النوع بالمحتوى والحجم)، `ALREADY_REVIEWED` تحت تزامن، الموافقة بتحدّث ملخص المنتج في نفس الـ transaction، والرفض بيمسح الصور، وإن الصور مش بتظهر قبل الموافقة.

### 5.16 `apps/wishlist/` (L6)

#### `apps/wishlist/models.py`
**Responsibility:** T-51 و T-52. **Contains:** `WishlistItem` (قيد `customer XOR cart_token`)، `StockAlert`. **Related / Tested by:** `tests/wishlist/test_wishlist_api.py`.

#### `apps/wishlist/services.py`
**In plain words:** المفضلة وتنبيهات الرجوع.
**Responsibility:** `owner_from_request(request)` و`add(owner, product, variant)` و`remove(owner, product_id)` و`merge_guest(customer, cart_token)` و`subscribe_alert(variant, phone, customer, consent)` و`dispatch_alerts(variant_id)`. **How it works:** `owner` = `("customer", id)` أو `("token", uuid)`. `add`: `INSERT ... ON CONFLICT DO NOTHING`، حد 200. `merge_guest`: بينقل صفوف الـ token للعميل ويحذف المكرر بالمنتج. `subscribe_alert`: مواصفة `API-43` (لازم الـ variant خلصان و`consent`)، idempotent. `dispatch_alerts`: لكل `StockAlert` نشط للـ variant بيبعت قالب `stock_alert` (`dedupe_key = "stock_alert:{alert.id}"`) ويحوّله `sent`، بحد 200 رسالة لكل تشغيل. **Related / Tested by:** `test_wishlist_api.py`.

#### `apps/wishlist/selectors.py`
- `apps/wishlist/selectors.py` — `items_for(owner)` (بـ `select_related(product)` ثم تحميل `ProductCard`s بنفس selector الكتالوج)، `active_alerts(variant_id)`.

#### `apps/wishlist/serializers.py`
- `apps/wishlist/serializers.py` — `WishlistItemSerializer`، `WishlistAddSerializer` (`product_id`, `variant_id|null`)، `StockAlertSerializer` (`variant_id`, `phone|null`, `consent` لازم `true`).

#### `apps/wishlist/views.py`
**Responsibility:** `WishlistListCreateView` (`API-40`/`API-41`)، `WishlistDetailView` (`API-42`)، `StockAlertView` (`API-43`). **How it works:** الهوية بـ `owner_from_request` (session ثم `X-Cart-Token`)؛ كلها بتفحص `modules.wishlist`. `StockAlertView` بـ throttle `stock_alert`. **Related / Tested by:** `test_wishlist_api.py`.

#### `apps/wishlist/urls.py`
- `apps/wishlist/urls.py` — `wishlist`، `wishlist/<int:product_id>`، `stock-alerts`.

#### `apps/wishlist/handlers.py`
**Responsibility:** مستهلك `inventory.restocked` ← `dispatch_alerts(variant_id)`، و`customer.logged_in` ← `merge_guest`. **How it works:** idempotent. **Related / Tested by:** `test_wishlist_api.py`.

#### `apps/wishlist/tasks.py`
**Responsibility:** `purge_guest_items()`: يمسح صفوف `WishlistItem` بـ `cart_token` الأقدم من 90 يوم، و`StockAlert` الـ `sent`/`cancelled` الأقدم من 90 يوم. **How it works:** يومي، idempotent. **Related / Tested by:** `test_wishlist_api.py`.

#### `apps/wishlist/apps.py`
- `apps/wishlist/apps.py` — `ready()` بتسجّل `handlers`.

**الاختبارات:**
- `tests/wishlist/test_wishlist_api.py` — `API-40..43`: الهوية (session/token)، idempotency، الدمج عند الدخول، تنبيه الرجوع (شرط الخلصان، `consent`، رقم الزائر، الإرسال مرة واحدة)، وتنظيف الـ guests.

### 5.17 `apps/loyalty/` (L6)

#### `apps/loyalty/models.py`
**Responsibility:** T-53 و T-54. **Contains:** `RewardCoupon`، `Referral`. **How it works:** `UNIQUE (source, source_order_id)` بيمنع الإصدار المزدوج. **Related / Tested by:** `tests/loyalty/test_rewards.py`.

#### `apps/loyalty/services.py`
**In plain words:** أكواد المكافأة والإحالة.
**Responsibility:** `issue_order_reward(order)` و`issue_referral_reward(order)` و`ensure_referral(customer)`. **Must not:** يمنح قبل `delivered`.
**How it works:** `issue_order_reward`: كوبون `percent` (`LOYALTY_REWARD_DISCOUNT_PERCENT`) صالح `LOYALTY_REWARD_VALID_DAYS`، لعميل الطلب فقط (`customer_id`)، عن طريق `promotions.services.create_reward_coupon(source="reward")` ثم `RewardCoupon(source=order_reward, source_order)`، والـ unique بيحمي التكرار. `issue_referral_reward`: لو الطلب استخدم كوبون إحالة (`CouponRedemption.coupon` ∈ `Referral`) والمُحيل ≠ العميل والطلب هو **أول** طلب `delivered` للعميل، بتصدر مكافأة للمُحيل (`source=referral`). `ensure_referral`: بينشئ `Referral` وكوبون `percent` (`LOYALTY_REFERRAL_DISCOUNT_PERCENT`، `source=referral`، بدون `customer_id` عشان أصحابه يستخدموه، وحد استخدام لكل رقم 1) *(افتراض)*. **Edge cases:** `modules.loyalty` مقفول ← لا شيء. **Related / Tested by:** `test_rewards.py`.

#### `apps/loyalty/selectors.py`
- `apps/loyalty/selectors.py` — `rewards_for(customer)` (مع الكوبون وحالة الاستخدام من `CouponRedemption`)، `get_referral(customer)`.

#### `apps/loyalty/serializers.py`
- `apps/loyalty/serializers.py` — `RewardSerializer` (`code, kind, value, min_order_piasters, expires_at, used_at, source`) و`RewardsResponseSerializer` (`items` + `referral_code`، `BD-18`).

#### `apps/loyalty/views.py`
**Responsibility:** `RewardsView` (`API-39`): session إلزامية، `MODULE_DISABLED` لو مقفول، `ensure_referral` لو العميل عنده طلب `delivered`. **Related / Tested by:** `test_rewards.py`.

#### `apps/loyalty/urls.py`
- `apps/loyalty/urls.py` — `me/rewards`.

#### `apps/loyalty/handlers.py`
**Responsibility:** مستهلك `order.delivered` ← `issue_order_reward` ثم `issue_referral_reward`. **How it works:** الـ payload فيه `order_number`، `customer_id`. idempotent بالـ unique. **Related / Tested by:** `test_rewards.py`.

#### `apps/loyalty/admin.py`
**Responsibility:** `RewardCouponAdmin` و`ReferralAdmin` (Owner، للقراءة)، لمتابعة الأكواد. **How it works:** عرض الكوبون المرتبط والاستخدام.

#### `apps/loyalty/apps.py`
- `apps/loyalty/apps.py` — `ready()` بتسجّل `handlers`.

**الاختبارات:**
- `tests/loyalty/test_rewards.py` — مكافأة بعد `delivered` مرة واحدة (حتى لو الـ handler اتنفذ مرتين)، الإحالة (أول طلب فقط، مش للنفس)، `API-39`، والـ module المقفول.

### 5.18 `apps/analytics/` (L6)

#### `apps/analytics/models.py`
**Responsibility:** T-55. **Contains:** `EventOutbox` (`UNIQUE (provider, event_id)`). **Related / Tested by:** `tests/analytics/test_capi_outbox.py`.

#### `apps/analytics/services.py`
**In plain words:** التقارير وبناء الـ outbox وBest sellers.
**Responsibility:** `enqueue_purchase(order_ctx)` و`rto_report(range)` و`sales_report(range)` و`confirmation_rate(range)` و`dashboard_numbers()` و`compute_best_sellers()`. **How it works:** `enqueue_purchase` بتبني payload (قيمة الطلب بالجنيه، `content_ids` = SKUs، الرقم `SHA-256` بعد التطبيع، `event_time`، `event_id = "purchase:{number}"`) لكل provider عنده token، بـ `status=skipped` لو `accepts_marketing=false` (احترام الموافقة). التقارير: RTO لكل محافظة وكورير (`returned / (shipped)`)، المبيعات بالمنتج والمحافظة، نسبة تأكيد COD، AOV، المصدر (UTM). كلها استعلامات aggregate على T-44/T-45/T-27 بالفهارس `(ship_governorate_id, status)` و`(status, created_at)`. `compute_best_sellers`: مجموع كميات البنود في طلبات `confirmed` ومشتقاتها خلال 30 يوم ← `{product_id: units}` ← `catalog.services.set_best_sellers`. **Related / Tested by:** `test_reports.py`.

#### `apps/analytics/capi.py`
**In plain words:** إرسال الأحداث لـ Meta وTikTok.
**Responsibility:** `send_meta(payload)` و`send_tiktok(payload)`. **Must not:** يستدعي `orders`.
**How it works:** `httpx` بـ timeout 5/15: Meta Conversions API (`POST /{pixel_id}/events` بـ `access_token` من `META_CAPI_ACCESS_TOKEN`) وTikTok Events API (`TIKTOK_EVENTS_ACCESS_TOKEN`) ⚠️ الـ endpoints وأشكال الـ payload تتأكد من docs كل منصة وقت Phase 14. `event_id` بيتبعت عشان المنصة تشيل التكرار مع الـ Pixel. **Edge cases:** `4xx` ← فشل دائم؛ `5xx`/timeout ← retry. **Related / Tested by:** `test_capi_outbox.py` (`respx`).

#### `apps/analytics/handlers.py`
**Responsibility:** مستهلك `order.confirmed` ← `enqueue_purchase`. **How it works:** payload الحدث فيه بيانات الطلب والبنود (لأن `analytics` ما بتستوردش الـ producer بس تقدر تقرا `orders` لأنها L6؛ لكن الـ payload الغني بيخلي الـ handler idempotent وسريع). **Related / Tested by:** `test_capi_outbox.py`.

#### `apps/analytics/tasks.py`
**Responsibility:** `send_outbox()` و`refresh_best_sellers()` و`purge_outbox()`. **How it works:** `send_outbox`: `pending` و`failed` (محاولات ≤ 5) بالفهرس الجزئي، وبيعلّم `sent`/`failed` ويزوّد `attempts`. `refresh_best_sellers` كل ساعة. `purge_outbox`: يفرّغ `payload` الأقدم من 30 يوم. **Related / Tested by:** `test_capi_outbox.py`.

#### `apps/analytics/admin_views.py`
**In plain words:** Dashboard (ADM-01، شاشة P-22).
**Responsibility:** view على `/admin/dashboard/` (Owner وOperator: عرض). **How it works:** بطاقات: طلبات اليوم (بتوقيت القاهرة)، طلبات تحتاج تأكيد، مخزون منخفض، شحنات متأخرة، مبيعات الأسبوع؛ وتقارير RTO لكل محافظة وكورير، ونسبة تأكيد COD، وAOV، وتوزيع المصدر (UTM). الأرقام من `analytics.services.dashboard_numbers` وبتتخزن 60 ثانية. **Related / Tested by:** `test_reports.py`، اختبار صلاحيات الأدمن.

#### `apps/analytics/admin.py`
**Responsibility:** `EventOutboxAdmin` (Owner، للقراءة) مع action "إعادة إرسال" للفاشل.

#### `apps/analytics/apps.py`
- `apps/analytics/apps.py` — `ready()` بتسجّل `handlers`.

**الاختبارات:**
- `tests/analytics/test_capi_outbox.py` — `enqueue_purchase` (التجزئة، `skipped` بدون موافقة)، تكرار الحدث ما بيعملش صفين، الإرسال والـ retry، وتفريغ الـ payload.
- `tests/analytics/test_reports.py` — RTO والمبيعات ونسبة التأكيد وAOV بأرقام معروفة، و`compute_best_sellers`.

### 5.19 الاختبارات المشتركة

#### `tests/factories.py`
**In plain words:** مصانع البيانات للاختبارات.
**Responsibility:** `factory-boy` factories لكل الـ models المهمة. **Must not:** منطق عمل.
**Contains:** `GovernorateFactory`/`CityFactory`/`AreaFactory`، `ShippingZoneFactory` (مع ربط محافظة)، `CategoryFactory`، `ProductFactory` (بـ `scale` media وVariant)، `VariantFactory`، `InventoryItemFactory`، `CustomerFactory`، `AddressFactory`، `CouponFactory`، `GiftBoxFactory`، `CartFactory` و`CartItemFactory`، `OrderFactory` (بحالة وmethod كـ parameters، ويبني الإجماليات صح) و`OrderItemFactory`، `PaymentFactory`، `ShipmentFactory`، `ReviewFactory`. **How it works:** `ProductFactory.create(published=True)` بيطبّق شروط النشر (صورة `scale`). **Related / Tested by:** كل الاختبارات.

#### اختبارات العقد (`tests/contract/`)
- `tests/contract/test_api_catalog.py` — بيتأكد إن كل `API-01..53` له `operationId` (`api_NN_*`) وroute، وإن مفيش `operationId` من غير ID، وإن أسماء متغيرات `.env.example` = جدول الـ overview، وفحص الاستيراد بـ `ast`: **ولا app بيستورد app أعلى منه** (`R1`) مع استثناء `config/` وأوامر `manage.py`.
- `tests/contract/test_openapi.py` — `spectacular --validate --fail-on-warn` من غير تحذيرات، وإن مكوّن `Error` موجود على كل endpoint.
- `tests/contract/test_error_shape.py` — كل رد خطأ في كل endpoint بالشكل الموحد و`code` من الـ 26 المعرّفين.
- `tests/contract/test_enums.py` — قيم `order_status` و`payment_status` و`payment_method` و`shipment_status` و`return_status` و`return_type` و`return_reason_code` في الـ models = قسم 6.1b في الـ overview.


---

## 6. الـ Domain model

### 6.1 الكيانات ومين بيملكها (55 جدول)

كل جدول له **مالك واحد**: الـ app اللي بتكتب فيه. جداول الـ framework (`django_session`، `auth_*`، `django_admin_log`، `django_content_type`، `otp_totp_totpdevice`، وجداول `axes_*`) بتتولّد من الـ packages ومش بتتوصّف هنا. رقم `T-nn` بيتكرر في فصل 7.

| T | الجدول | المالك | بيمثّل إيه | يكتبه |
|---|---|---|---|---|
| T-01 | `core_idempotencykey` | `core` | نتيجة طلب `POST /checkout` اتنفّذ | `orders.services.checkout` |
| T-02 | `core_auditlog` | `core` | مين غيّر إيه (أسعار، حالات، إعدادات) | Admin + services |
| T-03 | `core_webhookevent` | `core` | إشعار واصل من Paymob/Bosta/WhatsApp (للـ dedupe) | الـ webhooks |
| T-04 | `storefront_config_storesettings` | `storefront_config` | إعدادات المتجر (صف واحد) | Owner |
| T-05 | `storefront_config_page` | `storefront_config` | صفحة محتوى (سياسات، من نحن) | Content |
| T-06 | `storefront_config_banner` | `storefront_config` | إعلان أو hero في الرئيسية | Content |
| T-07 | `storefront_config_homesection` | `storefront_config` | تفعيل وترتيب أقسام الرئيسية | Content |
| T-08 | `geo_governorate` | `geo` | محافظة | seed |
| T-09 | `geo_city` | `geo` | مدينة داخل محافظة | seed + sync |
| T-10 | `geo_area` | `geo` | منطقة/حي (الورقة في الشجرة) | seed + sync |
| T-11 | `geo_courierareamap` | `geo` | ربط منطقة بمعرّف عند الكورير | sync + Operator |
| T-12 | `notifications_messagetemplate` | `notifications` | قالب رسالة معتمد | Owner |
| T-13 | `notifications_notificationlog` | `notifications` | سجل كل رسالة اتبعتت | `notifications.services` |
| T-14 | `catalog_category` | `catalog` | تصنيف | Content |
| T-15 | `catalog_collection` | `catalog` | تشكيلة أو Drop | Content |
| T-16 | `catalog_collectionproduct` | `catalog` | ربط تشكيلة بمنتج مع ترتيب | Content |
| T-17 | `catalog_product` | `catalog` | منتج | Content |
| T-18 | `catalog_variant` | `catalog` | لون/مقاس/سعر | Content |
| T-19 | `catalog_productmedia` | `catalog` | صورة أو فيديو | Content |
| T-20 | `catalog_optionvalue` | `catalog` | قيمة لون أو مقاس أو خامة | Content |
| T-21 | `customers_customer` | `customers` | عميل (الهاتف هو الهوية) | checkout + OTP |
| T-22 | `customers_address` | `customers` | عنوان محفوظ | Customer |
| T-23 | `customers_otpchallenge` | `customers` | محاولة دخول بكود | `customers.services` |
| T-24 | `customers_blockedphone` | `customers` | رقم محظور | Operator |
| T-25 | `shipping_shippingzone` | `shipping` | مجموعة محافظات بسعر ومدة | Owner |
| T-26 | `shipping_shippingzonegovernorate` | `shipping` | ربط محافظة بمنطقة شحن | Owner |
| T-27 | `shipping_shipment` | `shipping` | شحنة لطلب | `shipping.services` |
| T-28 | `shipping_shipmentevent` | `shipping` | تغيّر حالة شحنة | webhook + polling |
| T-29 | `payments_payment` | `payments` | دفعة طلب | `payments.services` |
| T-30 | `payments_paymentattempt` | `payments` | محاولة دفع أونلاين | `payments.services` |
| T-31 | `payments_transferproof` | `payments` | إيصال InstaPay | Customer + Operator |
| T-32 | `inventory_inventoryitem` | `inventory` | مخزون Variant (on_hand وreserved) | `inventory.services` |
| T-33 | `inventory_stockmovement` | `inventory` | حركة مخزون (لا تتعدل) | `inventory.services` |
| T-34 | `promotions_coupon` | `promotions` | كوبون | Owner + loyalty |
| T-35 | `promotions_couponredemption` | `promotions` | استخدام كوبون في طلب | `promotions.services` |
| T-36 | `promotions_promotion` | `promotions` | عرض تلقائي (شحن مجاني) | Owner |
| T-37 | `promotions_bundlerule` | `promotions` | قاعدة bundle | Owner |
| T-38 | `gifting_giftbox` | `gifting` | علبة هدية | Owner |
| T-39 | `gifting_giftcard` | `gifting` | كارت إهداء | Owner |
| T-40 | `gifting_ordergift` | `gifting` | اختيارات الهدية في طلب | `gifting.services` |
| T-41 | `gifting_quizrule` | `gifting` | قاعدة اقتراح هدية | Owner |
| T-42 | `cart_cart` | `cart` | سلة | `cart.services` |
| T-43 | `cart_cartitem` | `cart` | بند سلة | `cart.services` |
| T-44 | `orders_order` | `orders` | طلب | `orders.services` |
| T-45 | `orders_orderitem` | `orders` | بند طلب (snapshot) | `orders.services.checkout` |
| T-46 | `orders_orderstatusevent` | `orders` | سجل تغيّر حالة الطلب | `orders.services.transitions` |
| T-47 | `orders_returnrequest` | `orders` | طلب استرجاع أو استبدال | `orders.services.returns` |
| T-48 | `orders_returnrequestitem` | `orders` | بند داخل طلب الاسترجاع | `orders.services.returns` |
| T-49 | `reviews_review` | `reviews` | تقييم | `reviews.services` |
| T-50 | `reviews_reviewphoto` | `reviews` | صورة تقييم | `reviews.services` |
| T-51 | `wishlist_wishlistitem` | `wishlist` | عنصر مفضلة | `wishlist.services` |
| T-52 | `wishlist_stockalert` | `wishlist` | اشتراك "أبلغني لما يرجع" | `wishlist.services` |
| T-53 | `loyalty_rewardcoupon` | `loyalty` | ربط كوبون مكافأة بعميل | `loyalty.services` |
| T-54 | `loyalty_referral` | `loyalty` | إحالة | `loyalty.services` |
| T-55 | `analytics_eventoutbox` | `analytics` | حدث Pixel/CAPI جاهز للإرسال | `analytics.handlers` |

**تعديلات على جدول الـ planning (بتتسجل كـ deltas في فصل 18):**
- **`WebhookEvent` اتنقل من `payments` لـ `core`** (T-03): لأن Bosta وWhatsApp كمان محتاجين نفس الـ dedupe، و`shipping` و`notifications` (L1–L2) ما ينفعش يستوردوا `payments`.
- **`ShippingRate` اتدمج في `ShippingZone`** (T-25): سعر ومدة وحد الشحن المجاني بقوا أعمدة في صف منطقة الشحن، لأن كل منطقة ليها سعر واحد وجدول منفصل كان هيبقى join من غير فايدة.
- **`CouponRedemption`** (T-35) و**`ReturnRequestItem`** (T-48) و**`PaymentAttempt`** (T-30) جداول جديدة: الأول عشان حد الاستخدام لكل رقم، والتاني لبنود الاسترجاع (مصفوفة)، والتالت لمحاولات الدفع المتكررة على نفس الطلب.

### 6.2 العلاقات

**الكتالوج والمخزون والسلة والعروض:**

```mermaid
erDiagram
  CATALOG_CATEGORY ||--o{ CATALOG_PRODUCT : "يضم"
  CATALOG_CATEGORY ||--o{ CATALOG_CATEGORY : "أب"
  CATALOG_COLLECTION ||--o{ CATALOG_COLLECTIONPRODUCT : "يضم"
  CATALOG_PRODUCT ||--o{ CATALOG_COLLECTIONPRODUCT : "في"
  CATALOG_PRODUCT ||--o{ CATALOG_VARIANT : "له"
  CATALOG_PRODUCT ||--o{ CATALOG_PRODUCTMEDIA : "صور"
  CATALOG_OPTIONVALUE ||--o{ CATALOG_VARIANT : "لون أو مقاس"
  CATALOG_OPTIONVALUE ||--o{ CATALOG_PRODUCT : "خامة"
  CATALOG_VARIANT ||--|| INVENTORY_INVENTORYITEM : "مخزونه"
  INVENTORY_INVENTORYITEM ||--o{ INVENTORY_STOCKMOVEMENT : "حركات"
  CART_CART ||--o{ CART_CARTITEM : "بنود"
  CART_CARTITEM }o--|| CATALOG_VARIANT : "قطعة"
  PROMOTIONS_COUPON ||--o{ PROMOTIONS_COUPONREDEMPTION : "استخدامات"
  GIFTING_GIFTBOX ||--o{ GIFTING_ORDERGIFT : "علبة"
  GIFTING_GIFTCARD ||--o{ GIFTING_ORDERGIFT : "كارت"
```

**العملاء والطلبات والدفع والشحن والتقييمات:**

```mermaid
erDiagram
  CUSTOMERS_CUSTOMER ||--o{ CUSTOMERS_ADDRESS : "عناوين"
  CUSTOMERS_CUSTOMER ||--o{ ORDERS_ORDER : "طلبات"
  CUSTOMERS_CUSTOMER ||--o{ CART_CART : "سلال"
  ORDERS_ORDER ||--o{ ORDERS_ORDERITEM : "بنود"
  ORDERS_ORDERITEM }o--|| CATALOG_VARIANT : "قطعة"
  ORDERS_ORDER ||--o{ ORDERS_ORDERSTATUSEVENT : "تاريخ"
  ORDERS_ORDER ||--o{ PAYMENTS_PAYMENT : "دفعات"
  PAYMENTS_PAYMENT ||--o{ PAYMENTS_PAYMENTATTEMPT : "محاولات"
  PAYMENTS_PAYMENT ||--o{ PAYMENTS_TRANSFERPROOF : "إيصالات"
  ORDERS_ORDER ||--o{ SHIPPING_SHIPMENT : "شحنات"
  SHIPPING_SHIPMENT ||--o{ SHIPPING_SHIPMENTEVENT : "أحداث"
  ORDERS_ORDER ||--o| GIFTING_ORDERGIFT : "هدية"
  ORDERS_ORDER ||--o{ ORDERS_RETURNREQUEST : "مرتجعات"
  ORDERS_RETURNREQUEST ||--o{ ORDERS_RETURNREQUESTITEM : "بنود"
  ORDERS_ORDERITEM ||--o| REVIEWS_REVIEW : "تقييم"
  REVIEWS_REVIEW ||--o{ REVIEWS_REVIEWPHOTO : "صور"
  GEO_GOVERNORATE ||--o{ GEO_CITY : "مدن"
  GEO_CITY ||--o{ GEO_AREA : "مناطق"
  GEO_AREA ||--o{ GEO_COURIERAREAMAP : "خريطة الكورير"
  SHIPPING_SHIPPINGZONE ||--o{ SHIPPING_SHIPPINGZONEGOVERNORATE : "محافظات"
  GEO_GOVERNORATE ||--|| SHIPPING_SHIPPINGZONEGOVERNORATE : "في منطقة شحن واحدة"
  CUSTOMERS_CUSTOMER ||--o{ WISHLIST_WISHLISTITEM : "مفضلة"
  CATALOG_PRODUCT ||--o{ WISHLIST_WISHLISTITEM : "في"
  CATALOG_VARIANT ||--o{ WISHLIST_STOCKALERT : "تنبيه"
  CUSTOMERS_CUSTOMER ||--o{ LOYALTY_REWARDCOUPON : "أكواد"
  PROMOTIONS_COUPON ||--o| LOYALTY_REWARDCOUPON : "كوبون"
```

**ملاحظة:** الأسهم اللي بتعدّي من app لـ app أعلى (`shipping_shipment ← orders_order`، `payments_payment ← orders_order`، `gifting_ordergift ← orders_order`) بتتكتب في الكود كـ lazy reference نصي (`R2` في قسم 3.2) من غير استيراد.

### 6.3 دورة حياة الكيانات (Lifecycles)

#### الطلب `orders_order.status`

الانتقالات الوحيدة المسموحة (أي حاجة تانية بترفع `InvalidTransition`)، وبتتنفذ عن طريق `orders.services.transitions.transition()` بس:

| من | إلى | المحفّز | مين |
|---|---|---|---|
| (جديد، COD) | `awaiting_confirmation` | `POST /checkout` | العميل |
| (جديد، أونلاين أو InstaPay) | `awaiting_payment` | `POST /checkout` | العميل |
| `awaiting_payment` | `confirmed` | حدث `payment.paid`، أو الأدمن يوافق على الإيصال | system / Operator |
| `awaiting_payment` | `cancelled` | انتهاء المهلة (`online_payment_timeout_minutes`، أو `transfer_proof_timeout_hours`)، أو إلغاء | system / Operator |
| `awaiting_confirmation` | `confirmed` | زر `CONFIRM` في واتساب (`whatsapp.button_pressed`)، أو الأدمن بعد مكالمة | العميل / Operator |
| `awaiting_confirmation` | `cancelled` | زر `CANCEL`، أو الأدمن | العميل / Operator |
| `confirmed` | `preparing` | الأدمن بدأ التجهيز | Operator |
| `preparing` | `shipped` | حدث `shipment.status_changed` لـ `picked_up` | system |
| `shipped` | `delivered` | شحنة `delivered` | system |
| `shipped` | `returned` | شحنة `returned` (RTO) | system |
| `delivered` | `returned` | مرتجع معتمد ومستلم | Operator |
| أي حالة قبل `shipped` | `cancelled` | قرار مسموح من الأدمن | Operator |

**الـ COD اللي ماردش:** مفيش إلغاء تلقائي. بيفضل `awaiting_confirmation` ويظهر في COD queue (P-24) للـ Operator (`flows.md` Flow 1). مهمة `orders.tasks.flag_stale_cod` بتعلّم الطلب "متأخر" بس.

#### الدفعة `payments_payment.status`
`pending` ← `paid` أو `failed`. بعد `paid`: `refunded` أو `partially_refunded`. محاولات الدفع الفاشلة (`PaymentAttempt.status = failed`) **ما بتخليش الدفعة `failed`**: العميل بيعيد المحاولة على نفس الدفعة. بتبقى `failed` بس عند انتهاء المهلة أو إلغاء الطلب. في COD الدفعة `pending` لحد `order.delivered` وبعدها `paid`.

#### محاولة الدفع `payments_paymentattempt.status`
`created` ← `succeeded` أو `failed` أو `expired`.

#### الشحنة `shipping_shipment.status`
`pending_creation` ← `created` ← `picked_up` ← `in_transit` ← `out_for_delivery` ← `delivered`. من `out_for_delivery` ممكن `delivery_failed`، ومنها يرجع `out_for_delivery` (محاولة تانية) أو `returning` ← `returned`. وأي حالة قبل `picked_up` ممكن `cancelled`. جدول الترجمة من حالات Bosta في `status_map.py` (فصل 5).

#### إيصال InstaPay `payments_transferproof.status`
`submitted` ← `approved` أو `rejected` (بسبب مسجّل). الرفض بيرجّع الطلب يستنى إيصال جديد (صف جديد) من غير ما يلغي الطلب.

#### الاسترجاع `orders_returnrequest.status`
`requested` ← `approved` ← `received` ← `completed`. أو `requested` ← `rejected`. *(افتراض، القيم من `return_status` في الـ overview)*

#### التقييم `reviews_review.status`
`pending` ← `approved` أو `rejected` (المراجعة في P-33).

#### السلة `cart_cart.status`
`active` ← `converted` (اتحولت لطلب) أو `expired` (مدة بدون نشاط).

#### كود الدخول `customers_otpchallenge.status`
`pending` ← `verified` أو `expired` أو `locked`.

#### تنبيه الرجوع `wishlist_stockalert.status`
`active` ← `sent` أو `cancelled`.

### 6.4 دلالات المخزون (Reservation semantics)

| الحدث | `on_hand` | `reserved` | `StockMovement.reason` |
|---|---|---|---|
| إنشاء طلب | بدون تغيير | `+ qty` | `reserve` |
| إلغاء قبل الشحن | بدون تغيير | `− qty` | `release` |
| الشحنة اتسلّمت للكورير (`order.shipped`) | `− qty` | `− qty` | `ship` |
| مرتجع (RTO أو استرجاع معتمد) | الـ Operator بيقرر: لو القطعة سليمة `+ qty` | بدون تغيير | `adjust` (مرجعها الـ return أو الشحنة) |
| تصحيح يدوي أو مخزون أولي | `± n` | بدون تغيير | `adjust` |

**المتاح** = `on_hand − reserved`. ما بيتخزنش، بيتحسب. **الإرجاع للمخزون مش تلقائي** لأن قطعة رجعت ممكن تكون تالفة، فالـ Operator هو اللي بيعمل `adjust`.

### 6.5 الثوابت (Invariants)

قواعد لازم تبقى صح في كل لحظة. كل واحدة بتتحمى بـ **constraint في الـ DB** أو بـ **service واحدة** (الأقوى الأول). الاختبارات في `tests/` بتغطيها (الجدول الأخير).

| # | الثابت | بيتحمى بـ |
|---|---|---|
| I-01 | كل مبلغ integer بالقروش وغير سالب (ما عدا `payment_adjustment_piasters`) | `CHECK (... >= 0)` على الأعمدة |
| I-02 | `0 <= reserved <= on_hand` | `CHECK` على `inventory_inventoryitem` |
| I-03 | الطلب والبنود وحجز المخزون والدفعة وslot الـ idempotency بيتعملوا في transaction واحدة، وكلهم أو ولا حاجة | `orders.services.checkout` جوه `atomic` |
| I-04 | `total = subtotal − discount + shipping + gift_fee + payment_adjustment`، وبيتخزن ومبيتحسبش تاني بعد الطلب | `CHECK` على `orders_order` |
| I-05 | حالة الطلب بتتغيّر بس عن طريق `transition()` وعلى الحواف المسموحة، وكل تغيير ليه صف `OrderStatusEvent` | service واحدة + `state_machine.py` |
| I-06 | الرقم (E.164) فريد: عميل واحد لكل رقم | `UNIQUE (phone)` |
| I-07 | رقم محظور ما ينفعش يعمل طلب | فحص في `checkout` قبل الحجز |
| I-08 | الإشعار الخارجي بيتعالج مرة واحدة | `UNIQUE (provider, event_id)` على `core_webhookevent` |
| I-09 | مبلغ الدفعة = إجمالي الطلب وقت الإنشاء، والدفعة `paid` ما ترجعش `pending` | `CHECK` + `payments.services` |
| I-10 | في COD الدفعة `pending` لحد التسليم | `payments.services.mark_cod_paid` من handler `order.delivered` |
| I-11 | شحنة نشطة واحدة (مش ملغية ولا راجعة) لكل طلب | partial `UNIQUE (order_id) WHERE status NOT IN (cancelled, returned)` |
| I-12 | التقييم لبند في طلب `delivered`، وتقييم واحد لكل بند | `UNIQUE (order_item_id)` + فحص في `reviews.services` |
| I-13 | استخدام الكوبون ما يتعداش حده (الكلي ولكل رقم) | `select_for_update` على الكوبون في `promotions.services` + `CouponRedemption` |
| I-14 | سعر البند وقت الطلب ثابت (snapshot) | `OrderItem.unit_price_piasters` مش FK لسعر |
| I-15 | حركات المخزون لا تتعدل ولا تتمسح | `ModelAdmin` بدون صلاحية تعديل، و`save()` بترفض التعديل |
| I-16 | المحافظة في منطقة شحن واحدة | `UNIQUE (governorate_id)` على `shipping_shippingzonegovernorate` |
| I-17 | رقم الطلب فريد | `UNIQUE (number)` + PostgreSQL sequence |
| I-18 | كل طلب له Customer، والعميل بيتعمل عند الـ checkout بالرقم (من غير session) | `orders.services.checkout` بتنادي `customers.services.get_or_create_by_phone` |
| I-19 | السلة تخص حامل الـ token، وعند الدخول بتتدمج مع سلة العميل (واحدة نشطة بس) | partial `UNIQUE (customer_id) WHERE status = 'active' AND customer_id IS NOT NULL` |
| I-20 | هدية واحدة لكل طلب | `UNIQUE (order_id)` على `gifting_ordergift` |
| I-21 | الاسترجاع على طلب `delivered` وفي المدة، وبكمية ≤ المتبقي من البند | `orders.services.returns` |
| I-22 | ملخص التقييم على المنتج متسق مع التقييمات الموافق عليها | نفس الـ transaction اللي بتوافق على التقييم |
| I-23 | كل مبلغ في Paymob = إجمالي بنود الـ intention | فحص في `paymob.py` قبل النداء |
| I-24 | السعر والشحن والخصم بيتحسبوا في السيرفر دايمًا، مش من المتصفح | `cart/pricing.py` هو المصدر الوحيد |

### 6.6 قرارات تصميم مهمة

1. **العميل بيتعمل عند الـ checkout بالرقم من غير session** (I-18): الهوية هي الرقم (`LD-03`)، فكل طلب له `customer_id`. الـ OTP بعد كده بيثبت إن اللي بيدخل هو صاحب الرقم، ومفيش دمج طلبات بعد كده. **الفخ اللي ده بيمنعه:** لو الطلب `customer_id` فاضي لحد الدخول، لازم نربط الطلبات القديمة بالرقم عند الـ OTP (كود زيادة وحالة وسط).
2. **الـ snapshot:** `orders_order` بيحتفظ بنسخة من الاسم والرقم والعنوان (`shipping_address_*`)، و`orders_orderitem` بيحتفظ بعنوان المنتج والـ SKU والسعر. تعديل العميل لعنوانه أو الأدمن لسعر منتج ما يغيّرش طلب قديم.
3. **الحالة بتتغيّر في مكان واحد** (I-05): لو الـ admin عدّل الحالة من `ModelAdmin` مباشرة هيتخطى الـ events والمخزون. فحقل `status` في الـ admin **read-only** والتغيير بيتم من actions بتنادي `transition()`.
4. **الـ Payment منفصلة عن الـ Order:** طلب واحد ممكن يبقى له أكتر من دفعة (محاولة أونلاين فشلت ثم InstaPay)، فالمبلغ والحالة والمزوّد على الدفعة مش على الطلب.


---

## 7. Database schema

### 7.1 اصطلاحات الجداول (بتتطبق على كل الجداول)

| الموضوع | القاعدة | ليه |
|---|---|---|
| المفتاح الأساسي | `id bigint` (identity) في كل جدول (`BigAutoField`) | أصغر وأسرع في الـ joins من UUID. الـ ID العام الوحيد غير الرقمي هو `public_id uuid` في `customers_otpchallenge` |
| الوقت | `timestamptz` بتوقيت UTC (`USE_TZ = True`). `created_at` على كل الجداول، و`updated_at` على الجداول اللي بتتعدل (`auto_now`) | `LD-08` |
| الفلوس | `integer` بالقروش، اسم العمود بينتهي بـ `_piasters`، و`CHECK (... >= 0)` | `LD-02`. `integer` يكفي لحد 21 مليون جنيه للمبلغ الواحد |
| الحالات (enums) | `varchar(32)` مع `CHECK (status IN (...))` | PostgreSQL enum types بتصعّب الـ migrations عند إضافة قيمة |
| النصوص ثنائية اللغة | عمودين `_ar` و`_en` (الإنجليزي `blank` مسموح) | الـ API بيحل المطلوب ويرجع حقل واحد (قسم 4.6 في الـ overview) |
| JSON | `jsonb` في أماكن محددة بس (مكتوبة جنب كل جدول) | أي حاجة بنفلتر عليها أو بنربطها بجدول ما تتحطش في JSON |
| الأرقام | `varchar(16)` بصيغة E.164 (`+20...`) | `LD-03` |
| الملفات | بنخزّن **المسار** (`varchar(255)`) جوه الـ bucket، مش الرابط الكامل | الدومين بيتغير (`MEDIA_PUBLIC_BASE_URL`)، والـ bucket الخاص مبيتعرضش برابط ثابت |
| الحذف | مفيش soft delete. المنتج بيتأرشف (`status = archived`)، وباقي الجداول إما ما بتتمسحش أو بتتمسح بـ job مذكورة | الأرشفة بتحافظ على الطلبات القديمة |
| الـ FK | `PROTECT` للمراجع على بيانات مرجعية (منتج، محافظة، عميل)، و`CASCADE` للأبناء الخالصين (بنود سلة، صور) | حذف عميل أو منتج ما يمسحش طلب |
| الأسماء | جدول `<app>_<model>`، عمود FK `<name>_id`، قيد `<table>_<rule>_chk`، فهرس فريد `<table>_<cols>_uniq` | أسماء ثابتة تظهر في أخطاء الـ DB وتتلاقى في الـ migrations |
| الـ NULL | `null=False` افتراضيًا. الـ `NULL` بس لما الغياب له معنى (مثلًا `compare_at_price` مفيش) | |
| النصوص الفاضية | `CharField(blank=True, default="")` للنصوص الاختيارية بدل `NULL`، ما عدا لو الفاضي ليه معنى مختلف عن "مش موجود" | |

**الـ migration** لكل جدول هو رقم `M-nn` من جدول الـ migrations في قسم 7.3 (الجزء الجاي من الفصل ده).

### 7.2 مواصفات الجداول

#### التطبيق `core`

### Table `core_idempotencykey` (T-01)
**Purpose:** صف لكل طلب `POST /checkout` اتنفّذ، عشان تكراره بنفس `Idempotency-Key` يرجّع نفس النتيجة (`I-03`).
**Owned by:** `core` (بتكتب فيه `orders.services.checkout` عن طريق `core.idempotency`).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `scope` | varchar(32) | لا | — | | اسم العملية (`checkout`) |
| `key` | uuid | لا | — | | الـ `Idempotency-Key` من الـ client |
| `request_hash` | char(64) | لا | — | | SHA-256 لجسم الطلب بعد التطبيع، عشان نعرف نفس الـ key بـ body مختلف |
| `response_status` | smallint | نعم | null | | `null` = الطلب لسه شغال، وقيمته بتتملي في نهاية الـ transaction |
| `response_body` | jsonb | نعم | null | | الرد المخزّن (فيه رقم الطلب و`order_token`) |
| `created_at` | timestamptz | لا | now() | | |
| `expires_at` | timestamptz | لا | now()+24h | | |

**Keys and relations:** PK `id`. مفيش FK (الجدول مستقل عن `orders` لأن `core` L0).
**Indexes:** `UNIQUE (scope, key)` (بيمنع الطلبين المتزامنين: التاني بيستنى الأول يعمل commit وبعدين يلاقي الصف ويعيد الرد المخزّن)، و`(expires_at)` للتنظيف.
**Lifecycle:** بيتعمل في أول الـ transaction، وبيتملي `response_*` في آخرها، وبيتمسح بعد 24 ساعة بـ `core.tasks.cleanup_expired`.
**Sensitive data:** `response_body` فيه `order_token` (رابط وصول للطلب)، فبنحتفظ بيه 24 ساعة بس.
**Written by / read by:** `orders.services.checkout` (API-22) / نفس الخدمة.
**Migration:** M-02.

### Table `core_auditlog` (T-02)
**Purpose:** سجل لا يتعدل بمين غيّر إيه (أسعار، حالات طلبات، إعدادات، حظر أرقام).
**Owned by:** `core` (بتكتب فيه `ModelAdmin` actions والـ services الحساسة عن طريق `core.admin.log_change()`).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `actor_type` | varchar(16) | لا | — | `CHECK IN (admin, system, customer)` | |
| `actor_id` | bigint | نعم | null | | `auth_user.id` أو `customers_customer.id` (بدون FK، عشان `core` L0) |
| `actor_label` | varchar(150) | لا | `''` | | اسم المستخدم وقت الحدث (snapshot) |
| `action` | varchar(64) | لا | — | | مثل `order.status_changed` و`product.price_changed` |
| `target_type` | varchar(64) | لا | — | | مثل `orders.Order` |
| `target_id` | varchar(64) | لا | — | | |
| `changes` | jsonb | لا | `{}` | | `{field: [old, new]}`. حقول `phone` و`street` و`landmark` و`notes` بتتخزن `"[redacted]"` |
| `reason` | varchar(255) | نعم | null | | سبب مكتوب (مثلًا سبب إلغاء) |
| `request_id` | uuid | نعم | null | | `X-Request-Id` لربطه باللوج |
| `ip` | inet | نعم | null | | |
| `created_at` | timestamptz | لا | now() | | |

**Keys and relations:** PK `id`. مفيش FK.
**Indexes:** `(target_type, target_id, created_at DESC)` (شاشة "تاريخ الطلب" في الأدمن)، و`(actor_type, actor_id, created_at DESC)` ("مين عمل إيه").
**Lifecycle:** insert فقط. الأدمن بدون صلاحية تعديل أو حذف (`I-15`)، والاحتفاظ سنتين *(افتراض)* وبعدها job أرشفة يدوية.
**Sensitive data:** `ip` و`actor_label` بيانات شخصية. قيم الحقول الحساسة بتتخفي (`[redacted]`)، فمفيش عنوان ولا رقم في السجل.
**Written by / read by:** الـ admin actions والـ services / شاشة الأدمن (`core/admin.py`).
**Migration:** M-02.

### Table `core_webhookevent` (T-03)
**Purpose:** صف لكل إشعار واصل من Paymob أو Bosta أو WhatsApp، عشان مفيش إشعار يتعالج مرتين (`I-08`، `LD-18`).
**Owned by:** `core` (بتكتب فيه كل الـ webhooks).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `provider` | varchar(16) | لا | — | `CHECK IN (paymob, bosta, whatsapp)` | |
| `event_id` | varchar(128) | لا | — | | معرّف الحدث. كل webhook بيحسبه: Paymob `"{obj.id}:{success}:{pending}:{is_refunded}:{is_voided}"` (نفس الـ transaction بتتبعت أكتر من مرة بحالات مختلفة)، WhatsApp `message id`، Bosta `sha256(payload)` (مفيش id) |
| `event_type` | varchar(64) | نعم | null | | `TRANSACTION` أو `messages` أو `state_change` |
| `payload` | jsonb | لا | `{}` | | الجسم الكامل |
| `signature_valid` | boolean | لا | — | | |
| `status` | varchar(16) | لا | `received` | `CHECK IN (received, processed, failed, ignored)` | |
| `attempts` | smallint | لا | 0 | | |
| `error` | text | نعم | null | | |
| `received_at` | timestamptz | لا | now() | | |
| `processed_at` | timestamptz | نعم | null | | |

**Keys and relations:** PK `id`. مفيش FK.
**Indexes:** `UNIQUE (provider, event_id)` (الـ dedupe)، و`(status, received_at) WHERE status IN ('received','failed')` (مهمة إعادة المعالجة).
**Lifecycle:** بيتعمل في الـ webhook قبل الرد بـ `200`، وبيتحول لـ `processed` في الـ task. بعد 30 يوم `payload` بيتفرّغ (`{}`) بـ `core.tasks.cleanup_expired` (الصف يفضل للـ dedupe).
**Sensitive data:** `payload` فيه أرقام موبايل وآخر 4 أرقام كارت (Paymob `source_data.pan`). بيتفرّغ بعد 30 يوم، وما بيتعرضش في أي API.
**Written by / read by:** `payments/webhooks.py`، `shipping/webhooks.py`، `notifications/webhooks.py` / المهام اللي بتعالج + شاشة الأدمن.
**Migration:** M-02.

#### التطبيق `storefront_config`

### Table `storefront_config_storesettings` (T-04)
**Purpose:** إعدادات المتجر كلها في **صف واحد** (singleton): الهوية والـ modules وطرق الدفع وحدود التشغيل. ده اللي بيخلي كل عميل مختلف من غير كود (`LD-01`).
**Owned by:** `storefront_config` (Owner بس بيعدّل، من ADM-04).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | `1` | PK، `CHECK (id = 1)` | singleton |
| `name` | varchar(100) | لا | — | | اسم المتجر |
| `default_locale` | varchar(5) | لا | `ar` | `CHECK IN (ar, en)` | |
| `locales` | jsonb | لا | `["ar"]` | | اللغات المفعّلة |
| `theme_tokens` | jsonb | لا | `{}` | | قيم الـ design tokens (ألوان، خطوط، أنصاف أقطار) |
| `modules` | jsonb | لا | كل الأعلام `false` ما عدا `gift_lite` | | أعلام: `gift_lite`، `gift_builder`، `gift_finder`، `reviews`، `wishlist`، `cart_recovery`، `loyalty`، `bundles`، `drops`، `english` |
| `whatsapp_number` | varchar(16) | لا | — | E.164 | رقم الدعم (`wa.me`) |
| `order_prefix` | varchar(8) | لا | `ORD` | `^[A-Z]{2,8}$` | |
| `free_shipping_threshold_piasters` | integer | نعم | null | `>= 0` | حد عام لو منطقة الشحن معندهاش حد |
| `return_window_days` | smallint | لا | 14 | `BETWEEN 0 AND 60` | |
| `low_stock_threshold` | smallint | لا | 3 | `>= 0` | إشعار المخزون المنخفض |
| `max_quantity_per_item` | smallint | لا | 10 | `BETWEEN 1 AND 50` | |
| `online_payment_timeout_minutes` | smallint | لا | 30 | `> 0` | مهلة `awaiting_payment` للدفع الأونلاين *(افتراض)* |
| `transfer_proof_timeout_hours` | smallint | لا | 24 | `> 0` | مهلة إيصال InstaPay *(افتراض)* |
| `cod_alert_hours` | smallint | لا | 12 | `> 0` | بعدها طلب COD المعلّق يتعلّم "متأخر" |
| `cod_max_order_piasters` | integer | نعم | null | `>= 0` | أعلى قيمة طلب يقبل COD. أعلى منها بيتطلب دفع مسبق (حماية من الـ RTO). `null` = بدون حد |
| `payment_methods` | jsonb | لا | `[{"code":"cod","enabled":true,...}]` | | قائمة `{code, enabled, adjustment_piasters, sort_order}`. الـ service بتتأكد إن `code` من الـ enum |
| `instapay_handle` | varchar(64) | لا | `''` | | بيظهر للعميل في صفحة التحويل |
| `instapay_phone` | varchar(16) | لا | `''` | | |
| `courier` | varchar(16) | لا | `manual` | `CHECK IN (bosta, manual, fake)` | الـ adapter المفعّل |
| `seller_legal_name` | varchar(150) | لا | `''` | | بيانات البائع (متطلب قانوني حسب الـ Discovery) |
| `seller_address` | text | لا | `''` | | |
| `commercial_register` | varchar(64) | لا | `''` | | |
| `tax_id` | varchar(64) | لا | `''` | | |
| `ga4_id`، `meta_pixel_id`، `tiktok_pixel_id`، `clarity_id` | varchar(64) | لا | `''` | | IDs عامة (الـ tokens السرية في `.env`) |
| `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** PK `id` (دايمًا `1`). مفيش FK.
**Indexes:** مفيش (صف واحد).
**Lifecycle:** بيتعمل في migration (M-04)، ويتعدل من ADM-04. مفيش حذف (`ModelAdmin` بدون `has_delete_permission` وبدون `has_add_permission` بعد وجود الصف). كل تعديل بيتسجل في `core_auditlog` وبيطلق `catalog.changed` بـ tag `config`.
**Sensitive data:** مفيش أسرار (الأسرار في `.env`). بيانات البائع علنية.
**Written by / read by:** `storefront_config.services` من ADM-04 / `API-01` وكل service بتقرا حد (مثلًا `online_payment_timeout_minutes`).
**Migration:** M-03 (الجدول) وM-04 (الصف الافتراضي).

### Table `storefront_config_page` (T-05)
**Purpose:** صفحات المحتوى الثابتة (شحن واسترجاع، خصوصية، شروط، من نحن، دليل المقاسات).
**Owned by:** `storefront_config` (Content).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `slug` | varchar(80) | لا | — | `UNIQUE`، `^[a-z0-9-]+$` | |
| `kind` | varchar(16) | لا | `other` | `CHECK IN (policy, about, contact, size_guide, other)` | |
| `title_ar` / `title_en` | varchar(150) | لا | — / `''` | | |
| `body_ar` / `body_en` | text | لا | `''` | | HTML **منظّف** بـ `sanitize.py` وقت الحفظ (`OQ-10`) |
| `seo_description_ar` / `_en` | varchar(200) | لا | `''` | | |
| `is_published` | boolean | لا | false | | |
| `show_in_footer` | boolean | لا | false | | |
| `sort_order` | smallint | لا | 0 | | |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** PK `id`. بيتشاور عليه من `catalog_product.size_guide_page_id` (`SET NULL`).
**Indexes:** `UNIQUE (slug)` (`API-03`)، و`(is_published, show_in_footer, sort_order)` (روابط الـ footer).
**Lifecycle:** Content بينشئ ويعدّل. صفحات السياسات بتتعمل مسودة في `seed`. الحذف مسموح (وبيطلق `catalog.changed`).
**Sensitive data:** مفيش.
**Written by / read by:** `storefront_config.services` / `API-03`، `API-01` (`policy_pages`)، `API-04`.
**Migration:** M-03.

### Table `storefront_config_banner` (T-06)
**Purpose:** إعلان علوي (`announcement`) أو بانر الـ hero في الرئيسية.
**Owned by:** `storefront_config` (Content).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `kind` | varchar(16) | لا | — | `CHECK IN (announcement, hero)` | |
| `title_ar` / `title_en` | varchar(150) | لا | — / `''` | | نص الإعلان نفسه لو `announcement` |
| `subtitle_ar` / `_en` | varchar(200) | لا | `''` | | |
| `cta_label_ar` / `_en` | varchar(60) | لا | `''` | | |
| `cta_path` | varchar(200) | لا | `''` | يبدأ بـ `/` | مسار داخلي فقط |
| `image` | varchar(255) | نعم | null | `CHECK (kind <> 'hero' OR image IS NOT NULL)` | مسار الصورة (hero لازم صورة) |
| `is_active` | boolean | لا | true | | |
| `starts_at` / `ends_at` | timestamptz | نعم | null | `ends_at > starts_at` | |
| `sort_order` | smallint | لا | 0 | | |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** PK `id`.
**Indexes:** `(kind, is_active, sort_order)` (اختيار البانر النشط).
**Lifecycle:** Content بينشئ ويعدّل ويمسح. بيتعرض بس لو `is_active` والوقت بين `starts_at` و`ends_at`.
**Sensitive data:** مفيش.
**Written by / read by:** `storefront_config.services` / `API-02`.
**Migration:** M-03.

### Table `storefront_config_homesection` (T-07)
**Purpose:** تفعيل وترتيب أقسام الصفحة الرئيسية الأربعة اللي بتتحسب من بيانات الـ DB (مش بانرات).
**Owned by:** `storefront_config` (Content).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `key` | varchar(32) | لا | — | `UNIQUE`، `CHECK IN (categories, ready_gifts, best_sellers, social_proof)` | |
| `is_enabled` | boolean | لا | true | | |
| `sort_order` | smallint | لا | 0 | | |
| `config` | jsonb | لا | `{}` | | مثلًا `ready_gifts`: `{"budgets_piasters":[30000,60000,100000]}`، `best_sellers`: `{"limit":8}` |
| `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** PK `id`. **Indexes:** `UNIQUE (key)`.
**Lifecycle:** 4 صفوف بتتعمل في `seed`. بتتعدّل بس (مفيش إضافة).
**Sensitive data:** مفيش. **Written by / read by:** Content (admin) / `config/views.home` (`API-02`).
**Migration:** M-03.

#### التطبيق `geo`

### Table `geo_governorate` (T-08)
**Purpose:** المحافظات (27). أعلى مستوى في شجرة العناوين.
**Owned by:** `geo` (بتتملي في `seed`).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `code` | varchar(8) | لا | — | `UNIQUE` | كود ثابت داخلي (مثل `CAI`) |
| `name_ar` / `name_en` | varchar(80) | لا | — | | |
| `sort_order` | smallint | لا | 0 | | |

**Keys and relations:** PK `id`. بيتشاور عليه من `geo_city` و`customers_address` و`shipping_shippingzonegovernorate` (كلهم `PROTECT`).
**Indexes:** `UNIQUE (code)`. **Lifecycle:** `seed` بس، ومفيش حذف. **Sensitive data:** مفيش.
**Written by / read by:** `seed` / `API-11`.
**Migration:** M-05.

### Table `geo_city` (T-09)
**Purpose:** المدينة داخل المحافظة (مستوى وسيط بيجي من خريطة الكورير).
**Owned by:** `geo` (`seed` ومزامنة الكورير).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `governorate_id` | bigint | لا | — | FK `PROTECT` | |
| `name_ar` / `name_en` | varchar(80) | لا | — | | |

**Keys and relations:** FK `governorate_id` (`PROTECT`: ما تتمسحش محافظة فيها مدن). **Indexes:** `UNIQUE (governorate_id, name_ar)`. **Lifecycle:** بتتعمل من `seed` أو من مزامنة الكورير (`geo.services.upsert_courier_area`). **Sensitive data:** مفيش.
**Written by / read by:** `geo.services` / `geo.selectors` (`API-12` عن طريق `area`).
**Migration:** M-05.

### Table `geo_area` (T-10)
**Purpose:** المنطقة أو الحي (الورقة في الشجرة). ده اللي العميل بيختاره في الـ checkout (`area_id`).
**Owned by:** `geo`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `city_id` | bigint | لا | — | FK `PROTECT` | |
| `name_ar` / `name_en` | varchar(100) | لا | — | | |
| `is_active` | boolean | لا | true | | الأدمن يقفل منطقة مش بتخدمها |

**Keys and relations:** FK `city_id` (`PROTECT`). بيتشاور عليه من `customers_address` و`geo_courierareamap`.
**Indexes:** `UNIQUE (city_id, name_ar)`، و`(city_id, is_active)` (`API-12`: مناطق محافظة مفرودة عن طريق join على المدينة).
**Lifecycle:** من `seed` أو الكورير. الأدمن بيقفل `is_active` بدل الحذف. **Sensitive data:** مفيش.
**Written by / read by:** `geo.services` / `API-12`، `API-22`.
**Migration:** M-05.

### Table `geo_courierareamap` (T-11)
**Purpose:** ربط المنطقة عندنا بالمعرّف عند الكورير، عشان نبعت العنوان صح لـ Bosta (مشكلة تطابق العناوين العربية المعروفة في `blueprint.md` قسم 19).
**Owned by:** `geo` (بتتكتب من مزامنة الكورير ومن override الـ Operator).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `area_id` | bigint | لا | — | FK `CASCADE` | |
| `courier` | varchar(16) | لا | — | `CHECK IN (bosta, manual, fake)` | |
| `external_id` | varchar(64) | لا | — | | معرّف المنطقة/الحي عند الكورير |
| `external_city_code` | varchar(16) | لا | `''` | | كود المدينة عند الكورير (مثل `EG-01`) |
| `external_name` | varchar(150) | لا | `''` | | الاسم عند الكورير |
| `is_override` | boolean | لا | false | | `true` لو Operator ضبطها يدويًا، فالمزامنة ما تلمسهاش |
| `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** FK `area_id` (`CASCADE`: الخريطة ملهاش معنى من غير المنطقة). **Indexes:** `UNIQUE (area_id, courier)`، و`(courier, external_id)` (مطابقة عكسية في المزامنة). **Lifecycle:** بتتعمل بمزامنة يومية، والـ override بيمنع الكتابة فوقها. **Sensitive data:** مفيش.
**Written by / read by:** `shipping.tasks.sync_courier_areas` عن طريق `geo.services` / `shipping.services.create_shipment`.
**Migration:** M-05.

#### التطبيق `notifications`

### Table `notifications_messagetemplate` (T-12)
**Purpose:** قوالب الرسايل المعتمدة (الـ 8 قوالب في قسم 8.3 من الـ overview) وحالة اعتماد كل واحد عند Meta.
**Owned by:** `notifications` (Owner بيعدّل الحالة).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `name` | varchar(64) | لا | — | | مثل `order_confirm_cod` |
| `channel` | varchar(16) | لا | `whatsapp` | `CHECK IN (whatsapp, email)` | |
| `language` | varchar(8) | لا | `ar` | | |
| `category` | varchar(16) | لا | `utility` | `CHECK IN (utility, marketing, authentication)` | التصنيف المتوقع، وMeta بتحدده عند الاعتماد |
| `status` | varchar(16) | لا | `draft` | `CHECK IN (draft, submitted, approved, rejected, paused)` | |
| `meta_template_id` | varchar(64) | لا | `''` | | |
| `body_preview` | text | لا | `''` | | نص القالب للمرجعية |
| `is_enabled` | boolean | لا | true | | الأدمن يقفل قالب |
| `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** PK `id`. بيتشاور عليه من `notifications_notificationlog.template_id` (`PROTECT`).
**Indexes:** `UNIQUE (name, language, channel)`.
**Lifecycle:** 8 صفوف `draft` من M-07. الـ Owner بيحدّث `status` و`meta_template_id` بعد ما Meta تعتمد. مفيش حذف. القالب مش `approved` ما بيتبعتش (الرسالة بتتسجل `failed` بسبب `TEMPLATE_NOT_APPROVED`).
**Sensitive data:** مفيش.
**Written by / read by:** Owner (admin) و`M-07` / `notifications.services.send_template`.
**Migration:** M-06 (الجدول) وM-07 (الـ seed).

### Table `notifications_notificationlog` (T-13)
**Purpose:** سجل كل رسالة اتبعتت أو اتحاولت، وهو اللي بيمنع التكرار وبيتحدّث بحالة التسليم من webhook واتساب.
**Owned by:** `notifications`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `template_id` | bigint | نعم | null | FK `PROTECT` | |
| `channel` | varchar(16) | لا | — | | |
| `to_phone` | varchar(16) | نعم | null | E.164 | |
| `to_email` | varchar(254) | نعم | null | | |
| `order_number` | varchar(32) | لا | `''` | | مرجع نصي (بدون FK لأن `notifications` L1 ما تعرفش `orders`) |
| `dedupe_key` | varchar(128) | لا | — | `UNIQUE` | مثل `order_confirm_cod:ORD-1042`. بيمنع إرسال نفس الرسالة مرتين لنفس الطلب |
| `params` | jsonb | لا | `{}` | | معاملات القالب. في `otp_login` الكود بيتخزن `"***"` (**مش بنسجّل الـ OTP أبدًا**) |
| `status` | varchar(16) | لا | `queued` | `CHECK IN (queued, sent, delivered, read, failed)` | |
| `provider_message_id` | varchar(128) | لا | `''` | | `wamid...` من واتساب |
| `error_code` | varchar(64) | لا | `''` | | |
| `error_detail` | text | لا | `''` | | |
| `created_at` | timestamptz | لا | now() | | |
| `sent_at` / `delivered_at` / `read_at` | timestamptz | نعم | null | | |

**Keys and relations:** FK `template_id` (`PROTECT`).
**Indexes:** `UNIQUE (dedupe_key)`، و`(provider_message_id) WHERE provider_message_id <> ''` (تحديث الحالة من webhook)، و`(order_number)` (شاشة "رسايل الطلب")، و`(status, created_at) WHERE status IN ('queued','failed')` (إعادة المحاولة).
**Lifecycle:** بيتعمل `queued` في `send_template`، ويتحول `sent` ثم `delivered`/`read`/`failed` بالـ webhook. الاحتفاظ 90 يوم *(افتراض)* وبعدها `core.tasks.cleanup_expired` بيمسح.
**Sensitive data:** `to_phone` و`to_email`. الاحتفاظ محدود، وما بيتعرضوش في API. الـ OTP مش بيتخزن.
**Written by / read by:** `notifications.services`، `notifications/webhooks.py` (حالات) / الأدمن (P-37).
**Migration:** M-06.


#### التطبيق `catalog`

### Table `catalog_category` (T-14)
**Purpose:** تصنيف المنتجات (أساور، خواتم...)، وممكن يكون ليه أب.
**Owned by:** `catalog` (Content).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `parent_id` | bigint | نعم | null | FK self `PROTECT` | |
| `slug` | varchar(80) | لا | — | `UNIQUE`، `^[a-z0-9-]+$` | |
| `title_ar` / `title_en` | varchar(100) | لا | — / `''` | | |
| `image` | varchar(255) | نعم | null | | |
| `sort_order` | smallint | لا | 0 | | |
| `is_active` | boolean | لا | true | | |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** `parent_id` self FK (`PROTECT`: ما يتمسحش تصنيف فيه أبناء). المنتجات بتشاور عليه (`PROTECT`).
**Indexes:** `UNIQUE (slug)` (`/c/[slug]`)، و`(parent_id, sort_order)` (شجرة التصنيفات).
**Lifecycle:** Content بينشئ ويعدّل. التعطيل (`is_active`) بدل الحذف لو فيه منتجات. أي تعديل بيطلق `catalog.changed` (tags `category:{slug}` و`catalog`).
**Sensitive data:** مفيش. **Written by / read by:** `catalog.services`، admin / `API-05`، `API-07`.
**Migration:** M-08.

### Table `catalog_collection` (T-15)
**Purpose:** تشكيلة موسمية أو Drop محدود بمدة.
**Owned by:** `catalog` (Content).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `slug` | varchar(80) | لا | — | `UNIQUE` | |
| `title_ar` / `title_en` | varchar(100) | لا | — / `''` | | |
| `description_ar` / `_en` | text | لا | `''` | | |
| `hero_image` | varchar(255) | نعم | null | | |
| `is_drop` | boolean | لا | false | | Drop بعدّاد |
| `starts_at` / `ends_at` | timestamptz | نعم | null | `ends_at > starts_at` | العدّاد بيتبني على `ends_at` الحقيقي (`مفيش عدّاد مزيف`) |
| `is_active` | boolean | لا | true | | |
| `sort_order` | smallint | لا | 0 | | |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** مفيش FK خارجي. **Indexes:** `UNIQUE (slug)`، و`(is_active, sort_order)`.
**Lifecycle:** Content. الـ Drop المنتهي بيفضل ظاهر (بدون عدّاد) أو يتقفل `is_active`.
**Sensitive data:** مفيش. **Written by / read by:** admin / `API-06`، `API-07`.
**Migration:** M-08.

### Table `catalog_collectionproduct` (T-16)
**Purpose:** ربط تشكيلة بمنتجاتها مع ترتيب (many-to-many صريح).
**Owned by:** `catalog`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `collection_id` | bigint | لا | — | FK `CASCADE` | |
| `product_id` | bigint | لا | — | FK `CASCADE` | |
| `sort_order` | smallint | لا | 0 | | |

**Keys and relations:** الاتنين `CASCADE` (الربط ملوش معنى من غير أي طرف). **Indexes:** `UNIQUE (collection_id, product_id)`، و`(product_id)` (تشكيلات المنتج لتجديد الـ cache).
**Lifecycle:** Content. **Sensitive data:** مفيش. **Written by / read by:** admin / `catalog.selectors`.
**Migration:** M-08.

### Table `catalog_product` (T-17)
**Purpose:** المنتج (القطعة بوصفها). السعر والمخزون على الـ `Variant`.
**Owned by:** `catalog` (Content). حقلين بيتحدّثوا من خدمات تانية: `rating_*` (`reviews`) و`units_sold_30d` (`analytics`)، عن طريق دوال في `catalog.services` (`LD-20`).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `slug` | varchar(100) | لا | — | `UNIQUE`، `^[a-z0-9-]+$` | |
| `title_ar` / `title_en` | varchar(150) | لا | — / `''` | | |
| `description_ar` / `_en` | text | لا | `''` | | |
| `category_id` | bigint | لا | — | FK `PROTECT` | |
| `material_id` | bigint | نعم | null | FK `OptionValue` `SET NULL`، `kind='material'` | |
| `plating_ar` / `_en` | varchar(100) | لا | `''` | | الطلاء |
| `care_ar` / `_en` | text | لا | `''` | | العناية |
| `size_guide_page_id` | bigint | نعم | null | FK `Page` `SET NULL` | دليل المقاسات inline |
| `status` | varchar(16) | لا | `draft` | `CHECK IN (draft, published, archived)` | |
| `gift_eligible` | boolean | لا | true | | |
| `rating_average` | numeric(3,2) | نعم | null | `BETWEEN 0 AND 5` | ملخص (`LD-20`) |
| `rating_count` | integer | لا | 0 | `>= 0` | |
| `units_sold_30d` | integer | لا | 0 | `>= 0` | بيتحدّث كل ساعة من `analytics` (best sellers) |
| `price_from_piasters` | integer | نعم | null | `>= 0` | أقل سعر Variant نشط. **denormalized** عشان الترتيب والفلترة بالسعر من غير join |
| `compare_at_price_from_piasters` | integer | نعم | null | | |
| `in_stock` | boolean | لا | false | | أي Variant متاح. **denormalized**، بيتحدّث من `inventory` |
| `search_text` | text | لا | `''` | | نص مطبّع عربي/إنجليزي (عنوان + وصف + خامة) للبحث (`text.py`) |
| `published_at` | timestamptz | نعم | null | | |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** `category_id` (`PROTECT`)، `material_id` و`size_guide_page_id` (`SET NULL`: الاختيار بيتشال والمنتج يفضل).
**Indexes:** `UNIQUE (slug)` (`API-08`)؛ `(status, category_id, published_at DESC)` (قائمة تصنيف بالأحدث)؛ `(status, price_from_piasters)` (ترتيب وفلتر السعر)؛ `(status, units_sold_30d DESC)` (best sellers)؛ `(status, in_stock)`؛ **GIN trigram على `search_text`** (بحث عربي بتسامح، من M-09).
**Lifecycle:** `draft` ← `published` (الخدمة بتفرض: Variant واحد على الأقل، وصورة `scale` واحدة على الأقل كـ In-scale إجباري، وسعر) ← `archived`. مفيش حذف لمنتج اتباع (`PROTECT` من `orders_orderitem`).
**Sensitive data:** مفيش.
**Written by / read by:** admin + `catalog.services` + signals / `API-05..09`، `API-04`.
**Migration:** M-08، والفهرس M-09.

### Table `catalog_variant` (T-18)
**Purpose:** تركيبة محددة (لون + مقاس) بسعر وSKU. ده اللي بيدخل السلة والطلب.
**Owned by:** `catalog` (Content).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `product_id` | bigint | لا | — | FK `CASCADE` | |
| `sku` | varchar(64) | لا | — | `UNIQUE` | |
| `color_id` | bigint | نعم | null | FK `OptionValue` `PROTECT`، `kind='color'` | |
| `size_id` | bigint | نعم | null | FK `OptionValue` `PROTECT`، `kind='size'` | |
| `price_piasters` | integer | لا | — | `>= 0` | |
| `compare_at_price_piasters` | integer | نعم | null | `> price_piasters` | السعر قبل الخصم (بيتعرض مشطوب بس لو حقيقي) |
| `weight_grams` | integer | نعم | null | `> 0` | |
| `is_active` | boolean | لا | true | | |
| `sort_order` | smallint | لا | 0 | | |

**Keys and relations:** `product_id` (`CASCADE`)، `color_id` و`size_id` (`PROTECT`).
**Indexes:** `UNIQUE (sku)`؛ `UNIQUE (product_id, color_id, size_id) NULLS NOT DISTINCT` (مفيش Variant مكرر حتى لو اللون أو المقاس فاضي)؛ `(product_id, is_active, sort_order)`.
**Lifecycle:** Content. عند إنشاء Variant بيتعمل له `InventoryItem` في نفس الـ transaction (مخزون أولي من Content). التعطيل `is_active` بدل الحذف لو اتباع. أي تغيير في السعر بيعيد حساب `catalog_product.price_from_piasters` (signal).
**Sensitive data:** مفيش.
**Written by / read by:** admin / `API-07..09`، `API-15`، `cart.pricing`.
**Migration:** M-08.

### Table `catalog_productmedia` (T-19)
**Purpose:** صور وفيديوهات المنتج، ومنها صور الـ In-scale اللي هي أساس الثقة.
**Owned by:** `catalog` (Content).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `product_id` | bigint | لا | — | FK `CASCADE` | |
| `variant_id` | bigint | نعم | null | FK `SET NULL` | لو الصورة لون معين |
| `kind` | varchar(16) | لا | — | `CHECK IN (close_up, on_hand, scale, packaging, video, other)` | |
| `file` | varchar(255) | لا | — | | مسار في bucket العام |
| `poster` | varchar(255) | نعم | null | `kind = 'video'` فقط | |
| `alt_ar` / `alt_en` | varchar(200) | لا | — / `''` | | نص بديل مطلوب (accessibility) |
| `width` / `height` | integer | لا | — | `> 0` | أبعاد الأصل (بتتحسب وقت الرفع) |
| `sort_order` | smallint | لا | 0 | | أصغر ترتيب = الصورة الأساسية |

**Keys and relations:** `product_id` (`CASCADE`)، `variant_id` (`SET NULL`).
**Indexes:** `(product_id, sort_order)` (معرض الصور).
**Lifecycle:** الرفع بيمر على `core.images` (فحص بالمحتوى، إزالة EXIF، تصغير). الحذف بيمسح الملف من R2 كمان (signal `post_delete`).
**Sensitive data:** مفيش (EXIF بتتشال).
**Written by / read by:** admin + `catalog.services` / `API-08`، `API-07` (الصورة الأساسية والـ hover).
**Migration:** M-08.

### Table `catalog_optionvalue` (T-20)
**Purpose:** قاموس قيم الألوان والمقاسات والخامات (علشان الفلاتر والـ facets تبقى قيم ثابتة مش نص حر).
**Owned by:** `catalog` (Content).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `kind` | varchar(16) | لا | — | `CHECK IN (color, size, material)` | |
| `code` | varchar(40) | لا | — | `^[a-z0-9-]+$` | مثل `gold` و`17` |
| `label_ar` / `label_en` | varchar(60) | لا | — / `''` | | |
| `hex` | char(7) | نعم | null | `^#[0-9a-fA-F]{6}$`، للألوان بس | |
| `sort_order` | smallint | لا | 0 | | |

**Keys and relations:** بيتشاور عليه من `catalog_variant` و`catalog_product` (`PROTECT`/`SET NULL`).
**Indexes:** `UNIQUE (kind, code)`، و`(kind, sort_order)` (facets).
**Lifecycle:** Content بيضيف. مفيش حذف لقيمة مستخدمة. **Sensitive data:** مفيش.
**Written by / read by:** admin / `API-07` (facets)، `API-08` (`options`).
**Migration:** M-08.

#### التطبيق `customers`

### Table `customers_customer` (T-21)
**Purpose:** العميل. **رقم الموبايل هو هويته** (`LD-03`)، وبيتعمل عند أول Checkout من غير session (`I-18`).
**Owned by:** `customers`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `phone` | varchar(16) | لا | — | `UNIQUE`، `^\+20[0-9]{10}$` | E.164 |
| `name` | varchar(80) | نعم | null | | بيتحط من أول طلب لو فاضي، ومبيتكتبش فوقه |
| `is_active` | boolean | لا | true | | |
| `marketing_opt_in` | boolean | لا | false | | موافقة صريحة على رسايل الـ marketing (`accepts_marketing`) |
| `marketing_opt_in_at` | timestamptz | نعم | null | | |
| `last_login_at` | timestamptz | نعم | null | | |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** بيتشاور عليه من الطلبات والعناوين والسلال والمفضلة (`PROTECT` في الطلبات، `CASCADE` في العناوين والمفضلة).
**Indexes:** `UNIQUE (phone)`.
**Lifecycle:** `get_or_create_by_phone` في الـ checkout أو الـ OTP. الـ `Customer` بيدعم `is_authenticated = True` عشان DRF (مش `AbstractBaseUser`، لأنه مفيهوش password). **حذف بيانات العميل** (قانون حماية البيانات الشخصية) مش مغطى هنا (`OQ-12`).
**Sensitive data:** `phone` و`name` بيانات شخصية: مش بتتطبع في اللوج (`core.logging` بيخفي)، وبتتخزن كـ snapshot في الطلب.
**Written by / read by:** `customers.services` / `API-22`، `API-28..31`.
**Migration:** M-10.

### Table `customers_address` (T-22)
**Purpose:** عناوين العميل المحفوظة (بتتستخدم في الـ checkout وإعادة الشراء).
**Owned by:** `customers`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `customer_id` | bigint | لا | — | FK `CASCADE` | |
| `governorate_id` | bigint | لا | — | FK `PROTECT` | |
| `area_id` | bigint | لا | — | FK `PROTECT` | |
| `street` | varchar(255) | لا | — | | الشارع والعمارة |
| `landmark` | varchar(150) | لا | — | | علامة مميزة (مطلوبة) |
| `notes` | varchar(255) | نعم | null | | |
| `is_default` | boolean | لا | false | | |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** `customer_id` (`CASCADE`)، `governorate_id` و`area_id` (`PROTECT`). الـ service بتتأكد إن `area` تابعة لـ `governorate`.
**Indexes:** `(customer_id, is_default DESC)`؛ `UNIQUE (customer_id) WHERE is_default` (عنوان افتراضي واحد).
**Lifecycle:** العميل بيضيف ويعدّل ويمسح. الطلب القديم مش بيتأثر (snapshot).
**Sensitive data:** `street` و`landmark` و`notes` بيانات شخصية: مش بتتسجل في `core_auditlog` ولا في اللوج.
**Written by / read by:** `customers.services` / `API-34..37`، `API-22` (`address_id`).
**Migration:** M-10.

### Table `customers_otpchallenge` (T-23)
**Purpose:** محاولة دخول بكود OTP.
**Owned by:** `customers`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `public_id` | uuid | لا | `gen_random_uuid()` | `UNIQUE` | هو `challenge_id` في الـ API (مش رقم تسلسلي) |
| `phone` | varchar(16) | لا | — | E.164 | |
| `code_hash` | char(64) | لا | — | | HMAC-SHA256 للكود بسر مشتق من `DJANGO_SECRET_KEY`. **الكود نفسه مش بيتخزن** |
| `status` | varchar(16) | لا | `pending` | `CHECK IN (pending, verified, expired, locked)` | |
| `attempts` | smallint | لا | 0 | `<= 5` | |
| `ip` | inet | نعم | null | | |
| `created_at` | timestamptz | لا | now() | | |
| `expires_at` | timestamptz | لا | now()+5min | | |
| `verified_at` | timestamptz | نعم | null | | |

**Keys and relations:** مفيش FK (بيتربط بالعميل بالرقم). **Indexes:** `UNIQUE (public_id)`؛ `(phone, created_at DESC)` (فحص مهلة إعادة الإرسال 60 ثانية)؛ `(expires_at)` (التنظيف).
**Lifecycle:** `pending` ← `verified` أو `expired` أو `locked` (بعد 5 محاولات). بيتمسح بعد 24 ساعة بـ `customers.tasks.purge_otp`.
**Sensitive data:** `code_hash` (مش الكود)، و`phone` و`ip`.
**Written by / read by:** `customers.otp` / `API-27`، `API-28`.
**Migration:** M-10.

### Table `customers_blockedphone` (T-24)
**Purpose:** أرقام محظورة من الطلب (حماية من الـ COD الوهمي، `I-07`).
**Owned by:** `customers` (Operator).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `phone` | varchar(16) | لا | — | `UNIQUE`، E.164 | |
| `reason` | varchar(255) | لا | — | | |
| `created_by_id` | integer | نعم | null | FK `auth_user` `SET NULL` | |
| `created_at` | timestamptz | لا | now() | | |

**Keys and relations:** `created_by_id` (`SET NULL`: حذف موظف ما يمسحش الحظر). **Indexes:** `UNIQUE (phone)` (فحص سريع في الـ checkout).
**Lifecycle:** Operator بيضيف (من COD queue أو شاشة العملاء) وبيشيل. كل إضافة بتتسجل في `core_auditlog`.
**Sensitive data:** `phone`. **Written by / read by:** `customers.services` / `API-22` (فحص).
**Migration:** M-10.

#### التطبيق `shipping`

### Table `shipping_shippingzone` (T-25)
**Purpose:** منطقة شحن بسعر ومدة موحّدين لمجموعة محافظات (القاهرة والجيزة، الإسكندرية...). **اتدمج فيها `ShippingRate`** (قسم 6.1).
**Owned by:** `shipping` (Owner).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `name_ar` / `name_en` | varchar(80) | لا | — / `''` | | |
| `price_piasters` | integer | لا | — | `>= 0` | سعر الشحن للعميل |
| `delivery_days_min` / `delivery_days_max` | smallint | لا | — | `min >= 0`، `min <= max` | |
| `free_shipping_threshold_piasters` | integer | نعم | null | `>= 0` | لو `null` بيستخدم الحد العام من `StoreSettings` |
| `is_active` | boolean | لا | true | | |
| `sort_order` | smallint | لا | 0 | | |

**Keys and relations:** بيتشاور عليه من `shipping_shippingzonegovernorate` (`CASCADE`). **Indexes:** `(is_active, sort_order)`.
**Lifecycle:** Owner بيضبطها (بيتعمل أول ما تجهز المتجر). **Sensitive data:** مفيش.
**Written by / read by:** admin / `shipping.services.estimate` (`API-20`، `API-14`، `API-22`).
**Migration:** M-17.

### Table `shipping_shippingzonegovernorate` (T-26)
**Purpose:** ربط المحافظة بمنطقة شحن واحدة بالظبط (`I-16`).
**Owned by:** `shipping` (Owner).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `zone_id` | bigint | لا | — | FK `CASCADE` | |
| `governorate_id` | bigint | لا | — | FK `PROTECT`، `UNIQUE` | |

**Keys and relations:** `zone_id` (`CASCADE`)، `governorate_id` (`PROTECT`). **Indexes:** `UNIQUE (governorate_id)` (المحافظة في منطقة واحدة، وبيخدم البحث عن سعر الشحن).
**Lifecycle:** Owner. محافظة من غير صف هنا = **مش مخدومة** (`SHIPPING_UNAVAILABLE`، و`is_served = false` في `API-11`). **Sensitive data:** مفيش.
**Written by / read by:** admin / `API-11`، `API-20`.
**Migration:** M-17.

### Table `shipping_shipment` (T-27)
**Purpose:** شحنة طلب عند الكورير.
**Owned by:** `shipping`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `order_id` | bigint | لا | — | FK `"orders.Order"` `PROTECT` (lazy، `R2`) | |
| `courier` | varchar(16) | لا | — | `CHECK IN (bosta, manual, fake)` | |
| `status` | varchar(24) | لا | `pending_creation` | `CHECK IN (قيم shipment_status)` | |
| `external_id` | varchar(64) | لا | `''` | | معرّف التسليم عند الكورير |
| `tracking_number` | varchar(64) | لا | `''` | | |
| `tracking_url` | varchar(255) | لا | `''` | | |
| `cod_amount_piasters` | integer | لا | 0 | `>= 0` | المبلغ المطلوب تحصيله (صفر لو مدفوع) |
| `cod_settled` | boolean | لا | false | | الكورير حوّل فلوس COD |
| `cod_settled_at` | timestamptz | نعم | null | | |
| `last_synced_at` | timestamptz | نعم | null | | آخر polling |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** `order_id` (`PROTECT`).
**Indexes:** `UNIQUE (order_id) WHERE status NOT IN ('cancelled','returned')` (`I-11`)؛ `UNIQUE (courier, tracking_number) WHERE tracking_number <> ''`؛ `(status, updated_at) WHERE status NOT IN ('delivered','returned','cancelled')` (polling الشحنات النشطة)؛ `(order_id)`.
**Lifecycle:** `pending_creation` بيتعمل لما الأدمن يضغط "إنشاء شحنة"، وبعدها الحالات من webhook Bosta أو الـ polling (`6.3`). `cod_settled` بيتحدّث يدويًا أو من تقرير الكورير.
**Sensitive data:** مفيش (بيانات المستلم بتتبعت للكورير وقت الإنشاء من الطلب ومبتتخزنش هنا).
**Written by / read by:** `shipping.services` / `ADM-03`، `API-23`، `API-26`.
**Migration:** M-17.

### Table `shipping_shipmentevent` (T-28)
**Purpose:** سجل لا يتعدل بكل تغيّر حالة للشحنة (الخام والداخلي).
**Owned by:** `shipping`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `shipment_id` | bigint | لا | — | FK `CASCADE` | |
| `external_status` | varchar(64) | لا | — | | الحالة الخام عند الكورير |
| `external_code` | integer | نعم | null | | كود الحالة (Bosta `state`) |
| `internal_status` | varchar(24) | لا | — | `CHECK IN (قيم shipment_status)` | بعد الترجمة في `status_map.py` |
| `occurred_at` | timestamptz | لا | — | | |
| `source` | varchar(16) | لا | — | `CHECK IN (webhook, poll, manual)` | |
| `payload` | jsonb | لا | `{}` | | |
| `created_at` | timestamptz | لا | now() | | |

**Keys and relations:** `shipment_id` (`CASCADE`). **Indexes:** `UNIQUE (shipment_id, external_status, occurred_at)` (نفس الحدث ما يتسجلش مرتين من webhook وpolling)؛ `(shipment_id, occurred_at)` (الـ timeline).
**Lifecycle:** insert فقط (`I-15`). **Sensitive data:** `payload` ممكن فيه اسم/رقم المستلم من الكورير، فبيتقص لأهم الحقول.
**Written by / read by:** `shipping.services.apply_status` / `API-23`، `API-26` (timeline).
**Migration:** M-17.

#### التطبيق `payments`

### Table `payments_payment` (T-29)
**Purpose:** دفعة طلب (طلب ممكن ليه أكتر من دفعة لو العميل بدّل الطريقة).
**Owned by:** `payments`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `order_id` | bigint | لا | — | FK `"orders.Order"` `PROTECT` (lazy، `R2`) | |
| `method` | varchar(24) | لا | — | `CHECK IN (قيم payment_method)` | |
| `provider` | varchar(16) | لا | — | `CHECK IN (paymob, manual, cod, fake)` | |
| `amount_piasters` | integer | لا | — | `> 0` | `I-09` |
| `status` | varchar(24) | لا | `pending` | `CHECK IN (قيم payment_status)` | |
| `provider_order_id` | varchar(64) | لا | `''` | | معرّف الـ intention/الطلب عند المزود |
| `reference` | varchar(128) | لا | `''` | | معرّف المعاملة الناجحة (Paymob `obj.id`) |
| `refunded_amount_piasters` | integer | لا | 0 | `0 <= x <= amount_piasters` | |
| `paid_at` | timestamptz | نعم | null | | |
| `expires_at` | timestamptz | نعم | null | | بتتحسب من `StoreSettings` وقت الإنشاء |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** `order_id` (`PROTECT`).
**Indexes:** `(order_id)`؛ `UNIQUE (provider, reference) WHERE reference <> ''` (نفس المعاملة ما تتسجلش على دفعتين)؛ `(status, expires_at) WHERE status = 'pending' AND expires_at IS NOT NULL` (مهمة انتهاء الدفع والـ Reconciliation).
**Lifecycle:** بتتعمل في الـ checkout (`pending`). أونلاين: `paid` بـ webhook، `failed` عند الانتهاء. COD: `pending` لحد `order.delivered`. InstaPay: `paid` لما الـ Operator يوافق على الإيصال.
**Sensitive data:** مفيش بيانات كارت أبدًا (Hosted Checkout)، المعرّفات فقط.
**Written by / read by:** `payments.services` / `API-23`، شاشة P-26.
**Migration:** M-18.

### Table `payments_paymentattempt` (T-30)
**Purpose:** كل محاولة دفع أونلاين على دفعة (العميل ممكن يحاول أكتر من مرة).
**Owned by:** `payments`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `payment_id` | bigint | لا | — | FK `CASCADE` | |
| `status` | varchar(16) | لا | `created` | `CHECK IN (created, succeeded, failed, expired)` | |
| `provider_intention_id` | varchar(64) | لا | `''` | | `id` من رد Intention API |
| `provider_order_id` | varchar(64) | لا | `''` | | `intention_order_id` |
| `transaction_id` | varchar(64) | لا | `''` | | Paymob `obj.id` لما النتيجة توصل |
| `failure_code` | varchar(64) | لا | `''` | | |
| `failure_message` | varchar(255) | لا | `''` | | |
| `created_at` | timestamptz | لا | now() | | |
| `finished_at` | timestamptz | نعم | null | | |

**Keys and relations:** `payment_id` (`CASCADE`). **Indexes:** `(payment_id, created_at)`؛ `(transaction_id) WHERE transaction_id <> ''` (مطابقة الـ webhook).
**Lifecycle:** صف جديد في كل `API-24`. الـ `client_secret` مش بيتخزن (بيتستخدم مرة لبناء رابط الدفع). **Sensitive data:** مفيش.
**Written by / read by:** `payments.services.start_payment`، الـ webhook / P-26.
**Migration:** M-18.

### Table `payments_transferproof` (T-31)
**Purpose:** إيصال تحويل InstaPay اليدوي اللي العميل بيرفعه، ومراجعة الـ Operator له.
**Owned by:** `payments` (العميل بيرفع، Operator بيراجع).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `payment_id` | bigint | لا | — | FK `CASCADE` | |
| `image` | varchar(255) | نعم | null | | مسار في bucket **الخاص** |
| `reference` | varchar(64) | لا | `''` | | رقم العملية لو العميل كتبه |
| `status` | varchar(16) | لا | `submitted` | `CHECK IN (submitted, approved, rejected)` | |
| `rejection_reason` | varchar(255) | لا | `''` | | |
| `reviewed_by_id` | integer | نعم | null | FK `auth_user` `SET NULL` | |
| `reviewed_at` | timestamptz | نعم | null | | |
| `created_at` | timestamptz | لا | now() | | |

**Keys and relations:** `payment_id` (`CASCADE`)، `reviewed_by_id` (`SET NULL`). قيد: `CHECK (image IS NOT NULL OR reference <> '')`.
**Indexes:** `(status, created_at) WHERE status = 'submitted'` (قائمة المراجعة في P-26)؛ `(payment_id)`.
**Lifecycle:** `submitted` ← `approved` (الدفعة `paid` والطلب `confirmed`) أو `rejected` (العميل بيرفع إيصال جديد = صف جديد). الاحتفاظ 12 شهر *(افتراض)* وبعدها job بتمسح الصورة.
**Sensitive data:** الصورة فيها اسم وحساب العميل. بتتحفظ في bucket خاص، وبتتعرض بـ signed URL لمدة 10 دقائق للـ Operator بس، وبعد المسح بيتفضل الصف.
**Written by / read by:** `payments.services.record_transfer_proof` (`API-25`)، `review_transfer_proof` (P-26) / P-26.
**Migration:** M-18.


#### التطبيق `inventory`

### Table `inventory_inventoryitem` (T-32)
**Purpose:** المخزون الحالي لكل Variant: الموجود والمحجوز. المتاح بيتحسب (`on_hand − reserved`).
**Owned by:** `inventory` (الكتابة من `inventory.services` بس).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `variant_id` | bigint | لا | — | FK `CASCADE`، `UNIQUE` | صف واحد لكل Variant |
| `on_hand` | integer | لا | 0 | `>= 0` | الموجود فعليًا |
| `reserved` | integer | لا | 0 | `>= 0`، `<= on_hand` | المحجوز لطلبات لسه ما اتشحنتش (`I-02`) |
| `low_stock_threshold` | smallint | نعم | null | `>= 0` | لو `null` بيستخدم `StoreSettings.low_stock_threshold` |
| `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** `variant_id` (`CASCADE`: المخزون ملوش معنى من غير الـ Variant، والـ Variant اللي اتباع ما بيتمسحش أصلًا بسبب `PROTECT` من بنود الطلبات).
**Indexes:** `UNIQUE (variant_id)` (الحجز: `SELECT ... FOR UPDATE` بالـ variant)؛ فهرس تعبير `((on_hand - reserved))` (شاشة المخزون المنخفض P-29).
**Lifecycle:** بيتعمل مع الـ Variant. كل تغيير بيتم في `inventory.services` ومعاه صف `StockMovement` في نفس الـ transaction. الحجز بيقفل الصفوف بـ `select_for_update` **مرتبة بـ `variant_id`** عشان طلبين متعاكسين الترتيب ما يعملوش deadlock.
**Sensitive data:** مفيش.
**Written by / read by:** `inventory.services` / `cart.selectors` (التوفر)، `API-07..09` (`in_stock`)، P-29.
**Migration:** M-11.

### Table `inventory_stockmovement` (T-33)
**Purpose:** سجل لا يتعدل بكل حركة مخزون (`I-15`).
**Owned by:** `inventory`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `item_id` | bigint | لا | — | FK `PROTECT` | |
| `reason` | varchar(16) | لا | — | `CHECK IN (reserve, release, ship, adjust)` | |
| `on_hand_delta` | integer | لا | 0 | | |
| `reserved_delta` | integer | لا | 0 | | |
| `reference_type` | varchar(16) | لا | — | `CHECK IN (order, return, manual, initial)` | |
| `reference_id` | varchar(64) | لا | `''` | | رقم الطلب أو رقم المرتجع |
| `note` | varchar(255) | لا | `''` | | سبب التعديل اليدوي (مطلوب في `adjust` اليدوي) |
| `actor_id` | integer | نعم | null | | `auth_user.id` (بدون FK) |
| `created_at` | timestamptz | لا | now() | | |

**Constraints:** `reserve`: `on_hand_delta = 0` و`reserved_delta > 0`. `release`: `on_hand_delta = 0` و`reserved_delta < 0`. `ship`: الاتنين سالبين ومتساويين. `adjust`: `reserved_delta = 0`.
**Keys and relations:** `item_id` (`PROTECT`). **Indexes:** `(item_id, created_at DESC)` (تاريخ مخزون Variant)؛ `(reference_type, reference_id)` (كل حركات طلب).
**Lifecycle:** insert فقط. `save()` على صف موجود بيرفع خطأ، و`ModelAdmin` للقراءة بس. **Sensitive data:** مفيش.
**Written by / read by:** `inventory.services` / P-29.
**Migration:** M-11.

#### التطبيق `promotions`

### Table `promotions_coupon` (T-34)
**Purpose:** كوبون خصم بكود (عادي، أو مكافأة ولاء، أو كود إحالة).
**Owned by:** `promotions` (Owner، و`loyalty` عن طريق `promotions.services.create_reward_coupon`).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `code` | varchar(32) | لا | — | `UNIQUE` على `UPPER(code)` | بيتخزن حروف كبيرة |
| `kind` | varchar(8) | لا | — | `CHECK IN (percent, fixed)` | |
| `value` | integer | لا | — | `percent`: `1..100`، `fixed`: `> 0` (قروش) | |
| `max_discount_piasters` | integer | نعم | null | `> 0` | سقف الخصم لو `percent` |
| `min_order_piasters` | integer | لا | 0 | `>= 0` | الحد الأدنى للمجموع الفرعي |
| `usage_limit_total` | integer | نعم | null | `> 0` | |
| `usage_limit_per_phone` | smallint | لا | 1 | `> 0` | |
| `used_count` | integer | لا | 0 | `>= 0` | عدّاد مخزّن (denormalized) بيتحدّث بـ `select_for_update` |
| `customer_id` | bigint | نعم | null | FK `PROTECT` | لو الكوبون لعميل بعينه (مكافأة) |
| `source` | varchar(16) | لا | `manual` | `CHECK IN (manual, reward, referral)` | |
| `starts_at` / `expires_at` | timestamptz | نعم | null | | |
| `is_active` | boolean | لا | true | | |
| `created_at` | timestamptz | لا | now() | | |

**Keys and relations:** `customer_id` (`PROTECT`). **Indexes:** `UNIQUE (UPPER(code))` (`API-18`: البحث بالكود)؛ `(is_active, expires_at)`.
**Lifecycle:** Owner بينشئ. المكافآت والإحالات بتتولد من `loyalty`. الكوبون المنتهي بيفضل (للتقارير). `percent` بيتطبق على المجموع الفرعي بعد خصم الـ bundles وقبل الشحن ورسوم الهدية.
**Sensitive data:** مفيش.
**Written by / read by:** `promotions.services` / `API-18`، `cart.pricing`، P-31.
**Migration:** M-14.

### Table `promotions_couponredemption` (T-35)
**Purpose:** استخدام كوبون في طلب (لحد الاستخدام لكل رقم، `I-13`).
**Owned by:** `promotions`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `coupon_id` | bigint | لا | — | FK `PROTECT` | |
| `order_id` | bigint | لا | — | FK `"orders.Order"` `PROTECT` (lazy) | |
| `phone` | varchar(16) | لا | — | E.164 | |
| `discount_piasters` | integer | لا | — | `> 0` | |
| `created_at` | timestamptz | لا | now() | | |
| `released_at` | timestamptz | نعم | null | | لو الطلب اتلغى، الاستخدام بيتحرر |

**Keys and relations:** `coupon_id` و`order_id` (`PROTECT`). **Indexes:** `UNIQUE (coupon_id, order_id)`؛ `(coupon_id, phone) WHERE released_at IS NULL` (عدّ استخدامات الرقم).
**Lifecycle:** بيتعمل في الـ checkout داخل نفس الـ transaction (بعد `select_for_update` على الكوبون). بيتحرر (`released_at`) عند `order.cancelled`. **Sensitive data:** `phone`.
**Written by / read by:** `promotions.services.redeem` (من checkout) / `loyalty.handlers` (الإحالات).
**Migration:** M-14.

### Table `promotions_promotion` (T-36)
**Purpose:** حملة شحن مجاني مؤقتة (عرض تلقائي من غير كود).
**Owned by:** `promotions` (Owner).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `kind` | varchar(24) | لا | `free_shipping` | `CHECK IN (free_shipping)` | نوع واحد حاليًا |
| `name` | varchar(100) | لا | — | | |
| `threshold_piasters` | integer | لا | — | `>= 0` | الحد اللي فوقه الشحن مجاني |
| `starts_at` / `ends_at` | timestamptz | لا | — | `ends_at > starts_at` | |
| `is_active` | boolean | لا | true | | |

**Keys and relations:** مفيش FK. **Indexes:** `(is_active, starts_at, ends_at)`.
**Lifecycle:** Owner. **القاعدة:** حد الشحن المجاني الفعلي = **أقل** قيمة بين: حد منطقة الشحن، والحد العام في `StoreSettings`، وأي حملة نشطة. **Sensitive data:** مفيش.
**Written by / read by:** admin / `promotions.services.free_shipping_threshold`.
**Migration:** M-14.

### Table `promotions_bundlerule` (T-37)
**Purpose:** قاعدة "اشتري N والأخيرة بخصم" (مثال: اشتري 3 والتالتة 50%). الـ module `bundles`.
**Owned by:** `promotions` (Owner).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `name_ar` / `name_en` | varchar(100) | لا | — / `''` | | |
| `category_id` | bigint | نعم | null | FK `CASCADE` | نطاق القاعدة |
| `collection_id` | bigint | نعم | null | FK `CASCADE` | |
| `trigger_quantity` | smallint | لا | — | `>= 2` | حجم المجموعة (N) |
| `discount_percent` | smallint | لا | — | `BETWEEN 1 AND 100` | بيتطبق على **أرخص** قطعة في كل مجموعة كاملة |
| `starts_at` / `ends_at` | timestamptz | نعم | null | | |
| `is_active` | boolean | لا | true | | |

**Constraints:** `CHECK (category_id IS NULL OR collection_id IS NULL)` (نطاق واحد؛ الاتنين null = كل المنتجات). **Keys and relations:** `category_id` و`collection_id` (`CASCADE`: القاعدة ملهاش معنى من غير نطاقها). **Indexes:** `(is_active)`.
**Lifecycle:** Owner. بتتفعّل بس لو `modules.bundles`. **Sensitive data:** مفيش.
**Written by / read by:** admin / `cart.pricing`.
**Migration:** M-14.

#### التطبيق `gifting`

### Table `gifting_giftbox` (T-38)
**Purpose:** علبة هدية بسعر ومخزون. صف واحد منها `is_lite` هو "التغليف البسيط" (Gift Lite).
**Owned by:** `gifting` (Owner).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `title_ar` / `title_en` | varchar(100) | لا | — / `''` | | |
| `image` | varchar(255) | نعم | null | | |
| `fee_piasters` | integer | لا | 0 | `>= 0` | |
| `stock` | integer | نعم | null | `>= 0` | `null` = غير محدود (التغليف البسيط) |
| `is_lite` | boolean | لا | false | `UNIQUE WHERE is_lite` | صف واحد بس |
| `is_active` | boolean | لا | true | | |
| `sort_order` | smallint | لا | 0 | | |

**Keys and relations:** بيتشاور عليه من `cart_cart` و`gifting_ordergift` (`PROTECT`/`SET NULL`). **Indexes:** `UNIQUE (is_lite) WHERE is_lite`؛ `(is_active, sort_order)`.
**Lifecycle:** Owner. `stock` بيتخصم في الـ checkout بـ `select_for_update` (`GIFT_UNAVAILABLE` لو خلص). **Sensitive data:** مفيش.
**Written by / read by:** `gifting.services` / `API-46`، `API-21`، `API-22`.
**Migration:** M-15.

### Table `gifting_giftcard` (T-39)
**Purpose:** كارت إهداء (تصميم) بسعر اختياري.
**Owned by:** `gifting` (Owner).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `title_ar` / `title_en` | varchar(100) | لا | — / `''` | | |
| `image` | varchar(255) | نعم | null | | |
| `fee_piasters` | integer | لا | 0 | `>= 0` | |
| `is_active` | boolean | لا | true | | |
| `sort_order` | smallint | لا | 0 | | |

**Keys and relations:** مفيش FK. **Indexes:** `(is_active, sort_order)`. **Lifecycle:** Owner. **Sensitive data:** مفيش.
**Written by / read by:** admin / `API-46`.
**Migration:** M-15.

### Table `gifting_ordergift` (T-40)
**Purpose:** اختيارات الهدية في طلب (علبة، كارت، رسالة، مستلم، ميعاد) كـ snapshot.
**Owned by:** `gifting` (بتتكتب من `orders.services.checkout` عن طريق `gifting.services.attach_gift`).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `order_id` | bigint | لا | — | FK `"orders.Order"` `PROTECT` (lazy)، `UNIQUE` | هدية واحدة لكل طلب (`I-20`) |
| `box_id` | bigint | نعم | null | FK `PROTECT` | |
| `card_id` | bigint | نعم | null | FK `PROTECT` | |
| `box_fee_piasters` / `card_fee_piasters` | integer | لا | 0 | `>= 0` | سعر وقت الطلب |
| `message` | varchar(200) | لا | `''` | | رسالة الكارت |
| `hide_price` | boolean | لا | true | | بيخفي السعر من فاتورة التجهيز |
| `recipient_name` | varchar(80) | لا | `''` | | |
| `delivery_date` | date | نعم | null | | ميعاد التسليم المطلوب |
| `created_at` | timestamptz | لا | now() | | |

**Keys and relations:** `order_id` (`PROTECT` + lazy `R2`)، `box_id` و`card_id` (`PROTECT`). **Indexes:** `UNIQUE (order_id)`.
**Lifecycle:** insert في الـ checkout (لو السلة فيها هدية). مفيش تعديل بعد كده. **Sensitive data:** `message` و`recipient_name` شخصية، بتتطبع على كارت التجهيز بس، ومش بتتسجل في اللوج.
**Written by / read by:** `gifting.services.attach_gift` / `OrderView.gift`، كارت التجهيز.
**Migration:** M-15.

### Table `gifting_quizrule` (T-41)
**Purpose:** قاعدة اقتراح في Gift Finder (لمين + ميزانية + مناسبة ← منتجات).
**Owned by:** `gifting` (Owner).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `recipient` | varchar(16) | لا | `''` | `'' أو قيمة من gift_recipient` | فاضي = أي حد |
| `occasion` | varchar(16) | لا | `''` | `'' أو قيمة من gift_occasion` | |
| `budget_min_piasters` | integer | لا | 0 | `>= 0` | |
| `budget_max_piasters` | integer | نعم | null | `>= budget_min` | |
| `category_id` | bigint | نعم | null | FK `SET NULL` | |
| `collection_id` | bigint | نعم | null | FK `SET NULL` | |
| `priority` | smallint | لا | 0 | | الأعلى بيتقدّم |
| `is_active` | boolean | لا | true | | |

**Keys and relations:** `category_id` و`collection_id` (`SET NULL`: القاعدة تفضل وتتجاهل الفلتر المحذوف). **Indexes:** `(is_active, priority DESC)`.
**Lifecycle:** Owner. بتتقيّم في `gifting/quiz.py` (دالة خالصة). **Sensitive data:** مفيش.
**Written by / read by:** admin / `API-48`.
**Migration:** M-15.

#### التطبيق `cart`

### Table `cart_cart` (T-42)
**Purpose:** السلة، لزائر (بـ token) أو لعميل. اختيارات الهدية على السلة نفسها.
**Owned by:** `cart`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `token` | uuid | لا | `gen_random_uuid()` | `UNIQUE` | هو `sf_cart` |
| `customer_id` | bigint | نعم | null | FK `SET NULL` | بيتحط عند الدخول (`customer.logged_in`) |
| `status` | varchar(16) | لا | `active` | `CHECK IN (active, converted, expired)` | |
| `coupon_id` | bigint | نعم | null | FK `SET NULL` | |
| `gift_enabled` | boolean | لا | false | | |
| `gift_box_id` / `gift_card_id` | bigint | نعم | null | FK `SET NULL` | |
| `gift_message` | varchar(200) | لا | `''` | | |
| `gift_hide_price` | boolean | لا | true | | |
| `gift_recipient_name` | varchar(80) | لا | `''` | | |
| `gift_delivery_date` | date | نعم | null | | |
| `last_activity_at` | timestamptz | لا | now() | | |
| `recovery_sent_at` | timestamptz | نعم | null | | آخر تذكير سلة متروكة |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** `customer_id` و`coupon_id` و`gift_*_id` كلها `SET NULL` (حذف كوبون أو علبة ما يمسحش سلة).
**Indexes:** `UNIQUE (token)` (كل طلب بـ `X-Cart-Token`)؛ `UNIQUE (customer_id) WHERE status = 'active' AND customer_id IS NOT NULL` (`I-19`)؛ `(status, last_activity_at)` (الانتهاء والاسترجاع).
**Lifecycle:** بيتعمل في `API-13`. بيتحول `converted` في الـ checkout (نفس الـ transaction). بيتحول `expired` بعد 30 يوم بدون نشاط (`cart.tasks.expire_carts`)، وبيتمسح بعد 30 يوم تانيين.
**Sensitive data:** مفيش (الهدية فيها اسم مستلم بس، وبتتمسح مع السلة). **ملاحظة:** استرجاع السلة المتروكة يشتغل **للعملاء المسجّلين فقط** لأن مفيش endpoint بيحفظ الموبايل قبل الـ checkout (`OQ-13`).
**Written by / read by:** `cart.services` / `API-13..21`، `API-22`.
**Migration:** M-16.

### Table `cart_cartitem` (T-43)
**Purpose:** بند في السلة.
**Owned by:** `cart`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `cart_id` | bigint | لا | — | FK `CASCADE` | |
| `variant_id` | bigint | لا | — | FK `PROTECT` | |
| `quantity` | smallint | لا | 1 | `BETWEEN 1 AND 50` | الحد الفعلي `max_quantity_per_item` من الإعدادات |
| `unit_price_at_add_piasters` | integer | لا | — | `>= 0` | سعر وقت الإضافة، لتحذير `PRICE_CHANGED` فقط (السعر الفعلي بيتجاب من الـ Variant) |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** `cart_id` (`CASCADE`)، `variant_id` (`PROTECT`). **Indexes:** `UNIQUE (cart_id, variant_id)` (إضافة نفس الـ Variant بتزوّد الكمية)؛ `(variant_id)`.
**Lifecycle:** العميل بيضيف ويعدّل ويحذف. بيتمسح مع السلة. **Sensitive data:** مفيش.
**Written by / read by:** `cart.services` / `CartView`.
**Migration:** M-16.

#### التطبيق `orders`

### Table `orders_order` (T-44)
**Purpose:** الطلب. بيحتفظ بنسخة (snapshot) من بيانات العميل والعنوان والأسعار وقت الشراء (`I-14`).
**Owned by:** `orders` (الكتابة من `orders.services` بس؛ الحالة من `transition()` بس).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `number` | varchar(32) | لا | — | `UNIQUE` | `{prefix}-{sequence}` من `numbering.py` |
| `customer_id` | bigint | لا | — | FK `PROTECT` | `I-18` |
| `status` | varchar(24) | لا | — | `CHECK IN (قيم order_status)` | |
| `customer_name` | varchar(80) | لا | — | | snapshot |
| `customer_phone` | varchar(16) | لا | — | E.164 | snapshot |
| `ship_governorate_id` / `ship_area_id` | bigint | لا | — | FK `PROTECT` | للتقارير (RTO لكل محافظة) |
| `ship_governorate_name` / `ship_city_name` / `ship_area_name` | varchar(100) | لا | — | | snapshot بالعربي |
| `ship_street` | varchar(255) | لا | — | | snapshot |
| `ship_landmark` | varchar(150) | لا | — | | snapshot |
| `ship_notes` | varchar(255) | لا | `''` | | snapshot |
| `subtotal_piasters` | integer | لا | — | `>= 0` | |
| `discount_piasters` | integer | لا | 0 | `>= 0` | كوبون + bundles |
| `shipping_piasters` | integer | لا | 0 | `>= 0` | |
| `gift_fee_piasters` | integer | لا | 0 | `>= 0` | |
| `payment_adjustment_piasters` | integer | لا | 0 | | سالب = خصم دفع مسبق |
| `total_piasters` | integer | لا | — | `>= 0`، `= subtotal − discount + shipping + gift_fee + adjustment` | `I-04` |
| `coupon_code` | varchar(32) | لا | `''` | | snapshot |
| `payment_method` | varchar(24) | لا | — | `CHECK IN (قيم payment_method)` | **denormalized** من الدفعة، لعرض القوائم من غير join |
| `notes` | varchar(255) | لا | `''` | | ملاحظات العميل |
| `accepts_marketing` | boolean | لا | false | | |
| `utm_source` / `utm_medium` / `utm_campaign` | varchar(100) | لا | `''` | | مصدر الطلب للتقارير |
| `needs_attention` | boolean | لا | false | | COD متأخر أو طلب تعديل عنوان |
| `attention_reason` | varchar(24) | لا | `''` | `'' أو stale_cod أو address_edit` | |
| `confirmed_at` / `shipped_at` / `delivered_at` / `cancelled_at` | timestamptz | نعم | null | | |
| `cancel_reason` | varchar(255) | لا | `''` | | |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** `customer_id`، `ship_governorate_id`، `ship_area_id` كلهم `PROTECT` (عميل أو محافظة ما يتمسحوش وفيه طلبات).
**Indexes:** `UNIQUE (number)` (التتبع والروابط)؛ `(customer_id, created_at DESC)` (`API-32`)؛ `(status, created_at DESC)` (الأدمن)؛ `(created_at DESC) WHERE status = 'awaiting_confirmation'` (COD queue)؛ `(ship_governorate_id, status)` (تقرير RTO)؛ `(status, created_at) WHERE status = 'awaiting_payment'` (مهمة الانتهاء).
**Lifecycle:** بيتعمل في `checkout`. الحالة بتتغير بـ `transition()` بس (`6.3`). الحذف **ممنوع** (الأدمن بدون صلاحية حذف)؛ الإلغاء حالة مش مسح.
**Sensitive data:** `customer_name` و`customer_phone` و`ship_*`: مش بتتسجل في اللوج ولا في `core_auditlog`، وبتتعرض للعميل (`phone_masked` للـ signed link).
**Written by / read by:** `orders.services` / `API-22..26`، `API-32`، `API-33`، P-23، P-24، `analytics`.
**Migration:** M-12، والـ sequence في M-13.


### Table `orders_orderitem` (T-45)
**Purpose:** بند في الطلب بنسخة (snapshot) من العنوان والسعر، عشان تغيير المنتج بعد كده ما يغيّرش طلب قديم.
**Owned by:** `orders`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `order_id` | bigint | لا | — | FK `CASCADE` | |
| `variant_id` | bigint | لا | — | FK `PROTECT` | |
| `product_title` | varchar(150) | لا | — | | snapshot (عربي) |
| `variant_label` | varchar(100) | لا | `''` | | مثل "ذهبي، 17" |
| `sku` | varchar(64) | لا | — | | |
| `image` | varchar(255) | لا | `''` | | مسار الصورة الأساسية وقت الطلب |
| `unit_price_piasters` | integer | لا | — | `>= 0` | `I-14` |
| `quantity` | smallint | لا | — | `> 0` | |
| `discount_piasters` | integer | لا | 0 | `>= 0` | حصة البند من خصم الـ bundles |
| `line_total_piasters` | integer | لا | — | `= unit_price × quantity − discount` | |

**Keys and relations:** `order_id` (`CASCADE`، الطلب نفسه مش بيتمسح)، `variant_id` (`PROTECT`: Variant اتباع ما يتمسحش، بيتأرشف).
**Indexes:** `(order_id)`؛ `(variant_id)` (تقارير الـ best sellers وفحص "اتباع قبل كده").
**Lifecycle:** insert في الـ checkout بس. مفيش تعديل أو حذف. **Sensitive data:** مفيش.
**Written by / read by:** `orders.services.checkout` / `OrderView`، `reviews` (البند اللي بيتقيّم)، `analytics`.
**Migration:** M-12.

### Table `orders_orderstatusevent` (T-46)
**Purpose:** تاريخ حالات الطلب (الـ Timeline في P-09 وP-10 وP-19، ومرجع الأدمن).
**Owned by:** `orders` (بيتكتب من `transition()` بس).

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `order_id` | bigint | لا | — | FK `CASCADE` | |
| `from_status` | varchar(24) | نعم | null | | `null` لأول صف |
| `to_status` | varchar(24) | لا | — | | |
| `actor_type` | varchar(16) | لا | — | `CHECK IN (system, admin, customer)` | |
| `actor_label` | varchar(150) | لا | `''` | | |
| `reason` | varchar(255) | لا | `''` | | |
| `created_at` | timestamptz | لا | now() | | |

**Keys and relations:** `order_id` (`CASCADE`). **Indexes:** `(order_id, created_at)`.
**Lifecycle:** insert فقط (`I-05`، `I-15`). **Sensitive data:** مفيش.
**Written by / read by:** `orders.services.transitions` / `OrderView.timeline`، `TrackView.timeline`.
**Migration:** M-12.

### Table `orders_returnrequest` (T-47)
**Purpose:** طلب استرجاع أو استبدال من العميل ومسار قرار الأدمن.
**Owned by:** `orders`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `order_id` | bigint | لا | — | FK `PROTECT` | |
| `customer_id` | bigint | لا | — | FK `PROTECT` | |
| `type` | varchar(16) | لا | — | `CHECK IN (exchange, refund)` | |
| `status` | varchar(16) | لا | `requested` | `CHECK IN (requested, approved, rejected, received, completed)` | |
| `reason_code` | varchar(24) | لا | — | `CHECK IN (wrong_size, defect, not_as_described, changed_mind, other)` | |
| `reason_note` | varchar(500) | لا | `''` | | |
| `decision_note` | varchar(255) | لا | `''` | | سبب الرفض أو ملاحظة القبول |
| `decided_by_id` | integer | نعم | null | FK `auth_user` `SET NULL` | |
| `decided_at` | timestamptz | نعم | null | | |
| `created_at` / `updated_at` | timestamptz | لا | now() | | |

**Keys and relations:** `order_id` و`customer_id` (`PROTECT`). **Indexes:** `(status, created_at)` (شاشة P-27)؛ `(order_id)`.
**Lifecycle:** `requested` ← `approved` ← `received` ← `completed`، أو `requested` ← `rejected` (`6.3`). بيتمنع الطلب خارج مدة `return_window_days` (`RETURN_WINDOW_CLOSED`). حدث `return.requested` بيتبعت للأدمن.
**Sensitive data:** `reason_note` نص حر من العميل، بيتعرض للأدمن بس.
**Written by / read by:** `orders.services.returns` / `API-38`، P-27.
**Migration:** M-12.

### Table `orders_returnrequestitem` (T-48)
**Purpose:** بنود طلب الاسترجاع (كل بند وكميته).
**Owned by:** `orders`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `request_id` | bigint | لا | — | FK `CASCADE` | |
| `order_item_id` | bigint | لا | — | FK `PROTECT` | |
| `quantity` | smallint | لا | — | `> 0` | |

**Keys and relations:** `request_id` (`CASCADE`)، `order_item_id` (`PROTECT`). **Indexes:** `UNIQUE (request_id, order_item_id)`.
**Lifecycle:** insert مع الطلب. **القاعدة (`I-21`):** `quantity` ≤ كمية البند − مجموع الكميات في طلبات استرجاع تانية مش مرفوضة (فحص في الـ service جوه `select_for_update` على البند). **Sensitive data:** مفيش.
**Written by / read by:** `orders.services.returns` / `ReturnView`، P-27.
**Migration:** M-12.

#### التطبيق `reviews`

### Table `reviews_review` (T-49)
**Purpose:** تقييم بند اتسلّم، بنص وصور، بيدخل مراجعة قبل النشر.
**Owned by:** `reviews`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `order_item_id` | bigint | لا | — | FK `PROTECT`، `UNIQUE` | تقييم واحد لكل بند (`I-12`) |
| `product_id` | bigint | لا | — | FK `PROTECT` | **denormalized** من البند، لقائمة تقييمات المنتج |
| `rating` | smallint | لا | — | `BETWEEN 1 AND 5` | |
| `text` | varchar(1000) | لا | `''` | | |
| `customer_first_name` | varchar(40) | لا | — | | snapshot، بيتعرض مع التقييم |
| `variant_label` | varchar(100) | لا | `''` | | snapshot |
| `status` | varchar(16) | لا | `pending` | `CHECK IN (pending, approved, rejected)` | |
| `is_featured` | boolean | لا | false | | بيظهر في قسم social proof بالرئيسية |
| `rejection_reason` | varchar(255) | لا | `''` | | |
| `moderated_by_id` | integer | نعم | null | FK `auth_user` `SET NULL` | |
| `moderated_at` | timestamptz | نعم | null | | |
| `created_at` | timestamptz | لا | now() | | |

**Keys and relations:** `order_item_id` و`product_id` (`PROTECT`). **Indexes:** `UNIQUE (order_item_id)`؛ `(product_id, created_at DESC) WHERE status = 'approved'` (`API-10`)؛ `(status, created_at) WHERE status = 'pending'` (طابور المراجعة P-33)؛ `(created_at DESC) WHERE status = 'approved' AND is_featured` (الرئيسية).
**Lifecycle:** `pending` ← `approved` أو `rejected`. الموافقة بتحدّث `rating_average` و`rating_count` على المنتج في **نفس الـ transaction** (`I-22`، `LD-20`) وبتطلق `catalog.changed` لـ `product:{slug}`.
**Sensitive data:** `text` نص حر (بيتنضّف قبل العرض)، والاسم الأول بس بيتعرض.
**Written by / read by:** `reviews.services` / `API-10`، `API-44`، `API-45`، P-33، `config/views.home`.
**Migration:** M-19.

### Table `reviews_reviewphoto` (T-50)
**Purpose:** صور التقييم (حد أقصى 4).
**Owned by:** `reviews`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `review_id` | bigint | لا | — | FK `CASCADE` | |
| `file` | varchar(255) | لا | — | | مسار باسم عشوائي (UUID) في bucket العام |
| `width` / `height` | integer | لا | — | `> 0` | |
| `sort_order` | smallint | لا | 0 | | |

**Keys and relations:** `review_id` (`CASCADE`). **Indexes:** `(review_id, sort_order)`.
**Lifecycle:** بتترفع مع التقييم (فحص بالمحتوى، إزالة EXIF، تصغير). الملف بيتخزن باسم UUID غير قابل للتخمين، ومش بيتعرض في أي API قبل الموافقة. رفض التقييم بيمسح الملفات. **Sensitive data:** EXIF بتتشال.
**Written by / read by:** `reviews.services` / `API-10` (`photos`)، P-33.
**Migration:** M-19.

#### التطبيق `wishlist`

### Table `wishlist_wishlistitem` (T-51)
**Purpose:** منتج محفوظ في المفضلة، لعميل مسجّل أو لزائر (بـ `sf_cart`، `BD-09`).
**Owned by:** `wishlist`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `customer_id` | bigint | نعم | null | FK `CASCADE` | |
| `cart_token` | uuid | نعم | null | | هوية الزائر (بدون FK، السلة ممكن تتمسح) |
| `product_id` | bigint | لا | — | FK `CASCADE` | |
| `variant_id` | bigint | نعم | null | FK `SET NULL` | `BD-10` |
| `created_at` | timestamptz | لا | now() | | |

**Constraints:** `CHECK ((customer_id IS NULL) <> (cart_token IS NULL))` (واحد بس منهم).
**Keys and relations:** `customer_id` و`product_id` (`CASCADE`)، `variant_id` (`SET NULL`). **Indexes:** `UNIQUE (customer_id, product_id) WHERE customer_id IS NOT NULL`؛ `UNIQUE (cart_token, product_id) WHERE cart_token IS NOT NULL`؛ `(customer_id, created_at DESC)`.
**Lifecycle:** عند الدخول (`customer.logged_in`) صفوف الـ `cart_token` بتتنقل للعميل (ويتشال المكرر). صفوف الزوار اللي عدّى عليها 90 يوم بتتمسح بـ `wishlist.tasks.purge_guest_items`. **Sensitive data:** مفيش.
**Written by / read by:** `wishlist.services` / `API-40..42`.
**Migration:** M-20.

### Table `wishlist_stockalert` (T-52)
**Purpose:** اشتراك "أبلغني لما يرجع" لـ Variant خلصان.
**Owned by:** `wishlist`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `variant_id` | bigint | لا | — | FK `CASCADE` | |
| `customer_id` | bigint | نعم | null | FK `CASCADE` | |
| `phone` | varchar(16) | لا | — | E.164 | بيتملي من العميل المسجّل أو من الـ request |
| `status` | varchar(16) | لا | `active` | `CHECK IN (active, sent, cancelled)` | |
| `consent_at` | timestamptz | لا | — | | وقت الموافقة الصريحة (`consent: true`) |
| `created_at` | timestamptz | لا | now() | | |
| `sent_at` | timestamptz | نعم | null | | |

**Keys and relations:** `variant_id` و`customer_id` (`CASCADE`). **Indexes:** `UNIQUE (variant_id, phone) WHERE status = 'active'` (اشتراك واحد نشط لكل رقم)؛ `(variant_id) WHERE status = 'active'` (الإرسال عند `inventory.restocked`).
**Lifecycle:** `active` ← `sent` (رسالة `stock_alert` واحدة) أو `cancelled`. **الزائر:** الرقم غير متحقق منه (`OQ-04`) بس مع موافقة صريحة وrate limit. **Sensitive data:** `phone`.
**Written by / read by:** `wishlist.services` / `API-43`، `wishlist.handlers`.
**Migration:** M-20.

#### التطبيق `loyalty`

### Table `loyalty_rewardcoupon` (T-53)
**Purpose:** ربط كوبون مكافأة بالعميل اللي استحقه ومصدره.
**Owned by:** `loyalty`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `coupon_id` | bigint | لا | — | FK `PROTECT`، `UNIQUE` | الكوبون الفعلي في `promotions` |
| `customer_id` | bigint | لا | — | FK `PROTECT` | |
| `source` | varchar(16) | لا | — | `CHECK IN (order_reward, referral)` | |
| `source_order_id` | bigint | نعم | null | FK `"orders.Order"` `SET NULL` | الطلب اللي ولّد المكافأة |
| `created_at` | timestamptz | لا | now() | | |

**Keys and relations:** `coupon_id` و`customer_id` (`PROTECT`)، `source_order_id` (`SET NULL`).
**Indexes:** `UNIQUE (source, source_order_id) WHERE source_order_id IS NOT NULL` (مكافأة واحدة لكل طلب من كل مصدر، بتمنع الإصدار المزدوج لو الـ handler اتنفذ مرتين)؛ `(customer_id, created_at DESC)` (`API-39`).
**Lifecycle:** بيتعمل في handler `order.delivered`. **Sensitive data:** مفيش.
**Written by / read by:** `loyalty.services` / `API-39`.
**Migration:** M-21.

### Table `loyalty_referral` (T-54)
**Purpose:** كود الإحالة الخاص بعميل (بيتشارك مع أصحابه). الكود نفسه هو كوبون في `promotions` فالصاحب بيستخدمه من `API-18` عادي.
**Owned by:** `loyalty`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `referrer_id` | bigint | لا | — | FK `PROTECT`، `UNIQUE` | كود واحد لكل عميل |
| `coupon_id` | bigint | لا | — | FK `PROTECT`، `UNIQUE` | الكوبون اللي يستخدمه المُحال |
| `created_at` | timestamptz | لا | now() | | |

**Keys and relations:** `referrer_id` و`coupon_id` (`PROTECT`). **Indexes:** `UNIQUE (referrer_id)`؛ `UNIQUE (coupon_id)` (بيدخل منه handler `order.delivered` من `CouponRedemption` للمُحيل).
**Lifecycle:** بيتعمل عند أول طلب `delivered` للعميل (أو عند فتح P-21 لو الـ module مفعّل). المكافأة للمُحيل بتتصدر لما طلب المُحال (أول طلب له، ومن عميل غير المُحيل) يتسلّم (`RewardCoupon.source = referral`). **Sensitive data:** مفيش.
**Written by / read by:** `loyalty.services` / `API-39` (`referral_code`).
**Migration:** M-21.

#### التطبيق `analytics`

### Table `analytics_eventoutbox` (T-55)
**Purpose:** أحداث Meta/TikTok الجاهزة للإرسال من السيرفر (Conversions API)، بتتبعت مرة واحدة بـ retry.
**Owned by:** `analytics`.

| Column | Type | Null | Default | Constraints | Meaning |
|---|---|---|---|---|---|
| `id` | bigint | لا | identity | PK | |
| `provider` | varchar(8) | لا | — | `CHECK IN (meta, tiktok)` | |
| `event_id` | varchar(64) | لا | — | | مثل `purchase:ORD-1042`، بيتبعت كـ `event_id` للـ provider لإزالة التكرار مع الـ Pixel |
| `kind` | varchar(16) | لا | `purchase` | `CHECK IN (purchase)` | |
| `payload` | jsonb | لا | — | | جاهز للإرسال: قيمة الطلب والمنتجات، وبيانات المستخدم **مجزّأة SHA-256** (الرقم) |
| `status` | varchar(16) | لا | `pending` | `CHECK IN (pending, sent, failed, skipped)` | `skipped` لو العميل ما وافقش على التتبع |
| `attempts` | smallint | لا | 0 | | |
| `last_error` | text | لا | `''` | | |
| `created_at` | timestamptz | لا | now() | | |
| `sent_at` | timestamptz | نعم | null | | |

**Keys and relations:** مفيش FK (بيربط بالطلب بالـ `event_id`). **Indexes:** `UNIQUE (provider, event_id)` (نفس الشراء ما يتبعتش مرتين)؛ `(status, created_at) WHERE status IN ('pending','failed')` (مهمة الإرسال).
**Lifecycle:** بيتعمل في handler `order.confirmed` لكل provider عنده token في `.env`. بعد 30 يوم `payload` بيتفرّغ. **Sensitive data:** الرقم مجزّأ بـ SHA-256 (متطلب Meta)، والصف بيتفرّغ بعد 30 يوم.
**Written by / read by:** `analytics.handlers`، `analytics.tasks.send_outbox` / نفس المهمة.
**Migration:** M-22.

### 7.3 الـ Migrations (ترتيب ومواصفة كل ملف)

الـ migrations بتتولّد بـ `makemigrations` وبتتراجع بإيدك. اتجاه الاعتماد في الـ migrations **مش بالضرورة** زي اتجاه الكود: `shipping` و`payments` و`gifting` و`promotions` (L2–L3) بيعتمدوا على `orders.0001` لأنهم بيعملوا FK لـ `orders.Order` (lazy في الكود، لكن Django محتاجه موجود قبلهم). عشان كده `orders.0001` بتتطبق قبلهم ومبتعتمدش على أي منهم.

| M | الملف | بيعمل إيه | يعتمد على | التراجع |
|---|---|---|---|---|
| M-01 | `core/migrations/0001_extensions.py` | `CREATE EXTENSION IF NOT EXISTS pg_trgm` (`TrigramExtension`) | — | `DROP EXTENSION pg_trgm` (بس لو مفيش فهرس معتمد عليها) |
| M-02 | `core/migrations/0002_initial.py` | T-01..T-03 + فهارسها وقيودها | M-01 | حذف الجداول |
| M-03 | `storefront_config/migrations/0001_initial.py` | T-04..T-07، وقيد `CHECK (id = 1)` على T-04 | — | حذف الجداول |
| M-04 | `storefront_config/migrations/0002_default_settings.py` | **data:** صف `StoreSettings` الافتراضي + الـ 4 صفوف `HomeSection`. idempotent (`get_or_create`) | M-03 | يمسح الصفوف |
| M-05 | `geo/migrations/0001_initial.py` | T-08..T-11 | — | حذف الجداول |
| M-06 | `notifications/migrations/0001_initial.py` | T-12..T-13 | — | حذف الجداول |
| M-07 | `notifications/migrations/0002_seed_templates.py` | **data:** الـ 8 قوالب من قسم 8.3 في الـ overview بحالة `draft` | M-06 | يمسح القوالب |
| M-08 | `catalog/migrations/0001_initial.py` | T-14..T-20، وقيود `CHECK` والـ unique بـ `nulls_distinct=False` على `catalog_variant` | M-03 (لـ `Page`) | حذف الجداول |
| M-09 | `catalog/migrations/0002_search_trigram_index.py` | فهرس `GinIndex(gin_trigram_ops)` على `catalog_product.search_text`. بيتعمل `CONCURRENTLY` (`AddIndexConcurrently`) | M-08, M-01 | حذف الفهرس |
| M-10 | `customers/migrations/0001_initial.py` | T-21..T-24، والـ partial unique للعنوان الافتراضي | M-05 | حذف الجداول |
| M-11 | `inventory/migrations/0001_initial.py` | T-32..T-33، وقيود `CHECK` (`I-02`) وقيد الاتساق بين `reason` والـ deltas | M-08 | حذف الجداول |
| M-12 | `orders/migrations/0001_initial.py` | T-44..T-48، وقيد `CHECK` للإجمالي (`I-04`) والـ partial indexes | M-10, M-08, M-05 | حذف الجداول |
| M-13 | `orders/migrations/0002_order_number_sequence.py` | **RunSQL:** `CREATE SEQUENCE orders_order_number_seq START 1001` | M-12 | `DROP SEQUENCE` |
| M-14 | `promotions/migrations/0001_initial.py` | T-34..T-37 | M-12, M-08, M-10 | حذف الجداول |
| M-15 | `gifting/migrations/0001_initial.py` | T-38..T-41، والـ partial unique لـ `is_lite` | M-12, M-08 | حذف الجداول |
| M-16 | `cart/migrations/0001_initial.py` | T-42..T-43، وقيد السلة النشطة الواحدة (`I-19`) | M-08, M-10, M-14, M-15 | حذف الجداول |
| M-17 | `shipping/migrations/0001_initial.py` | T-25..T-28، وقيد الشحنة النشطة الواحدة (`I-11`) | M-05, M-12 | حذف الجداول |
| M-18 | `payments/migrations/0001_initial.py` | T-29..T-31 | M-12 | حذف الجداول |
| M-19 | `reviews/migrations/0001_initial.py` | T-49..T-50 | M-12, M-08 | حذف الجداول |
| M-20 | `wishlist/migrations/0001_initial.py` | T-51..T-52، وقيد `CHECK` (customer أو token) | M-08, M-10 | حذف الجداول |
| M-21 | `loyalty/migrations/0001_initial.py` | T-53..T-54 | M-10, M-14, M-12 | حذف الجداول |
| M-22 | `analytics/migrations/0001_initial.py` | T-55 | M-02 | حذف الجدول |

**قواعد الـ migrations:**
1. **ما تتعدّلش migration اتطبقت على بيئة.** أي تغيير = migration جديدة.
2. **التغييرات المتوافقة للأمام (expand ثم contract):** إضافة عمود `null` أو بقيمة افتراضية في migration، وتشغيل الكود الجديد، وبعدين migration تانية تشيل القديم. ده بيخلي النشر الأزرق/الأخضر (لو اتحتاج) ممكن، ويمنع إن النسخة القديمة تكسر وهي لسه شغالة.
3. **الفهارس على جداول كبيرة بتتعمل `CONCURRENTLY`** (`AddIndexConcurrently` مع `atomic = False`)، زي M-09.
4. **الـ data migrations idempotent وبتتراجع** (M-04 وM-07).
5. **`makemigrations --check` في الـ CI:** بيفشل لو في تغيير model من غير migration.
6. **كل عميل بيشغّل `migrate` عند النشر** (فصل 16)، والتراجع بـ `migrate <app> <previous>`، بعد backup.

### 7.4 الـ Seed data

الأمر `python manage.py seed` (في `storefront_config/management/commands/seed.py`) بيملى البيانات الأولية. **كله idempotent** (`update_or_create` بالمفاتيح الطبيعية)، فتشغيله مرتين مبيعملش مكرر.

| إيه | أمتى | البيئات | تفصيل |
|---|---|---|---|
| 27 محافظة (T-08) | دايمًا | كل البيئات | الأسماء بالعربي والإنجليزي وكود ثابت لكل محافظة ⚠️ العدد والأسماء تتراجع قبل الاستخدام |
| مجموعات الصلاحيات `owner` / `operator` / `content` | دايمًا | كل البيئات | الصلاحيات حسب مصفوفة قسم 3.3 في الـ overview |
| حساب الـ Owner الأول | `--owner-email` | كل البيئات | بيتعمل بكلمة سر تتطلب إدخال تفاعلي (مش في الـ args)، وبيطبع رابط ضبط الـ 2FA (TOTP) لأول دخول |
| صفحات السياسات (مسودات `is_published = false`) | دايمًا | كل البيئات | شحن واسترجاع، خصوصية، شروط، من نحن، دليل مقاسات. **النص نائب وفيه تنبيه "راجع قانونيًا"، ومفيش مدة استرجاع مكتوبة** (الـ Discovery حذّر من كتابتها قبل المراجعة) |
| صف `GiftBox` الخاص بـ Gift Lite | دايمًا | كل البيئات | `is_lite = true`، سعر 3000 قرش *(افتراض: 30 ج.م، الرقم من نموذج الـ wireframe)* |
| مناطق الكورير (T-09..T-11) | بعد ضبط الـ `BOSTA_*` | production | `shipping.tasks.sync_courier_areas` بتجيبها من Bosta (مش من `seed`) |
| بيانات demo: 4 تصنيفات، قيم الألوان والمقاسات، 25 منتج بـ Variants ومخزون وصور نائبة، علبتين وكارتين، كوبون `DEMO10`، منطقتين شحن، بانر hero | `--demo` | dev وstaging والـ portfolio فقط | الصور النائبة بتتولد بـ Pillow. **بيتمنع في production** (`DJANGO_DEBUG=false` وملف `prod` ← يرفض) |
| مناطق demo (30 منطقة) | `--demo` | dev وstaging | من `FakeCourier` عشان الـ checkout يشتغل من غير Bosta |

**`check_deployment` بيحذّر** لو في محافظة من غير `ShippingZone` (هتبقى غير مخدومة)، أو لو قالب واتساب مش `approved`، أو لو `StoreSettings.whatsapp_number` فاضي.

### 7.5 الـ denormalization (أماكن البيانات المكرّرة عمدًا)

| العمود | ليه مكرّر | مين بيحدّثه | لو اتلخبط |
|---|---|---|---|
| `catalog_product.price_from_piasters` و`compare_at_...` | ترتيب وفلتر القوائم بالسعر من غير join على الـ Variants | signal على `Variant` (حفظ/حذف) | admin action "إعادة بناء" على قائمة المنتجات (`catalog.services.rebuild_denormalized`) |
| `catalog_product.in_stock` | فلتر "متوفر فقط" وشارة `sold_out` | `inventory.services` بعد كل تغيير بيعدّي الصفر (دالة في `catalog.services`) | نفس الـ action |
| `catalog_product.rating_average/count` | عرض النجوم في كل كارت من غير aggregate على التقييمات | `reviews.services` في نفس transaction الموافقة (`LD-20`) | نفس الـ action |
| `catalog_product.units_sold_30d` | ترتيب best selling | `analytics.tasks.refresh_best_sellers` كل ساعة | المهمة بتصحّح نفسها في الدورة الجاية |
| `orders_order.payment_method` | عرض قوائم الطلبات بطريقة الدفع من غير join | `orders.services.checkout` وقت الإنشاء | مش بيتغير بعد كده |
| `orders_order.ship_*_name` وبنود `product_title`/`sku` | **snapshot مقصود** (`I-14`)، مش denormalization للأداء | وقت الإنشاء بس | ما يتصلحش (ده المطلوب) |
| `promotions_coupon.used_count` | فحص الحد الكلي بسرعة | `promotions.services.redeem/release` جوه `select_for_update` | مهمة `promotions` تعيد العد من `CouponRedemption` (ضمن `analytics`) |
| `reviews_review.product_id` | قائمة تقييمات المنتج من غير join على الـ order item | `reviews.services` وقت الإنشاء | مش بيتغير |

**العلاقات في رسمة:** الرسمتين في قسم 6.2.



---

## 8. API specification

### 8.0 المسار المشترك لكل endpoint تحت `/api/v1`

كل endpoint بيعدّي على نفس السلسلة بالترتيب ده، ومواصفات الـ endpoints تحت بتذكر **اللي مختلف بس**:

| # | الخطوة | الملف | لو فشلت |
|---|---|---|---|
| 1 | `RequestIdMiddleware`: يقرا `X-Request-Id` أو يولّده ويحطه على الـ request والـ response | `core/middleware.py` | — |
| 2 | `InternalSecretMiddleware`: يقارن `X-Internal-Secret` بـ `INTERNAL_API_SECRET` (constant-time) ويحط `X-Client-IP` على الـ request | `core/middleware.py` | `403 FORBIDDEN` |
| 3 | الـ throttle (لو الـ endpoint عنده scope في قسم 4.11 من الـ overview) | `core/throttling.py` | `429 RATE_LIMITED` |
| 4 | الـ authentication class: `SessionTokenAuthentication` (`customers`) أو فحص `X-Cart-Token` أو `X-Signed-Token` | حسب الـ endpoint | `401 UNAUTHENTICATED` أو `403 SIGNATURE_INVALID` |
| 5 | الـ serializer يفحص الشكل (path وquery وbody) | `serializers.py` | `400 VALIDATION_FAILED` + `details` |
| 6 | الـ view ينادي `selector` (قراءة) أو `service` (كتابة) | `views.py` | أخطاء الدومين |
| 7 | `exception_handler` يحوّل أي خطأ دومين لشكل الخطأ الموحد (قسم 7 من الـ overview) | `core/exceptions.py` | — |

**قواعد عامة للقراءة:** كل `GET` عام بيقبل `lang` (`ar` أو `en`، والافتراضي `StoreSettings.default_locale`)، وأي قيمة تانية `400 VALIDATION_FAILED` (`INVALID_CHOICE` على `lang`). كل selector بيستخدم `select_related`/`prefetch_related` صريح وبيضيف `.fetch_mode(FETCH_PEERS)` كشبكة أمان (قسم 2).

**قاعدة تحديد السلة (`cart.services.resolve_cart`)** بتتطبق على كل endpoint سلة: (1) لو `X-Cart-Token` موجود وسلته `active` ← هي. (2) غير كده ولو فيه session ← السلة النشطة للعميل. (3) غير كده ← مفيش سلة. الـ endpoints اللي بتكتب (`API-15` وغيره) بتنشئ سلة جديدة في حالة (3)، وأي endpoint سلة بيرجّع header `X-Cart-Token` بالقيمة الفعلية عشان الـ BFF يحدّث كوكي `sf_cart` (`BD-15`).

### 8.1 المتجر والمحتوى

### API-01 — GET /api/v1/store/config
**Purpose:** يرجّع الإعدادات العامة اللي الـ storefront كله بيعتمد عليها (الهوية، الـ modules، طرق الدفع المتاحة، بيانات البائع).
**Roles allowed:** عام (`visitor` و`customer`). **Ownership rule:** مفيش.
**Request:** query: `lang` (اختياري).
**Processing steps:**
1. Authenticate: مفيش (الـ secret فقط).
2. Authorize: مفيش.
3. Validate: `lang`.
4. Business logic: `selectors.get_store_config(lang)` بتبني `StoreConfig`: (أ) `payment_methods` = الطرق `enabled` في `StoreSettings.payment_methods` **وبس اللي الـ adapter بتاعها جاهز**: `card/wallet/apple_pay/installment` لو متغيرات `PAYMOB_*` كاملة، و`instapay_manual` لو `instapay_handle` مش فاضي، و`cod` لو مفعّل؛ (ب) `modules` كما هي؛ (ج) `policy_pages` = صفحات `kind=policy` المنشورة؛ (د) `seller` و`analytics` (IDs عامة فقط، **الـ tokens مش بترجع أبدًا**).
5. Database operations: قراءة `storefront_config_storesettings` و`storefront_config_page`. مفيش كتابة. النتيجة بتتخزن في Redis (`config:{lang}`) 60 ثانية وبتتمسح لما `StoreSettings` يتحفظ.
6. Side effects: مفيش.
**Response:** `200` `StoreConfig` (قسم 6.1 في الـ overview).
**Errors:** `FORBIDDEN` (403): السر الداخلي غلط.
**Called by:** layout كل صفحات P-01..P-21 (على السيرفر، tag `config`).
**Files involved:** `storefront_config/views.py`، `selectors.py`، `serializers.py`، `tests/storefront_config/test_config_api.py`.

### API-02 — GET /api/v1/home
**Purpose:** كل بيانات الصفحة الرئيسية في نداء واحد (بدل 5 نداءات على 4G).
**Roles allowed:** عام. **Ownership rule:** مفيش.
**Request:** query: `lang`.
**Processing steps:**
1. Authenticate/Authorize: مفيش.
2. Validate: `lang`.
3. Business logic (`config/views.home`، لأنه بيجمّع من 5 apps، `R8`): (أ) `announcement` = أول `Banner(kind=announcement)` نشط وضمن `starts_at/ends_at` بترتيب `sort_order`؛ (ب) `hero` = نفس الشيء لـ `hero`؛ (ج) أقسام `HomeSection` المفعّلة بالترتيب: `categories` = تصنيفات رئيسية نشطة (حد أقصى 6)، `ready_gifts` = `budgets_piasters` من الـ config، `best_sellers` = منتجات منشورة `ORDER BY units_sold_30d DESC, published_at DESC` بحد `config.limit` (افتراضي 8)، `social_proof` = تقييمات `approved AND is_featured` (حد أقصى 6). القسم المقفول بيرجع فاضي (`[]` أو `null`).
4. Database operations: قراءة T-06، T-07، T-14، T-17 (+T-19 للصورة الأساسية)، T-49 (+T-50). مفيش كتابة.
5. Side effects: مفيش. الـ cache: tag `home`.
**Response:** `200` `HomeView` (مع `ImageRef` للصور، `BD-14`).
**Errors:** `FORBIDDEN`.
**Called by:** P-01.
**Files involved:** `config/views.py`، `storefront_config/selectors.py`، `catalog/selectors.py`، `reviews/selectors.py`، `config/urls.py`.

### API-03 — GET /api/v1/pages/{slug}
**Purpose:** صفحة محتوى (سياسات، من نحن، دليل المقاسات).
**Roles allowed:** عام. **Ownership rule:** مفيش.
**Request:** path: `slug` (`^[a-z0-9-]+$`). query: `lang`.
**Processing steps:**
1. Validate: شكل الـ slug و`lang`.
2. Business logic: `selectors.get_published_page(slug)` ← صفحة `is_published`. العنوان والنص بالـ `lang` مع fallback للعربي. `seo.title` = العنوان، و`seo.description` = `seo_description` المقابل.
3. Database operations: قراءة T-05.
**Response:** `200` `{slug, title, body_html, seo: {title, description}}`. الـ `body_html` منظّف وقت الحفظ (`sanitize.py`).
**Errors:** `NOT_FOUND` (404): الصفحة مش موجودة أو غير منشورة.
**Called by:** P-15، P-04 (دليل المقاسات inline). **Cache tag:** `page:{slug}`.
**Files involved:** `storefront_config/views.py`، `selectors.py`، `serializers.py`، `tests/storefront_config/test_config_api.py`.

### API-04 — GET /api/v1/sitemap-data
**Purpose:** قوائم الـ slugs وتواريخ التحديث لتوليد `sitemap.xml`.
**Roles allowed:** عام. **Ownership rule:** مفيش.
**Request:** مفيش.
**Processing steps:**
1. Business logic (`config/views.sitemap_data`): 4 قوائم: منتجات `published`، تصنيفات `is_active`، تشكيلات `is_active`، صفحات `is_published`. كل عنصر `{slug, updated_at}`. من غير pagination (الكتالوج صغير لمتوسط)، وبحد أمان 5000 منتج (لو عدّى بيتقطع وبيتسجل تحذير).
2. Database operations: قراءة T-17، T-14، T-15، T-05 بأعمدة `slug` و`updated_at` فقط (`.only()`). الرد بيتخزن في Redis 5 دقايق.
**Response:** `200` `{products, categories, collections, pages}`.
**Errors:** `FORBIDDEN`.
**Called by:** route `sitemap.ts` في الـ storefront.
**Files involved:** `config/views.py`، `catalog/selectors.py`، `storefront_config/selectors.py`.

### 8.2 الكتالوج

### API-05 — GET /api/v1/categories
**Purpose:** كل التصنيفات النشطة بعدد المنتجات.
**Roles allowed:** عام.
**Request:** query: `lang`.
**Processing steps:**
1. Business logic: `selectors.list_categories()` بترجع التصنيفات `is_active` بترتيب `(parent, sort_order)`، و`product_count` = عدد المنتجات المنشورة في التصنيف (annotate بـ subquery، من غير تكرار).
2. Database operations: قراءة T-14 + عدّ من T-17.
**Response:** `200` `{items: [{id, slug, title, image: ImageRef|null, product_count, parent_slug|null, sort_order}]}`.
**Errors:** `FORBIDDEN`.
**Called by:** P-01، P-02، الـ header. **Cache tag:** `catalog`.
**Files involved:** `catalog/views.py`، `selectors.py`، `serializers.py`، `tests/catalog/test_catalog_api.py`.

### API-06 — GET /api/v1/collections
**Purpose:** التشكيلات والـ Drops.
**Roles allowed:** عام.
**Request:** query: `lang`.
**Processing steps:**
1. Business logic: التشكيلات `is_active` بترتيب `sort_order`. الـ Drop اللي `ends_at` عدّى بيفضل في القائمة بس `ends_at` في الماضي (الـ frontend بيخفي العدّاد). لو `modules.drops` مقفول، `is_drop` بيرجع `false` و`starts_at/ends_at` بـ `null`.
2. Database operations: قراءة T-15.
**Response:** `200` `{items: [{id, slug, title, description, hero: ImageRef|null, is_drop, starts_at|null, ends_at|null}]}`.
**Errors:** `FORBIDDEN`.
**Called by:** P-01، P-02. **Cache tag:** `catalog`.
**Files involved:** `catalog/views.py`، `selectors.py`، `serializers.py`.

### API-07 — GET /api/v1/products
**Purpose:** قائمة المنتجات بالفلاتر والبحث والترتيب والـ facets.
**Roles allowed:** عام.
**Request:** query: `page` (≥1)، `page_size` (1..48، الافتراضي 24)، `sort` (`newest`/`price_asc`/`price_desc`/`best_selling`)، `category` و`collection` (slugs)، `q` (2..80 حرف)، `min_price` و`max_price` (قروش، `min ≤ max`)، `color` و`material` و`size` (أكواد `OptionValue`، متكررة)، `in_stock` (`true`)، `lang`.
**Processing steps:**
1. Validate: `FilterSet` في `catalog/filters.py`. `q` أقل من 2 حرف ← `TOO_SHORT`. `min_price > max_price` ← `OUT_OF_RANGE` على `max_price`.
2. Business logic: (أ) الأساس: `status='published'`. (ب) الفلاتر: التصنيف (وأبناؤه)، التشكيلة، السعر على `price_from_piasters`، اللون والمقاس بـ `EXISTS` على Variants نشطة، الخامة على `material`، `in_stock` على `catalog_product.in_stock`. (ج) البحث: `q` بيتطبّع بـ `text.normalize()` (توحيد الألف والياء والتاء المربوطة وإزالة التشكيل وتحويل لحروف صغيرة)، والمطابقة `search_text ILIKE %q%` **أو** `TrigramSimilarity > 0.3`. لو `q` موجود و`sort` غايب بيترتب بالتشابه ثم الأحدث. (د) الترتيب: `newest` = `published_at DESC`، `price_*` على `price_from_piasters`، `best_selling` = `units_sold_30d DESC` ثم الأحدث (لو الصفر في كله، بيرجع للأحدث). (هـ) الـ facets بتتحسب على نفس الاستعلام **من غير فلاتر اللون والمقاس والخامة والسعر** (عشان العميل يشوف الخيارات المتاحة): قيم ومعدّ لكل واحد، وأقل وأعلى سعر. (و) لكل منتج في الصفحة: `primary_media` و`hover_media` = أول صورتين بالترتيب، و`badges`: `new` لو `published_at` خلال 14 يوم، `sale` لو `compare_at_price_from > price_from`، `last_piece` لو مجموع المتاح = 1، `sold_out` لو مفيش مخزون.
3. Database operations: قراءة T-17 (الأساس)، T-18 (EXISTS)، T-20، T-19 (prefetch أول صورتين للصفحة بس)، T-32 (مجموع المتاح للصفحة بس)، T-14/T-15/T-16 (الفلاتر). عدد الـ queries ثابت (≤ 8) بغض النظر عن عدد المنتجات (اختبار `django_assert_max_num_queries`). مفيش كتابة.
**Response:** `200` `{items: [ProductCard], facets: {colors, materials, sizes, price_min_piasters, price_max_piasters}, page, page_size, total, total_pages}`.
**Errors:** `VALIDATION_FAILED` (400): أي معامل غلط. تصنيف أو تشكيلة مش موجودين ← قائمة فاضية بـ `200` (مش `404`).
**Called by:** P-01 (`sort=best_selling`)، P-02، P-03، P-11. **Cache tags:** `catalog` + `category:{slug}` / `collection:{slug}`.
**Files involved:** `catalog/views.py`، `filters.py`، `selectors.py`، `text.py`، `serializers.py`، `tests/catalog/test_catalog_api.py`، `test_search_text.py`.

### API-08 — GET /api/v1/products/{slug}
**Purpose:** تفاصيل منتج بكل صوره وvariants.
**Roles allowed:** عام.
**Request:** path: `slug`. query: `lang`.
**Processing steps:**
1. Business logic: منتج `published` بالـ slug. بيبني `ProductDetail`: `media` كلها بالترتيب، `variants` النشطة بالترتيب مع `in_stock` (المتاح > 0) و`max_quantity = min(المتاح, max_quantity_per_item)`، `options` = قيم الألوان والمقاسات الفريدة من الـ variants، `breadcrumbs` من سلسلة التصنيف، `size_guide_page_slug`، `seo.title` = العنوان و`seo.description` = أول 160 حرف من الوصف. **ما بيرجّعش رقم المخزون الحقيقي** أبدًا.
2. Database operations: قراءة T-17 مع `select_related(category, material, size_guide_page)` و`prefetch_related(media, variants → color/size/inventory)`.
**Response:** `200` `ProductDetail`.
**Errors:** `NOT_FOUND` (404): مش موجود أو `draft` أو `archived`.
**Called by:** P-04، P-11. **Cache tag:** `product:{slug}`.
**Files involved:** `catalog/views.py`، `selectors.py`، `serializers.py`.

### API-09 — GET /api/v1/products/{slug}/related
**Purpose:** "كمّل الإطلالة": منتجات مكمّلة (حد أقصى 6).
**Roles allowed:** عام.
**Request:** path: `slug`. query: `lang`.
**Processing steps:**
1. Business logic: منتجات منشورة ومتوفرة، غير المنتج نفسه: الأولوية لنفس التشكيلات (بعدد التشكيلات المشتركة)، ثم باقي التصنيفات بترتيب `units_sold_30d DESC`، لحد 6.
2. Database operations: قراءة T-17، T-16.
**Response:** `200` `{items: [ProductCard]}`.
**Errors:** `NOT_FOUND`: المنتج الأصلي مش موجود.
**Called by:** P-04. **Cache tag:** `product:{slug}`.
**Files involved:** `catalog/views.py`، `selectors.py`.

### API-10 — GET /api/v1/products/{slug}/reviews
**Purpose:** تقييمات المنتج المنشورة مع ملخص ومعرض الصور.
**Roles allowed:** عام.
**Request:** path: `slug`. query: `page`، `page_size` (الافتراضي 10)، `has_photos` (`true`)، `lang`.
**Processing steps:**
1. Business logic: لو `modules.reviews` مقفول ← `MODULE_DISABLED`. التقييمات `approved` للمنتج بالأحدث. `summary.average` و`count` من أعمدة المنتج (`LD-20`)، و`distribution` من aggregate على التقييمات. `photo_gallery` = آخر 12 صورة من تقييمات موافق عليها.
2. Database operations: قراءة T-49، T-50، T-17 (للملخص).
**Response:** `200` قائمة مقسّمة `items: [ReviewView]` + `summary: {average, count, distribution: {"1".."5"}}` + `photo_gallery: [Media]`.
**Errors:** `NOT_FOUND` (المنتج)، `MODULE_DISABLED` (404).
**Called by:** P-04. **Cache tag:** `product:{slug}`.
**Files involved:** `reviews/views.py`، `selectors.py`، `serializers.py`، `urls.py`، `tests/reviews/test_reviews_api.py`.

### 8.3 العناوين

### API-11 — GET /api/v1/geo/governorates
**Purpose:** قائمة المحافظات مع تحديد المخدومة.
**Roles allowed:** عام.
**Request:** query: `lang`.
**Processing steps:**
1. Business logic (`config/views.governorates`، لأنه بيجمع `geo` و`shipping`): كل المحافظات بـ `sort_order`، و`is_served` = المحافظة في منطقة شحن `is_active`.
2. Database operations: قراءة T-08، T-25، T-26.
**Response:** `200` `{items: [{id, name, is_served}]}`.
**Errors:** `FORBIDDEN`.
**Called by:** P-06، P-20. **Cache:** Redis 10 دقايق، بتتمسح عند تغيير مناطق الشحن.
**Files involved:** `config/views.py`، `geo/selectors.py`، `shipping/selectors.py`.

### API-12 — GET /api/v1/geo/governorates/{id}/areas
**Purpose:** مناطق محافظة مفرودة، مع اسم المدينة للتجميع في الـ UI.
**Roles allowed:** عام.
**Request:** path: `id` (رقم). query: `lang`.
**Processing steps:**
1. Business logic: لو المحافظة مش موجودة ← `NOT_FOUND`. المناطق `is_active` لمدن المحافظة، بترتيب اسم المدينة ثم المنطقة.
2. Database operations: قراءة T-08، T-09، T-10.
**Response:** `200` `{items: [{id, name, city_name}]}`.
**Errors:** `NOT_FOUND` (404).
**Called by:** P-06، P-20.
**Files involved:** `geo/views.py`، `selectors.py`، `serializers.py`، `tests/geo/test_geo_api.py`.

### 8.4 السلة

### API-13 — POST /api/v1/cart
**Purpose:** إنشاء سلة جديدة وإرجاع الـ token.
**Roles allowed:** عام. **Ownership rule:** مفيش.
**Request:** body فاضي.
**Processing steps:**
1. Throttle: `cart_create` (30 في الساعة لكل IP، `BD-15`).
2. Business logic: `cart.services.create_cart(customer=None)`: لو فيه session، السلة النشطة موجودة للعميل ← بترجّعها (`I-19`)، غير كده بتنشئ سلة جديدة `active` بـ `token = uuid4()`.
3. Database operations: قراءة/كتابة T-42.
**Response:** `201` `{cart_token}` (الـ BFF بيحطه في كوكي `sf_cart` ويشيله من الرد).
**Errors:** `RATE_LIMITED` (429).
**Called by:** الـ BFF تلقائيًا قبل أول عملية كتابة على السلة.
**Files involved:** `cart/views.py`، `services.py`، `tests/cart/test_cart_api.py`.

### API-14 — GET /api/v1/cart
**Purpose:** السلة بالأسعار والإجماليات والتحذيرات. **قراءة فقط**، ما بتغيّرش حاجة.
**Roles allowed:** عام. **Ownership rule:** السلة بتتحدد بالقاعدة في 8.0.
**Request:** query: `governorate_id` (اختياري)، `payment_method` (اختياري)، `lang`.
**Processing steps:**
1. Authenticate: `resolve_cart`. لو مفيش سلة ← `CartView` فاضي (من غير إنشاء).
2. Validate: `governorate_id` موجود، و`payment_method` من الـ enum.
3. Business logic: `cart.pricing.compute()` (دالة خالصة) على بيانات حديثة: سعر كل Variant الحالي، المتاح، الكوبون (بيتأكد منه تاني)، الـ bundles، رسوم الهدية، الشحن (لو `governorate_id`) بحد الشحن المجاني الفعلي (`T-36` + المنطقة + الإعداد العام)، `payment_adjustment_piasters` للطريقة المختارة. التحذيرات: `PRICE_CHANGED` (السعر الحالي ≠ `unit_price_at_add`)، `QUANTITY_REDUCED` (الكمية > المتاح، والكمية في الرد بتتخفض)، `OUT_OF_STOCK` (المتاح 0)، `COUPON_REMOVED` (الكوبون بقى غير صالح؛ الإجمالي من غيره). `upsell` = منتج واحد مكمّل (`API-09` بنفس منطق الـ related لأول بند).
4. Database operations: قراءة T-42، T-43، T-18، T-20، T-32، T-34..T-39، T-25، T-26. مفيش كتابة.
**Response:** `200` `CartView` + header `X-Cart-Token` (لو فيه سلة).
**Errors:** `VALIDATION_FAILED` (400)، `PAYMENT_METHOD_DISABLED` (400).
**Called by:** الـ header (العدّاد)، P-05، P-06.
**Files involved:** `cart/views.py`، `selectors.py`، `pricing.py`، `serializers.py`، `shipping/services.py`، `promotions/services.py`.

### API-15 — POST /api/v1/cart/items
**Purpose:** إضافة قطعة للسلة.
**Roles allowed:** عام.
**Request:** body: `variant_id` (int، مطلوب)، `quantity` (int، 1..`max_quantity_per_item`، الافتراضي 1).
**Processing steps:**
1. Authenticate: `resolve_cart` (تنشئ لو مفيش).
2. Validate: الشكل.
3. Business logic: داخل `transaction.atomic`: (أ) الـ Variant موجود ونشط ومنتجه `published` وإلا `NOT_FOUND`؛ (ب) لو البند موجود بنزوّد الكمية، غير كده بننشئه بـ `unit_price_at_add = السعر الحالي`؛ (ج) الكمية النهائية ≤ `max_quantity_per_item` وإلا `VALIDATION_FAILED` (`OUT_OF_RANGE`)؛ (د) الكمية النهائية ≤ المتاح وإلا `OUT_OF_STOCK`؛ (هـ) تحديث `last_activity_at`.
4. Database operations: قراءة T-18، T-32. كتابة T-43 (upsert)، T-42.
**Response:** `200` `CartView` + `X-Cart-Token`.
**Errors:** `NOT_FOUND` (404)، `OUT_OF_STOCK` (409)، `VALIDATION_FAILED` (400).
**Called by:** P-02 (quick add)، P-04، P-11، P-13.
**Files involved:** `cart/views.py`، `services.py`، `inventory/selectors.py`، `tests/cart/test_cart_api.py`.

### API-16 — PATCH /api/v1/cart/items/{id}
**Purpose:** تعديل كمية بند.
**Roles allowed:** عام. **Ownership rule:** البند لازم يكون في السلة المحددة، وإلا `404`.
**Request:** path: `id`. body: `quantity` (int، 1..`max_quantity_per_item`).
**Processing steps:**
1. Authenticate: `resolve_cart` (لو مفيش سلة ← `NOT_FOUND`).
2. Business logic: نفس فحوصات (ج) و(د) في `API-15`، وبيعيد ضبط `unit_price_at_add` للسعر الحالي (مسح تحذير `PRICE_CHANGED`).
3. Database operations: كتابة T-43، T-42.
**Response:** `200` `CartView`.
**Errors:** `NOT_FOUND`، `OUT_OF_STOCK`، `VALIDATION_FAILED`.
**Called by:** P-05.
**Files involved:** `cart/views.py`، `services.py`.

### API-17 — DELETE /api/v1/cart/items/{id}
**Purpose:** حذف بند.
**Roles allowed:** عام. **Ownership rule:** نفس `API-16`.
**Request:** path: `id`.
**Processing steps:**
1. Authenticate: `resolve_cart`.
2. Business logic: حذف البند. لو السلة بقت فاضية بيتشال الكوبون والهدية (مفيش معنى لهم).
3. Database operations: حذف من T-43، وتحديث T-42.
**Response:** `200` `CartView` (مش `204`، عشان الـ frontend ما يعملش refetch).
**Errors:** `NOT_FOUND` (404).
**Called by:** P-05.
**Files involved:** `cart/views.py`، `services.py`.

### API-18 — POST /api/v1/cart/coupon
**Purpose:** تطبيق كوبون على السلة.
**Roles allowed:** عام.
**Request:** body: `code` (نص 1..32).
**Processing steps:**
1. Throttle: `coupon` (10 في الدقيقة لكل سلة).
2. Authenticate: `resolve_cart` (لو مفيش ← `NOT_FOUND`).
3. Business logic: بنطبّع الكود (`strip` وحروف كبيرة). `promotions.services.validate_coupon()`: موجود ونشط، وضمن `starts_at/expires_at`، و`min_order_piasters ≤` المجموع الفرعي، و`used_count < usage_limit_total`، ولو الكوبون `customer_id` لازم يطابق الـ session (وإلا `UNKNOWN` عشان ما نكشفش إنه موجود). **حد الاستخدام لكل رقم بيتفحص وقت الـ checkout** (الرقم لسه مش معروف). بنحط الكوبون على السلة.
4. Database operations: قراءة T-34، كتابة T-42.
**Response:** `200` `CartView`.
**Errors:** `COUPON_INVALID` (400، السبب في `details[0].code`: `UNKNOWN` أو `EXPIRED` أو `MIN_ORDER` أو `USAGE_LIMIT`)، `NOT_FOUND`، `RATE_LIMITED`.
**Called by:** P-05، P-06.
**Files involved:** `cart/views.py`، `services.py`، `promotions/services.py`، `tests/promotions/test_coupons.py`.

### API-19 — DELETE /api/v1/cart/coupon
**Purpose:** إزالة الكوبون.
**Roles allowed:** عام.
**Request:** مفيش.
**Processing steps:**
1. Authenticate: `resolve_cart`. 2. Business logic: بنشيل `coupon_id` (idempotent: مفيش كوبون ← نفس الرد). 3. Database operations: كتابة T-42.
**Response:** `200` `CartView`.
**Errors:** `NOT_FOUND` (مفيش سلة).
**Called by:** P-05، P-06.
**Files involved:** `cart/views.py`، `services.py`.

### API-20 — GET /api/v1/cart/shipping-estimate
**Purpose:** تكلفة ومدة الشحن لمحافظة (قبل ما العنوان يتكتب).
**Roles allowed:** عام (بيستخدم `X-Cart-Token` لو موجود عشان يحسب `is_free`).
**Request:** query: `governorate_id` (مطلوب).
**Processing steps:**
1. Validate: `governorate_id` موجود.
2. Business logic: `shipping.services.estimate(governorate_id, subtotal)`: منطقة الشحن النشطة للمحافظة وإلا `SHIPPING_UNAVAILABLE`. الحد الفعلي للشحن المجاني = أقل قيمة بين حد المنطقة والحد العام وأي حملة نشطة. `is_free = subtotal >= الحد` (الـ `subtotal` من السلة لو موجودة وإلا `0`).
3. Database operations: قراءة T-26، T-25، T-34 (الحملات T-36)، T-42/43 (للمجموع).
**Response:** `200` `{governorate_id, price_piasters, delivery_days_min, delivery_days_max, free_shipping_threshold_piasters|null, is_free}`.
**Errors:** `VALIDATION_FAILED`، `SHIPPING_UNAVAILABLE` (400).
**Called by:** P-05، P-06.
**Files involved:** `cart/views.py`، `shipping/services.py`، `selectors.py`.

### API-21 — PUT /api/v1/cart/gift
**Purpose:** ضبط أو إلغاء خيار الهدية على السلة.
**Roles allowed:** عام.
**Request:** body `GiftSelection` (من غير `fee_piasters`): `enabled` (bool، مطلوب)، `box_id` و`card_id` (اختياريين)، `message` (≤200)، `hide_price` (bool)، `recipient_name` (≤80)، `delivery_date` (تاريخ من اليوم لحد 60 يوم قدّام).
**Processing steps:**
1. Authenticate: `resolve_cart`.
2. Validate: الشكل. الرسالة بتتنضّف من أحرف التحكم (وبتتعرض كنص عادي، مش HTML).
3. Business logic: لو `modules.gift_lite` و`modules.gift_builder` الاتنين مقفولين ← `MODULE_DISABLED`. `enabled=false` ← بنمسح كل حقول الهدية. `enabled=true`: لو `box_id` فاضي بنستخدم علبة Gift Lite (بشرط `gift_lite` مفعّل، وإلا `VALIDATION_FAILED`)، وأي `box_id` غير Lite محتاج `gift_builder`. بنتأكد إن العلبة والكارت نشطين وفي مخزون (`stock` `null` أو > 0) وإن كل منتجات السلة `gift_eligible`، وإلا `GIFT_UNAVAILABLE`.
4. Database operations: قراءة T-38، T-39، T-17. كتابة T-42 (أعمدة `gift_*`).
**Response:** `200` `CartView` (فيه `gift.fee_piasters` محسوب).
**Errors:** `MODULE_DISABLED` (404)، `GIFT_UNAVAILABLE` (409)، `VALIDATION_FAILED` (400)، `NOT_FOUND` (مفيش سلة).
**Called by:** P-04، P-06، P-11.
**Files involved:** `cart/views.py`، `services.py`، `gifting/services.py`، `tests/gifting/test_gifting.py`.

### 8.5 الطلبات والـ Checkout

### API-22 — POST /api/v1/checkout
**Purpose:** تحويل السلة لطلب. **أهم endpoint في النظام**: كل خطوة جوه transaction واحدة (`I-03`).
**Roles allowed:** عام (`visitor` أو `customer`). **Ownership rule:** `address_id` بيتطلب session وعنوان بتاع العميل.
**Request:** header: `Idempotency-Key` (UUID، مطلوب). body: `customer: {name (2..80)، phone}`، `address: AddressInput` **أو** `address_id` (int)، `payment_method` (من `payment_method` ومفعّلة)، `notes` (≤255، اختياري)، `accepts_marketing` (bool)، `utm: {source, medium, campaign}` (اختياري، كل حقل ≤100، `BD-16`).
**Processing steps:**
1. Authenticate: `resolve_cart` (مطلوبة، وإلا `CART_EMPTY`). Throttle: `checkout`.
2. Authorize: لو `address_id` ← لازم session والعنوان بتاعه وإلا `NOT_FOUND`.
3. Validate: الرقم بيتطبّع E.164 (`INVALID_PHONE`)، العنوان (`area` تابعة لـ`governorate`، `street` 3..255، `landmark` 2..150)، `Idempotency-Key` UUID.
4. Business logic (`orders/services/checkout.py`، داخل `transaction.atomic`):
   1. **Idempotency:** `INSERT` في `core_idempotencykey` (`scope=checkout`). لو الصف موجود ومكتمل: نفس `request_hash` ← بنرجّع الرد القديم مع `Idempotent-Replayed: true`، و`request_hash` مختلف ← `IDEMPOTENCY_CONFLICT`. (الطلب المتزامن بيستنى الأول يعمل commit عند الـ unique index.)
   2. بنتأكد إن السلة `active` وفيها بنود وإلا `CART_EMPTY`.
   3. الرقم في `customers_blockedphone` ← `PHONE_BLOCKED` (قبل أي حجز).
   4. طريقة الدفع مفعّلة (`API-01`) وإلا `PAYMENT_METHOD_DISABLED`. لو COD والإجمالي > `cod_max_order_piasters` ← `PAYMENT_METHOD_DISABLED` (`details[0].code = COD_LIMIT`).
   5. العنوان: منطقة شحن نشطة للمحافظة وإلا `SHIPPING_UNAVAILABLE`.
   6. الأسعار: `cart.pricing.compute()` بأسعار Variants الحالية (**مش** من المتصفح، `I-24`)، والكوبون بيتأكد منه تاني بما فيه حد الاستخدام لكل رقم (`COUPON_INVALID`)، والـ bundles ورسوم الهدية والشحن و`payment_adjustment`.
   7. **القفل:** `select_for_update` على صفوف `inventory_inventoryitem` للـ variants **مرتبة بـ `variant_id`**، وعلى الكوبون وعلبة الهدية (لو `stock` مش `null`). المتاح < المطلوب ← `OUT_OF_STOCK` (`details` فيه الـ variants).
   8. `customers.services.get_or_create_by_phone()` (بيحط الاسم لو فاضي، و`marketing_opt_in` لو `accepts_marketing`).
   9. الطلب: رقم من `numbering.py`، الحالة `awaiting_confirmation` (COD) أو `awaiting_payment` (غيره)، snapshots العميل والعنوان، الأعمدة المالية (`I-04`)، `OrderItem`s بـ snapshots (`I-14`)، `OrderStatusEvent` الأول.
   10. المخزون: `inventory.services.reserve()` ← `reserved += qty` + `StockMovement(reserve)`.
   11. الكوبون: `promotions.services.redeem()` ← `CouponRedemption` و`used_count += 1`.
   12. الهدية: `gifting.services.attach_gift()` ← `OrderGift` (ونقص `stock` العلبة).
   13. الدفعة: `payments.services.create_payment()` ← `Payment(pending)` بـ `expires_at` (أونلاين: `online_payment_timeout_minutes`، InstaPay: `transfer_proof_timeout_hours`، COD: `null`).
   14. السلة ← `converted`.
   15. `order_token` = signed token `order_view` (`core.tokens`). و`next_step`: COD ← `confirm_on_whatsapp`، `card`/`wallet`/`apple_pay`/`installment` ← `pay_online`، `instapay_manual` ← `upload_transfer_proof`.
   16. بنملي `response_*` في صف الـ idempotency.
5. Database operations: **قراءة:** T-42، T-43، T-18، T-20، T-32، T-24، T-25، T-26، T-10، T-22، T-34، T-35، T-36، T-37، T-38، T-39. **كتابة (كلها في transaction واحدة):** T-01، T-21، T-44، T-45، T-46، T-32، T-33، T-34، T-35، T-38، T-40، T-29، T-42.
6. Side effects: بعد الـ commit (`on_commit`): حدث `order.placed` (← رسالة `order_confirm_cod` لو COD). لو أي مخزون عدّى الصفر ← `catalog.changed` للمنتج. **مفيش نداء خارجي جوه الـ request.**
**Response:** `201` `{order: {number}, order_token, next_step}`.
**Errors:** `VALIDATION_FAILED` (400، `INVALID_PHONE`، `REQUIRED`...)؛ `CART_EMPTY` (400)؛ `SHIPPING_UNAVAILABLE` (400)؛ `PAYMENT_METHOD_DISABLED` (400)؛ `COUPON_INVALID` (400)؛ `PHONE_BLOCKED` (403)؛ `NOT_FOUND` (404، `address_id` مش بتاعه)؛ `OUT_OF_STOCK` (409)؛ `GIFT_UNAVAILABLE` (409)؛ `IDEMPOTENCY_CONFLICT` (409)؛ `RATE_LIMITED` (429).
**Called by:** P-06.
**Files involved:** `orders/views.py`، `services/checkout.py`، `numbering.py`، `core/idempotency.py`، `cart/pricing.py`، `inventory/services.py`، `promotions/services.py`، `gifting/services.py`، `payments/services.py`، `customers/services.py`؛ الاختبارات: `tests/orders/test_checkout.py`، `test_checkout_idempotency.py`، `test_cod_flow.py`، `tests/inventory/test_concurrency.py`.

### API-23 — GET /api/v1/orders/{number}
**Purpose:** بيانات الطلب بعد الإنشاء (للشكر، ودفع الإيصال، ونتيجة الدفع).
**Roles allowed:** حامل signed token `order_view` للطلب ده. **Ownership rule:** رقم الطلب في الـ token = رقم الطلب في الـ path.
**Request:** path: `number`. header: `X-Signed-Token`.
**Processing steps:**
1. Authenticate: `core.tokens.verify(token, purpose="order_view", subject=number)`: توقيع غلط أو لطلب تاني ← `SIGNATURE_INVALID`، منتهي ← `LINK_EXPIRED`.
2. Business logic: `selectors.get_order_view(number)`: `phone_masked` (`+20 10******78`)، `payment.instructions` **بس** لو الطريقة `instapay_manual` والدفعة `pending`، `next_step` حسب الحالة (`awaiting_payment` أونلاين ← `pay_online`، InstaPay ← `upload_transfer_proof` ما لم يكن فيه إيصال `submitted`، `awaiting_confirmation` ← `confirm_on_whatsapp`، غير كده `none`)، `can_request_return` (`delivered` وخلال `return_window_days`)، `timeline` من T-46، `tracking` من الشحنة النشطة، و`payment.last_attempt: {status, failure_code}|null` (آخر محاولة دفع أونلاين، عشان P-07 يفرّق بين "لسه بيتأكد" و"فشلت") (`BD-19`).
3. Database operations: قراءة T-44، T-45، T-46، T-29، T-31، T-27، T-40.
**Response:** `200` `OrderView`.
**Errors:** `SIGNATURE_INVALID` (403)، `LINK_EXPIRED` (410)، `NOT_FOUND` (404).
**Called by:** P-07 (polling كل 3 ثواني لحد 30)، P-08، P-09.
**Files involved:** `orders/views.py`، `selectors.py`، `serializers.py`، `core/tokens.py`.

### API-24 — POST /api/v1/orders/{number}/payment/start
**Purpose:** بدء (أو إعادة) دفع أونلاين عبر Paymob Hosted Checkout.
**Roles allowed:** signed token `order_view`. **Ownership rule:** نفس `API-23`.
**Request:** path: `number`. body: `method` (`card`/`wallet`/`apple_pay`/`installment`).
**Processing steps:**
1. Authenticate: signed token.
2. Validate: `method` من القيم الأربع.
3. Business logic (`payments.services.start_payment`): (أ) الطلب `awaiting_payment` والدفعة `pending` وطريقتها أونلاين، وإلا `ORDER_NOT_PAYABLE`. (ب) `method` مفعّلة وإلا `PAYMENT_METHOD_DISABLED`. (ج) **تبديل الطريقة** مسموح بين الطرق الأونلاين لو `adjustment_piasters` متساوي (إجمالي الطلب ما يتغيرش)، وإلا `PAYMENT_METHOD_DISABLED` (`details[0].code = ADJUSTMENT_MISMATCH`). (د) بنعمل `PaymentAttempt(created)` ونعمل commit. (هـ) بنادي `PaymobAdapter.create_intention()` **بره أي transaction** (timeout: اتصال 5 ثواني وقراءة 15). المبلغ = إجمالي الطلب بالقروش ومجموع بنود الـ intention = المبلغ (`I-23`)، و`special_reference = {number}-{attempt.id}`، و`notification_url` و`redirection_url` من `PUBLIC_SITE_URL`. (و) نجاح ← بنحدّث الـ attempt والدفعة (`provider_order_id`) وبنبني `payment_url` (unified checkout بالـ public key والـ client secret). فشل أو timeout ← `attempt = failed` و`UPSTREAM_UNAVAILABLE`.
4. Database operations: قفل وقراءة T-29، كتابة T-30، وتحديث T-29.
5. Side effects: نداء Paymob (`POST /v1/intention/`، بـ `Authorization: Token <secret_key>`) ✅. الـ `client_secret` مش بيتخزن.
**Response:** `200` `{payment_url, expires_at}`.
**Errors:** `SIGNATURE_INVALID`، `LINK_EXPIRED`، `NOT_FOUND`، `ORDER_NOT_PAYABLE` (409)، `PAYMENT_METHOD_DISABLED` (400)، `UPSTREAM_UNAVAILABLE` (502).
**Called by:** P-06 (مباشرة بعد `API-22` لو `next_step = pay_online`)، P-07 (إعادة محاولة).
**Files involved:** `orders/views.py`، `payments/services.py`، `adapters/paymob.py`، `adapters/registry.py`، `tests/payments/test_paymob_adapter.py`.

### API-25 — POST /api/v1/orders/{number}/transfer-proof
**Purpose:** رفع إيصال تحويل InstaPay.
**Roles allowed:** signed token `order_view`.
**Request:** path: `number`. `multipart/form-data`: `proof_image` (jpeg أو png أو webp، ≤ 5MB، اختياري)، `reference` (≤64، اختياري). لازم واحد على الأقل.
**Processing steps:**
1. Authenticate: signed token. Throttle: `transfer_proof` (10 في الساعة لكل طلب).
2. Validate: واحد على الأقل (`REQUIRED`)، الحجم (`FILE_TOO_LARGE`)، النوع **بالمحتوى** بـ Pillow مش بالامتداد (`UNSUPPORTED_FILE_TYPE`).
3. Business logic (`payments.services.record_transfer_proof`): الدفعة `instapay_manual` و`pending` وإلا `ORDER_NOT_PAYABLE`. الصورة بتعدّي على `core.images` (إزالة EXIF، تصغير لأقصى 2000 بكسل)، وبتتخزن في bucket **الخاص** بمسار `receipts/{number}/{uuid}.jpg`. بنعمل `TransferProof(submitted)`.
4. Database operations: قراءة T-29 وكتابة T-31.
5. Side effects: رفع الملف لـ R2. حدث `payment.proof_submitted` ← إيميل تنبيه للأدمن (`BD-13`).
**Response:** `200` `{status: "submitted"}`.
**Errors:** `SIGNATURE_INVALID`، `LINK_EXPIRED`، `NOT_FOUND`، `ORDER_NOT_PAYABLE` (409)، `VALIDATION_FAILED` (400)، `FILE_TOO_LARGE` (413)، `UNSUPPORTED_FILE_TYPE` (415)، `RATE_LIMITED` (429).
**Called by:** P-08.
**Files involved:** `orders/views.py`، `payments/services.py`، `core/images.py`، `core/storage.py`، `tests/payments/test_transfer_proof.py`.

### API-26 — GET /api/v1/orders/track
**Purpose:** تتبع طلب برقمه والموبايل (أو بالـ token).
**Roles allowed:** عام. **Ownership rule:** الموبايل لازم يطابق، أو الـ token يطابق الرقم.
**Request:** query: `number` (مطلوب) + (`phone` أو `t`).
**Processing steps:**
1. Throttle: `track` (20 في الدقيقة لكل IP).
2. Validate: `number` + واحد من (`phone`، `t`) بالظبط وإلا `VALIDATION_FAILED`.
3. Business logic: لو `t` ← تحقق signed token (`order_view`) لنفس الرقم. لو `phone` ← بيتطبّع ويتقارن بـ `customer_phone` الطلب. **أي فشل (رقم غير موجود، موبايل مش مطابق) بيرد نفس `NOT_FOUND` بنفس الـ body** عشان ما نكشفش وجود طلب. بيبني `TrackView` من غير العنوان ولا البنود.
4. Database operations: قراءة T-44، T-46، T-27.
**Response:** `200` `TrackView`.
**Errors:** `VALIDATION_FAILED` (400)، `NOT_FOUND` (404)، `LINK_EXPIRED` (410، لو `t` منتهي)، `RATE_LIMITED` (429).
**Called by:** P-10.
**Files involved:** `orders/views.py`، `selectors.py`، `core/tokens.py`، `tests/orders/test_tracking.py`.


### 8.6 الدخول (OTP)

### API-27 — POST /api/v1/auth/otp/request
**Purpose:** طلب كود دخول على واتساب.
**Roles allowed:** عام. **Ownership rule:** مفيش.
**Request:** body: `phone` (نص، أي صيغة مصرية).
**Processing steps:**
1. Throttle: `otp_request_phone` (5 في الساعة) و`otp_request_ip` (20 في الساعة).
2. Validate: الرقم بيتطبّع E.164 (`INVALID_PHONE` لو مش رقم موبايل مصري).
3. Business logic (`customers.otp.request_code`): (أ) لو فيه challenge `pending` للرقم اتعمل من أقل من 60 ثانية ← مبنعملش واحد جديد، بنرجّع نفسه والمتبقي من الـ 60 ثانية في `resend_after_seconds`. (ب) غير كده: كود 6 أرقام بـ `secrets.randbelow`، و`code_hash = HMAC-SHA256(code)` بسر مشتق من `DJANGO_SECRET_KEY`، وصف `OTPChallenge(pending)` بـ `expires_at = now + 5 دقايق`. (ج) **الرد ثابت الشكل** سواء الرقم عميل موجود أو لأ، وسواء القالب اتبعت أو لأ (ما نكشفش حاجة).
4. Database operations: قراءة وكتابة T-23. **الـ customer ما بيتعملش هنا.**
5. Side effects: بعد الـ commit، مهمة `notifications` تبعت قالب `otp_login` (Authentication) بالكود. الكود **مش بيتسجل** في `core_notificationlog.params` (بيتخزن `"***"`) ولا في أي لوج.
**Response:** `200` `{challenge_id, expires_in_seconds: 300, resend_after_seconds: 60}` (`challenge_id` = `public_id`).
**Errors:** `VALIDATION_FAILED` (400، `INVALID_PHONE`)، `RATE_LIMITED` (429).
**Called by:** P-17، P-09 (dialog "احفظ بياناتك").
**Files involved:** `customers/views.py`، `otp.py`، `services.py`، `notifications/services.py`، `core/throttling.py`، `tests/customers/test_otp.py`، `test_auth_api.py`.

### API-28 — POST /api/v1/auth/otp/verify
**Purpose:** تأكيد الكود وفتح session للعميل.
**Roles allowed:** عام.
**Request:** body: `challenge_id` (UUID)، `code` (6 أرقام). header اختياري: `X-Cart-Token`.
**Processing steps:**
1. Throttle: `otp_verify_phone` (10 في الساعة).
2. Validate: الشكل.
3. Business logic (`customers.otp.verify_code`، داخل `atomic`): (أ) بنجيب الـ challenge بالـ `public_id` بـ `select_for_update`؛ مش موجود ← `OTP_INVALID` (نفس رد الغلط). (ب) `status ≠ pending` أو `expires_at` عدّى ← بنعلّمه `expired` و`OTP_EXPIRED`. (ج) `attempts ≥ 5` أو `locked` ← `OTP_LOCKED`. (د) مقارنة constant-time بين `HMAC(code)` والمخزّن. غلط ← `attempts += 1`، ولو بقت 5 ← `locked` و`OTP_LOCKED`، غير كده `OTP_INVALID`. (هـ) صح ← `verified`، و`get_or_create_by_phone`، و`last_login_at`، و**session جديدة** (`SessionStore`، مفتاح جديد دايمًا، بتخزن `customer_id` و`created_at`).
4. Database operations: كتابة T-23، T-21، وجدول `django_session`.
5. Side effects: حدث `customer.logged_in` بـ `{customer_id, cart_token}` ← `cart` و`wishlist` بيدمجوا السلة والمفضلة (`BD-13`).
**Response:** `200` `{customer: Customer, session_token}` (الـ BFF بيشيل `session_token` ويحطه في كوكي `sf_session`).
**Errors:** `OTP_INVALID` (400)، `OTP_EXPIRED` (400)، `OTP_LOCKED` (429)، `VALIDATION_FAILED` (400)، `RATE_LIMITED` (429).
**Called by:** P-17، P-09.
**Files involved:** `customers/views.py`، `otp.py`، `services.py`، `authentication.py`، `cart/handlers.py`، `wishlist/handlers.py`، `tests/customers/test_otp.py`، `test_auth_api.py`.

### API-29 — POST /api/v1/auth/logout
**Purpose:** إنهاء الـ session.
**Roles allowed:** `customer`.
**Request:** مفيش.
**Processing steps:**
1. Authenticate: `SessionTokenAuthentication`. **مفيش session ← `204` برضه** (idempotent، عشان الـ frontend ما يتعاملش مع خطأ).
2. Business logic: حذف الـ session من `django_session`.
**Response:** `204`.
**Errors:** مفيش (غير `FORBIDDEN` للسر الداخلي).
**Called by:** P-21، الـ header.
**Files involved:** `customers/views.py`، `authentication.py`.

### API-30 — GET /api/v1/auth/me
**Purpose:** مين مسجّل دخول دلوقتي (لحالة الـ header).
**Roles allowed:** عام.
**Request:** مفيش.
**Processing steps:**
1. Authenticate: `SessionTokenAuthentication` بشكل **اختياري**. الـ session صالحة لو موجودة في `django_session`، وعمرها المطلق (من `created_at`) أقل من 90 يوم، والـ customer `is_active`. الـ sliding (30 يوم) بيتجدد على الاستخدام، وبحد أقصى كتابة واحدة في الساعة.
2. Business logic: بيرجّع الـ customer أو `null`.
**Response:** `200` `{customer: Customer|null}` (مش `401`).
**Errors:** مفيش.
**Called by:** الـ header (client-side)، P-21.
**Files involved:** `customers/views.py`، `authentication.py`، `serializers.py`.

### 8.7 حساب العميل (Session)

### API-31 — PATCH /api/v1/me
**Purpose:** تعديل اسم العميل.
**Roles allowed:** `customer`. **Ownership rule:** بيعدّل نفسه بس.
**Request:** body: `name` (1..80 بعد `strip`).
**Processing steps:**
1. Authenticate: session إلزامية (`401 UNAUTHENTICATED`). 2. Validate: الطول. 3. Business logic: تحديث `name`. 4. Database operations: كتابة T-21.
**Response:** `200` `Customer`.
**Errors:** `UNAUTHENTICATED` (401)، `VALIDATION_FAILED` (400).
**Called by:** P-21.
**Files involved:** `customers/views.py`، `services.py`، `serializers.py`.

### API-32 — GET /api/v1/me/orders
**Purpose:** قائمة طلبات العميل.
**Roles allowed:** `customer`. **Ownership rule:** طلبات `customer_id` بتاع الـ session فقط.
**Request:** query: `page`، `page_size`.
**Processing steps:**
1. Authenticate: session إلزامية.
2. Business logic: `orders.selectors.list_customer_orders(customer)` بالأحدث، مع `item_count` (aggregate) و`first_item_media` (أول `OrderItem.image` كـ `ImageRef`). عدد الـ queries ثابت.
3. Database operations: قراءة T-44، T-45.
**Response:** `200` قائمة مقسّمة `items: [OrderSummary]`.
**Errors:** `UNAUTHENTICATED` (401).
**Called by:** P-18.
**Files involved:** `orders/views.py`، `selectors.py`، `serializers.py`.

### API-33 — GET /api/v1/me/orders/{number}
**Purpose:** تفاصيل طلب للعميل المسجّل.
**Roles allowed:** `customer`. **Ownership rule:** `order.customer_id` = العميل، وإلا `404` (مش `403`).
**Request:** path: `number`.
**Processing steps:**
1. Authenticate: session إلزامية. 2. Business logic: نفس `selectors.get_order_view` بتاع `API-23`. 3. Database operations: نفس `API-23`.
**Response:** `200` `OrderView`.
**Errors:** `UNAUTHENTICATED` (401)، `NOT_FOUND` (404).
**Called by:** P-19.
**Files involved:** `orders/views.py`، `selectors.py`.

### API-34 — GET /api/v1/me/addresses
**Purpose:** العناوين المحفوظة.
**Roles allowed:** `customer`. **Ownership rule:** عناوين العميل فقط.
**Request:** query: `lang` (لأسماء المحافظة والمنطقة).
**Processing steps:** 1. Authenticate: session إلزامية. 2. Business logic: العناوين بالافتراضي أولًا ثم الأحدث، مع أسماء المحافظة والمنطقة. 3. Database operations: قراءة T-22، T-08، T-10.
**Response:** `200` `{items: [Address]}`.
**Errors:** `UNAUTHENTICATED`.
**Called by:** P-20، P-06.
**Files involved:** `customers/views.py`، `selectors.py`، `serializers.py`، `tests/customers/test_addresses_api.py`.

### API-35 — POST /api/v1/me/addresses
**Purpose:** إضافة عنوان.
**Roles allowed:** `customer`.
**Request:** body: `AddressInput` + `is_default` (bool).
**Processing steps:**
1. Authenticate: session إلزامية.
2. Validate: `area_id` تابعة لـ `governorate_id`، و`street` 3..255، و`landmark` 2..150، و`notes` ≤255.
3. Business logic (داخل `atomic`): حد أقصى 10 عناوين للعميل (`OUT_OF_RANGE` على الجسم). أول عنوان بيبقى افتراضي تلقائيًا. `is_default=true` بيشيل الافتراضي من الباقي (القيد الجزئي `UNIQUE WHERE is_default` بيحمي).
4. Database operations: كتابة T-22.
**Response:** `201` `Address`.
**Errors:** `UNAUTHENTICATED`، `VALIDATION_FAILED`.
**Called by:** P-20.
**Files involved:** `customers/views.py`، `services.py`، `serializers.py`.

### API-36 — PATCH /api/v1/me/addresses/{id}
**Purpose:** تعديل عنوان.
**Roles allowed:** `customer`. **Ownership rule:** العنوان بتاع العميل وإلا `404`.
**Request:** path: `id`. body: أي حقول من `AddressInput` + `is_default`.
**Processing steps:** 1. Authenticate: session. 2. Validate: نفس `API-35` (لو اتغيّرت المحافظة أو المنطقة لازم الاتنين متسقين). 3. Business logic: تحديث، و`is_default` بنفس قاعدة `API-35`. 4. Database operations: كتابة T-22. الطلبات القديمة مش بتتأثر (snapshot).
**Response:** `200` `Address`.
**Errors:** `UNAUTHENTICATED`، `NOT_FOUND`، `VALIDATION_FAILED`.
**Called by:** P-20.
**Files involved:** `customers/views.py`، `services.py`.

### API-37 — DELETE /api/v1/me/addresses/{id}
**Purpose:** حذف عنوان.
**Roles allowed:** `customer`. **Ownership rule:** نفس `API-36`.
**Request:** path: `id`.
**Processing steps:** 1. Authenticate: session. 2. Business logic: حذف العنوان. لو كان الافتراضي، أحدث عنوان متبقي بيبقى الافتراضي. 3. Database operations: كتابة T-22.
**Response:** `204`.
**Errors:** `UNAUTHENTICATED`، `NOT_FOUND`.
**Called by:** P-20.
**Files involved:** `customers/views.py`، `services.py`.

### API-38 — POST /api/v1/me/orders/{number}/return
**Purpose:** طلب استرجاع أو استبدال.
**Roles allowed:** `customer`. **Ownership rule:** الطلب بتاع العميل وإلا `404`.
**Request:** path: `number`. body: `type` (`exchange`/`refund`)، `reason_code`، `reason_note` (≤500، اختياري)، `items` (1..20 عنصر `{order_item_id, quantity ≥ 1}`).
**Processing steps:**
1. Authenticate: session إلزامية.
2. Validate: الشكل، و`order_item_id` كلها تابعة للطلب، ومفيش بند مكرر.
3. Business logic (`orders/services/returns.py`، داخل `atomic`): (أ) الطلب `delivered` وإلا `RETURN_WINDOW_CLOSED` (`details[0].code = NOT_DELIVERED`). (ب) `now ≤ delivered_at + return_window_days` وإلا `RETURN_WINDOW_CLOSED`. (ج) بنقفل صفوف البنود (`select_for_update`)، والكمية ≤ (كمية البند − مجموع كميات طلبات استرجاع تانية مش `rejected`) وإلا `VALIDATION_FAILED` (`OUT_OF_RANGE` على `items.<id>.quantity`) (`I-21`). (د) ننشئ `ReturnRequest(requested)` والبنود.
4. Database operations: قراءة T-44، T-45، T-47، T-48، وكتابة T-47، T-48.
5. Side effects: حدث `return.requested` ← تنبيه للأدمن.
**Response:** `201` `ReturnView`.
**Errors:** `UNAUTHENTICATED` (401)، `NOT_FOUND` (404)، `RETURN_WINDOW_CLOSED` (409)، `VALIDATION_FAILED` (400).
**Called by:** P-19.
**Files involved:** `orders/views.py`، `services/returns.py`، `tests/orders/test_returns.py`.

### API-39 — GET /api/v1/me/rewards
**Purpose:** أكواد المكافأة وكود الإحالة.
**Roles allowed:** `customer`. **Ownership rule:** أكواد العميل فقط.
**Request:** مفيش.
**Processing steps:**
1. Authenticate: session إلزامية. 2. Business logic: لو `modules.loyalty` مقفول ← `MODULE_DISABLED`. بنجيب `RewardCoupon`s للعميل مع بيانات الكوبون وحالة الاستخدام (`used_at` من `CouponRedemption` غير المحررة). كود الإحالة: لو العميل عنده طلب `delivered` ومفيش `Referral` له، `loyalty.services.ensure_referral()` بتنشئه (كوبون `percent` بنسبة من `LOYALTY_REFERRAL_DISCOUNT_PERCENT` في الـ settings، افتراضي 10 *(افتراض)*). 3. Database operations: قراءة T-53، T-34، T-35، T-54، وكتابة (لو أول مرة) T-34، T-54.
**Response:** `200` `{items: [{code, kind, value, min_order_piasters, expires_at|null, used_at|null, source}], referral_code|null}`. **تعديل على العقد (`BD-18`):** `kind` و`value` و`min_order_piasters` بدل `description` النصي، لأن الـ backend مش بيرجّع نص عربي (`LD-13`).
**Errors:** `UNAUTHENTICATED` (401)، `MODULE_DISABLED` (404).
**Called by:** P-21.
**Files involved:** `loyalty/views.py`، `services.py`، `selectors.py`، `serializers.py`، `tests/loyalty/test_rewards.py`.

### 8.8 المفضلة وتنبيهات الرجوع

### API-40 — GET /api/v1/wishlist
**Purpose:** المفضلة.
**Roles allowed:** عام بهوية: session أو `X-Cart-Token`. **Ownership rule:** عناصر الهوية دي فقط.
**Request:** query: `lang`.
**Processing steps:**
1. Authenticate: `owner = customer` لو فيه session، وإلا `cart_token` لو موجود، وإلا مفيش هوية ← قائمة فاضية.
2. Business logic: لو `modules.wishlist` مقفول ← `MODULE_DISABLED`. العناصر بالأحدث، ومنتجها `published` (المؤرشف بيتخفي). كل عنصر `{product: ProductCard, variant_id|null, added_at}`.
3. Database operations: قراءة T-51، T-17 (+ تحميل `ProductCard` بنفس selector `API-07`).
**Response:** `200` `{items: [...]}`.
**Errors:** `MODULE_DISABLED` (404).
**Called by:** P-13. (أيقونات القلب في P-02/P-03/P-04 بتستخدم نفس النداء client-side.)
**Files involved:** `wishlist/views.py`، `selectors.py`، `serializers.py`، `tests/wishlist/test_wishlist_api.py`.

### API-41 — POST /api/v1/wishlist
**Purpose:** إضافة منتج للمفضلة.
**Roles allowed:** عام بهوية (session أو `X-Cart-Token`).
**Request:** body: `product_id` (int)، `variant_id` (int أو `null`).
**Processing steps:**
1. Authenticate: بدون هوية ← `401 UNAUTHENTICATED` (الـ BFF بينشئ سلة الأول عبر `API-13` فبتبقى فيه هوية).
2. Validate: المنتج `published` وإلا `NOT_FOUND`، والـ `variant_id` تابع للمنتج.
3. Business logic: `INSERT ... ON CONFLICT DO NOTHING` على الـ unique المناسب (idempotent). حد أقصى 200 عنصر للهوية (`OUT_OF_RANGE`).
4. Database operations: كتابة T-51.
**Response:** `201` `{status: "added"}` (حتى لو كان موجود).
**Errors:** `UNAUTHENTICATED`، `NOT_FOUND`، `MODULE_DISABLED`، `VALIDATION_FAILED`.
**Called by:** P-02، P-03، P-04.
**Files involved:** `wishlist/views.py`، `services.py`.

### API-42 — DELETE /api/v1/wishlist/{product_id}
**Purpose:** إزالة منتج من المفضلة.
**Roles allowed:** عام بهوية.
**Request:** path: `product_id`.
**Processing steps:** 1. Authenticate: هوية (وإلا `401`). 2. Business logic: حذف الصف لو موجود (idempotent). 3. Database operations: حذف من T-51.
**Response:** `204`.
**Errors:** `UNAUTHENTICATED`، `MODULE_DISABLED`.
**Called by:** P-02، P-03، P-04، P-13.
**Files involved:** `wishlist/views.py`، `services.py`.

### API-43 — POST /api/v1/stock-alerts
**Purpose:** "أبلغني لما يرجع" لـ Variant خلصان.
**Roles allowed:** عام. **Ownership rule:** مفيش.
**Request:** body: `variant_id` (int)، `phone` (نص أو `null`)، `consent` (bool، لازم `true`).
**Processing steps:**
1. Throttle: `stock_alert` (10 في الساعة لكل IP).
2. Validate: `consent` لازم `true` (`REQUIRED` على `consent`). الرقم: لو فيه session بيتاخد من العميل (والـ body بيتتجاهل)، غير كده `phone` مطلوب ويتطبّع (`INVALID_PHONE`).
3. Business logic: `modules.wishlist` مقفول ← `MODULE_DISABLED`. الـ Variant نشط ومنتجه `published`. **لازم يكون خلصان فعلًا** (المتاح = 0) وإلا `VALIDATION_FAILED` (`INVALID_CHOICE` على `variant_id`). اشتراك نشط واحد لكل (variant، رقم) (idempotent).
4. Database operations: قراءة T-18، T-32، وكتابة T-52 (`consent_at = now`).
**Response:** `201` `{status: "subscribed"}`.
**Errors:** `VALIDATION_FAILED` (400)، `NOT_FOUND` (404)، `MODULE_DISABLED` (404)، `RATE_LIMITED` (429).
**Called by:** P-04، P-13.
**Files involved:** `wishlist/views.py`، `services.py`، `inventory/selectors.py`.

### 8.9 التقييمات

### API-44 — GET /api/v1/reviews/prepare
**Purpose:** البنود اللي ينفع تتقيّم في الطلب (لصفحة التقييم).
**Roles allowed:** signed token `review`. **Ownership rule:** رقم الطلب جوه الـ token.
**Request:** header: `X-Signed-Token`.
**Processing steps:**
1. Authenticate: `core.tokens.verify(token, purpose="review")` ← الرقم من الـ token. `SIGNATURE_INVALID` أو `LINK_EXPIRED`.
2. Business logic: `modules.reviews` مقفول ← `MODULE_DISABLED`. الطلب لازم `delivered` وإلا `NOT_FOUND`. البنود مع `already_reviewed` (وجود `Review` للبند).
3. Database operations: قراءة T-44، T-45، T-49.
**Response:** `200` `{order_number, items: [{order_item_id, product: {slug, title}, media: ImageRef|null, variant_label, already_reviewed}]}`.
**Errors:** `SIGNATURE_INVALID` (403)، `LINK_EXPIRED` (410)، `NOT_FOUND` (404)، `MODULE_DISABLED` (404).
**Called by:** P-14.
**Files involved:** `reviews/views.py`، `selectors.py`، `core/tokens.py`.

### API-45 — POST /api/v1/reviews
**Purpose:** إرسال تقييم بصور، بيدخل للمراجعة قبل النشر.
**Roles allowed:** signed token `review`.
**Request:** `multipart/form-data`: `order_item_id` (int)، `rating` (1..5)، `text` (≤1000، اختياري)، `photos` (حتى 4 ملفات jpeg/png/webp، ≤5MB للملف).
**Processing steps:**
1. Authenticate: signed token `review`. Throttle: `review_upload` (5 في الساعة).
2. Validate: `order_item_id` تابع للطلب اللي في الـ token (وإلا `NOT_FOUND`). الصور: العدد والحجم (`FILE_TOO_LARGE`) والنوع **بالمحتوى** (`UNSUPPORTED_FILE_TYPE`).
3. Business logic (`reviews.services.submit_review`، داخل `atomic`): (أ) الطلب `delivered`. (ب) البند لسه ما اتقيّمش وإلا `ALREADY_REVIEWED` (والقيد `UNIQUE (order_item_id)` بيحمي من التزامن). (ج) كل صورة بتعدّي على `core.images` (إزالة EXIF، تصغير) وبتتخزن باسم UUID في الـ bucket العام. (د) `Review(pending)` بـ `customer_first_name` (أول كلمة من اسم العميل) و`variant_label` من البند و`product_id`.
4. Database operations: كتابة T-49، T-50.
5. Side effects: رفع الصور لـ R2. حدث `review.submitted` ← تنبيه للأدمن.
**Response:** `201` `{status: "pending_review"}`.
**Errors:** `SIGNATURE_INVALID`، `LINK_EXPIRED`، `NOT_FOUND`، `MODULE_DISABLED`، `ALREADY_REVIEWED` (409)، `VALIDATION_FAILED` (400)، `FILE_TOO_LARGE` (413)، `UNSUPPORTED_FILE_TYPE` (415)، `RATE_LIMITED` (429).
**Called by:** P-14.
**Files involved:** `reviews/views.py`، `services.py`، `core/images.py`، `core/storage.py`.

### 8.10 الهدايا

### API-46 — GET /api/v1/gift/options
**Purpose:** العلب والكروت المتاحة وأسعارها.
**Roles allowed:** عام.
**Request:** query: `lang`.
**Processing steps:**
1. Business logic: لو `gift_lite` و`gift_builder` الاتنين مقفولين ← `MODULE_DISABLED`. `lite_fee_piasters` = سعر علبة `is_lite` (أو 0). `boxes`/`cards` بيرجعوا فقط لو `gift_builder` مفعّل (غير كده `[]`): النشطين بترتيب `sort_order`، `in_stock` = `stock` `null` أو > 0. `message_max_length` = 200.
2. Database operations: قراءة T-38، T-39.
**Response:** `200` `{lite_fee_piasters, message_max_length: 200, boxes: [{id, title, media: ImageRef|null, fee_piasters, in_stock}], cards: [{id, title, media: ImageRef|null, fee_piasters}]}`.
**Errors:** `MODULE_DISABLED` (404).
**Called by:** P-04، P-06، P-11.
**Files involved:** `gifting/views.py`، `selectors.py`، `serializers.py`، `tests/gifting/test_gifting.py`.

### API-47 — POST /api/v1/gift/quote
**Purpose:** تسعير هدية قبل الإضافة للسلة (لـ Gift Builder).
**Roles allowed:** عام.
**Request:** body: `items` (1..10 عنصر `{variant_id, quantity}`)، `box_id` (أو `null`)، `card_id` (أو `null`).
**Processing steps:**
1. Validate: الشكل.
2. Business logic: `modules.gift_builder` مقفول ← `MODULE_DISABLED`. كل Variant متاح بالكمية (`OUT_OF_STOCK`) ومنتجه `gift_eligible`. العلبة والكارت نشطين وفي مخزون (`GIFT_UNAVAILABLE`). `items_total` = أسعار الـ Variants الحالية × الكميات (**من غير** bundles ولا كوبون)، و`gift_fee` = سعر العلبة + سعر الكارت.
3. Database operations: قراءة T-18، T-32، T-38، T-39. مفيش كتابة.
**Response:** `200` `{items_total_piasters, gift_fee_piasters, total_piasters}`.
**Errors:** `VALIDATION_FAILED` (400)، `OUT_OF_STOCK` (409)، `GIFT_UNAVAILABLE` (409)، `MODULE_DISABLED` (404).
**Called by:** P-11.
**Files involved:** `gifting/views.py`، `services.py`.

### API-48 — POST /api/v1/gift/finder
**Purpose:** Quiz الهدية: 3 أسئلة تطلّع 3 اقتراحات.
**Roles allowed:** عام.
**Request:** body: `recipient` (`gift_recipient`)، `budget_max_piasters` (int > 0)، `occasion` (`gift_occasion`).
**Processing steps:**
1. Validate: القيم من الـ enums.
2. Business logic (`gifting/quiz.py` دالة خالصة + مرشحين من `catalog.selectors`): `modules.gift_finder` مقفول ← `MODULE_DISABLED`. (أ) القواعد النشطة اللي `recipient` و`occasion` فيها بتطابق أو فاضية، والميزانية داخل `[budget_min, budget_max]`. (ب) مرشحين: منتجات منشورة ومتوفرة و`gift_eligible` وسعرها ≤ الميزانية، مقيّدة بتصنيف/تشكيلة القاعدة لو محددة. (ج) الترتيب: `priority` القاعدة تنازليًا ثم `units_sold_30d`. بناخد أول 3 مختلفة. (د) لو أقل من 3: بنكمّل بالأكتر مبيعًا تحت الميزانية. (هـ) لو **مفيش ولا واحدة**: بنرجّع أقرب 3 منتجات أعلى من الميزانية (الأرخص) (`flows.md` Flow 4: "يرجع لأقرب ميزانية").
3. Database operations: قراءة T-41، T-17، T-18، T-32. مفيش كتابة.
**Response:** `200` `{suggestions: [ProductCard]}` (حتى 3).
**Errors:** `VALIDATION_FAILED` (400)، `MODULE_DISABLED` (404).
**Called by:** P-12.
**Files involved:** `gifting/views.py`، `quiz.py`، `selectors.py`، `catalog/selectors.py`.

### 8.11 الـ Webhooks والـ Health

### API-49 — POST /webhooks/paymob
**Purpose:** استقبال نتيجة معاملة Paymob (Transaction Processed Callback).
**Roles allowed:** `system` (Paymob). **Ownership rule:** مفيش.
**Request:** query: `hmac` (hex). body: JSON بـ `type: "TRANSACTION"` و`obj` (المعاملة).
**Processing steps:**
1. Authenticate: بنبني النص من **20 حقل بالترتيب ده بالظبط** من `obj`: `amount_cents`، `created_at`، `currency`، `error_occured`، `has_parent_transaction`، `id`، `integration_id`، `is_3d_secure`، `is_auth`، `is_capture`، `is_refunded`، `is_standalone_payment`، `is_voided`، `order.id`، `owner`، `pending`، `source_data.pan`، `source_data.sub_type`، `source_data.type`، `success` ✅ (توثيق Paymob). القيم بتتحوّل لنص (البوليان `true`/`false`) وبتتلزق من غير فواصل، و`HMAC-SHA512` بسر `PAYMOB_HMAC_SECRET`، والمقارنة مع `?hmac=` constant-time. غلط ← `403 SIGNATURE_INVALID` (ومفيش صف في الـ DB، بس لوج تحذير).
2. Business logic: `event_id = "{obj.id}:{success}:{pending}:{is_refunded}:{is_voided}"` (لأن نفس المعاملة بتتبعت بحالات مختلفة). بنسجّل `core_webhookevent` بـ `INSERT ... ON CONFLICT DO NOTHING`: لو موجود ← `200` فورًا. غير كده نرد `200` وبنجدول `payments.tasks.process_paymob_event(event_id)`.
3. الـ task (بعدين، مش في الـ request): بنلاقي الـ attempt بـ `obj.order.id` (= `provider_order_id`) أو `special_reference`. **`amount_cents` لازم يساوي `payment.amount_piasters`** وإلا بنعلّم الحدث `failed` وبنبلّغ الأدمن (ومفيش تغيير حالة). `success = true` و`pending = false` و`is_voided = false` و`is_refunded = false` ← `payments.services.handle_paid()` (الدفعة `paid`، الـ attempt `succeeded`، `transaction_id`) وحدث `payment.paid`. `success = false` و`pending = false` ← الـ attempt `failed` (الدفعة تفضل `pending`) وحدث `payment.failed`. `is_refunded` ← بنسجّل ونبلّغ الأدمن (الاسترداد بيتعمل من لوحة Paymob ويتعلّم يدويًا في P-26) ⚠️ يتأكد في Phase 5.
4. Database operations: كتابة T-03، ثم في الـ task: T-30، T-29.
**Response:** `200` (body فاضي).
**Errors:** `SIGNATURE_INVALID` (403).
**Called by:** Paymob (مش صفحة).
**Files involved:** `payments/webhooks.py`، `adapters/paymob.py`، `tasks.py`، `services.py`، `core/models.py`، `tests/payments/test_payment_webhook.py`، `test_paymob_adapter.py`.

### API-50 — POST /webhooks/bosta
**Purpose:** استقبال إشارة بتغيّر حالة شحنة من Bosta.
**Roles allowed:** `system` (Bosta).
**Request:** JSON (إشارة بس).
**Processing steps:**
1. Authenticate: السر المشترك `BOSTA_WEBHOOK_SECRET` بمقارنة constant-time. **مكان وصوله (header أو query) يتأكد من توثيق Bosta وقت Phase 6 ⚠️**، والـ view بتدعم الاتنين من الأول. غلط ← `403 SIGNATURE_INVALID`.
2. Business logic: `event_id = sha256(canonical(payload))`. تسجيل `core_webhookevent` (dedupe)، `200`، ومهمة `shipping.tasks.process_bosta_event`.
3. الـ task: **الـ payload إشارة مش مصدر الحقيقة** (`tools.md`): بنحدّد الشحنة (`_id` أو `trackingNumber` أو `businessReference` = رقم الطلب)، وبنقرا حالتها الحالية من Bosta API (`adapter.get_status`)، وبنترجمها بـ `status_map.py` وبننادي `shipping.services.apply_status()`: بتسجل `ShipmentEvent` (unique بيمنع التكرار) وتحدّث الشحنة، ولو الحالة الداخلية اتغيرت ← `shipment.status_changed`.
4. Database operations: كتابة T-03، T-27، T-28.
**Response:** `200`.
**Errors:** `SIGNATURE_INVALID` (403).
**Called by:** Bosta.
**Files involved:** `shipping/webhooks.py`، `tasks.py`، `services.py`، `status_map.py`، `adapters/bosta.py`، `tests/shipping/test_shipping_webhook.py`، `test_status_map.py`.

### API-51 — GET /webhooks/whatsapp
**Purpose:** الـ handshake عند تسجيل الـ webhook في Meta.
**Roles allowed:** `system` (Meta).
**Request:** query: `hub.mode`، `hub.verify_token`، `hub.challenge`.
**Processing steps:** 1. Authenticate: `hub.mode = subscribe` و`hub.verify_token` يساوي `WHATSAPP_VERIFY_TOKEN` (constant-time). 2. Business logic: بنرجّع `hub.challenge` كنص.
**Response:** `200` بنص `hub.challenge` (`text/plain`).
**Errors:** `403 SIGNATURE_INVALID` لو الـ token غلط.
**Called by:** Meta.
**Files involved:** `notifications/webhooks.py`، `urls.py`.

### API-52 — POST /webhooks/whatsapp
**Purpose:** استقبال ردود الأزرار وحالات الرسائل.
**Roles allowed:** `system` (Meta).
**Request:** JSON (`entry[].changes[].value`: `messages[]` و/أو `statuses[]`).
**Processing steps:**
1. Authenticate: `X-Hub-Signature-256` = `sha256=` + `HMAC-SHA256(raw body, WHATSAPP_APP_SECRET)`، مقارنة constant-time، على **الـ raw body قبل ما يتـparse** (`request.body`). غلط ← `403 SIGNATURE_INVALID` ⚠️ (يتأكد من docs ميتا).
2. Business logic: كل رسالة وكل حالة بتاخد `event_id` خاص (id الرسالة، أو `status:{id}:{status}`) وبتتسجّل في `core_webhookevent` (dedupe) في نفس الطلب، ونرد `200` ونجدول `notifications.tasks.process_whatsapp_event`.
3. الـ task: (أ) رسالة نوع `button` (ضغطة زر قالب) ⚠️: الـ payload بصيغة `ACTION:ORDER_NUMBER` بيتقسم على أول `:`، و`ACTION` من (`CONFIRM`، `EDIT_ADDRESS`، `CANCEL`) وإلا الحدث `ignored`. بننشر `whatsapp.button_pressed` بـ `{order_number, action, wa_message_id, from_phone}` و`orders.handlers` هي اللي بتتحقق إن `from_phone` = رقم الطلب قبل أي تغيير (حد تاني ما يقدرش يأكد طلبك). (ب) حالة (`sent`/`delivered`/`read`/`failed`): بنحدّث `notifications_notificationlog` بـ `provider_message_id`. (ج) أي نوع رسالة تاني ← `ignored`.
4. Database operations: كتابة T-03، ثم T-13.
**Response:** `200`.
**Errors:** `SIGNATURE_INVALID` (403).
**Called by:** Meta.
**Files involved:** `notifications/webhooks.py`، `tasks.py`، `services.py`، `orders/handlers.py`، `tests/notifications/test_whatsapp_webhook.py`.

### API-53 — GET /health
**Purpose:** فحص صحة سريع لـ Docker وUptime Kuma.
**Roles allowed:** عام (من غير `X-Internal-Secret`).
**Request:** مفيش.
**Processing steps:** 1. Business logic (`config/views.health`): `SELECT 1` على PostgreSQL و`PING` على Redis، كل واحد بـ timeout ثانية. 2. **مفيش تفاصيل** في الرد.
**Response:** `200` `{status: "ok"}`، أو `503` `{status: "degraded"}` لو أي واحد فشل.
**Errors:** `503`.
**Called by:** Uptime Kuma وDocker healthcheck.
**Files involved:** `config/views.py`، `config/urls.py`.

**`API-54`** (`POST /internal/revalidate`) بيتنفذ على Next.js، ومواصفته في `frontend-architecture.md`. الـ backend بيبعتله من `core.tasks.revalidate_storefront` (فصل 12).

### 8.12 تغطية الفصل

| الفحص | النتيجة |
|---|---|
| مواصفات في الفصل ده | **53** (API-01..API-53)، لكل واحدة نفس الـ ID في الـ overview |
| API-54 | في `frontend-architecture.md` (Next.js) |
| endpoint من غير `Files involved` | مفيش |
| endpoint بيكتب على أكتر من جدول | بيذكر الجداول بأرقام T-nn وحدود الـ transaction |


---

## 9. Authentication & Authorization

الملخص في قسم 5 من الـ overview. هنا التنفيذ.

### 9.1 الـ credentials الخمسة وإزاي بتتنفّذ

| # | النوع | الملف | الخطوات | بيفشل بـ |
|---|---|---|---|---|
| 1 | **Internal secret** (Next ← Django) | `core/middleware.py` (`InternalSecretMiddleware`)، `core/permissions.py` | مقارنة `X-Internal-Secret` بـ `INTERNAL_API_SECRET` بـ `hmac.compare_digest` على كل `/api/v1/*`، وبعدها `IsInternalCaller` كدفاع ثاني | `403 FORBIDDEN` |
| 2 | **Customer session** | `customers/authentication.py` | `X-Session-Token` ← `SessionStore(key)` ← `customer_id` + `created_at` ← فحص العمر المطلق (90 يوم) و`is_active` ← تجديد sliding (30 يوم) بكتابة وحدة في الساعة | `401 UNAUTHENTICATED` |
| 3 | **Signed token** | `core/tokens.py` + الـ views | `X-Signed-Token` ← `TimestampSigner` بـ salt للغرض ← مطابقة `subject` (رقم الطلب) ← العمر | `403 SIGNATURE_INVALID` / `410 LINK_EXPIRED` |
| 4 | **Admin session** | `config/settings/base.py`، `django_otp`، `core/admin.py` | Django login بكلمة سر ← TOTP (`django-otp`) ← كوكي `admin_session` على مسار `/admin/` فقط، 8 ساعات | redirect للدخول |
| 5 | **Webhook verification** | `payments/adapters/paymob.py`، `shipping/adapters/bosta.py`، `notifications/webhooks.py` | حسب المصدر (قسم 5.4 في الـ overview وقسم 8: API-49..52) | `403 SIGNATURE_INVALID` |

**لا JWT في المشروع.** الـ sessions server-side بتتلغي فورًا (logout أو إيقاف حساب)، والـ JWT مش بيتلغي من غير blocklist.

### 9.2 الـ session بالتفصيل

- **الإنشاء:** `customers.otp.verify_code` بعد نجاح الـ OTP: `SessionStore()` جديد (مفتاح جديد دايمًا، منع session fixation)، بيخزن `{customer_id, created_at}`.
- **المخزن:** `django.contrib.sessions` بـ `cached_db` (Redis كاش + DB).
- **الانتهاء:** sliding 30 يوم (`CUSTOMER_SESSION_AGE`)، ومطلق 90 يوم من `created_at` (`CUSTOMER_SESSION_MAX_AGE`) *(افتراض `OQ-01`)*.
- **الإلغاء:** logout (`API-29`) بيمسح الصف. إيقاف العميل (`is_active=false`) بيفشّل أي session له عند أول استخدام.
- **مفيش CSRF على الـ API** (`LD-12`): مفيش كوكيز ambient. `CsrfViewMiddleware` شغال للأدمن بس.

### 9.3 صلاحيات الأدمن

- **الأدوار:** Django Groups `owner`/`operator`/`content` بتتعمل في `seed`، والمصفوفة في قسم 3.3 من الـ overview.
- **التطبيق:** كل `ModelAdmin` بيورّث `core.admin.RoleRequiredMixin` اللي بيحدد `view_roles` و`edit_roles` (مصدر الحقيقة: الجدول ده)، وبيترجمهم لـ `has_view/add/change/delete_permission`. شاشات ADM-01..04 بتفحص الدور في الـ view نفسها.
- **2FA:** `has_module_permission` بتشترط `request.user.is_verified()`. أول دخول: المستخدم بيربط TOTP برابط من `seed` أو من شاشة المستخدمين (Owner).
- **Cloudflare Access** قدام `/admin/` (طبقة تانية، برا الكود).
- **`django-axes`** (اختياري موصى به): قفل بعد 5 محاولات فاشلة لمدة 15 دقيقة.
- **الأفعال الحساسة** (تأكيد/إلغاء طلب، حظر رقم، قبول إيصال، تعديل إعدادات أو سعر) بتكتب `core_auditlog`.

### 9.4 قواعد الملكية (IDOR)

| المورد | القاعدة | مكان التنفيذ |
|---|---|---|
| الطلب بالـ token | `subject` في الـ token = رقم الطلب في الـ path | `core.tokens.verify` |
| طلبات/عناوين/مفضلة العميل | الفلترة دايمًا بـ `customer=request.user` في الـ selector، والمورد مش بتاعه ← `404` | `customers/selectors.py`، `orders/selectors.py`، `wishlist/selectors.py` |
| السلة | بالـ token أو سلة العميل فقط (`resolve_cart`) | `cart/services.py` |
| بند السلة | لازم يكون في السلة المحددة | `cart/services.py` |
| التتبع | الموبايل يطابق أو الـ token يطابق، والفشل بنفس الرد | `orders/selectors.py` |
| زر واتساب | `from_phone` = رقم الطلب | `orders/handlers.py` |

**قاعدة الاختبار:** لكل endpoint ملكية، اختبار بيجرّب مورد عميل تاني ويتأكد من `404`.

---

## 10. Validation & error handling

### 10.1 طبقات التحقق (من الأقرب للعميل للأعمق)

| الطبقة | بتتحقق من | الملف | بترجّع |
|---|---|---|---|
| 1. الـ serializer | الشكل والأنواع والطول والـ enums والتطبيع (`phone`) | `serializers.py` | `400 VALIDATION_FAILED` + `details[{field, code}]` |
| 2. الـ service | قواعد العمل (المخزون، الكوبون، المدة، المودولز، الحالة) | `services.py` | أخطاء الدومين (`OUT_OF_STOCK`، `COUPON_INVALID`...) |
| 3. قيود الـ DB | الثوابت (`CHECK`، `UNIQUE`، `FK`، partial uniques) | `models.py` `Meta` | `IntegrityError` ← `INTERNAL_ERROR` (يعني فيه ثغرة في الطبقة 2، بيتسجل ويتصلح) |

**القاعدة:** كل ثابت (`I-nn`) بيتحمى في الطبقة 3 **و**2. الطبقة 3 هي شبكة الأمان، مش مكان رسالة الخطأ للعميل.

### 10.2 أخطاء الحقول (`details[].code`)

`REQUIRED`، `INVALID_PHONE`، `INVALID_FORMAT`، `TOO_SHORT`، `TOO_LONG`، `OUT_OF_RANGE`، `INVALID_CHOICE`، وأسباب الكوبون (`UNKNOWN`، `EXPIRED`، `MIN_ORDER`، `USAGE_LIMIT`)، وأكواد خاصة: `COD_LIMIT` و`ADJUSTMENT_MISMATCH` و`NOT_DELIVERED`. مسار `field` منقّط بيطابق الـ body (`customer.phone`، `address.landmark`، `items.12.quantity`).

### 10.3 قواعد مدخلات مهمة

| الحقل | القاعدة |
|---|---|
| الموبايل | `core.phone.normalize_egypt_mobile` (E.164 مصري فقط) |
| الاسم | 2..80 بعد `strip`، من غير أحرف تحكم |
| العنوان | `street` 3..255، `landmark` 2..150 (مطلوبة)، `notes` ≤ 255، و`area` تابعة لـ`governorate` |
| رسالة الهدية والتقييم والملاحظات | نص عادي: بتتشال أحرف التحكم، ومبتتنفذش كـ HTML أبدًا (الـ React بيعمل escape) |
| الكميات | 1..`max_quantity_per_item` (من `StoreSettings`) |
| المبالغ | integer قروش ≥ 0 |
| الملفات | حجم ≤ 5MB، النوع بالمحتوى (Pillow)، العدد حسب الـ endpoint |
| `lang` | `ar`/`en` فقط |
| `sort` | القيم الثابتة بس |

### 10.4 معالجة الاستثناءات

`core.exceptions.handler` هو نقطة الخروج الوحيدة (قسم 5.2): `DomainError` ← كوده وstatus، `ValidationError` ← `VALIDATION_FAILED`، `Throttled` ← `RATE_LIMITED` + `Retry-After`، أي استثناء غير متوقع ← `INTERNAL_ERROR` بـ 500 من غير تفاصيل وبـ `request_id`، ويتسجل في Sentry واللوج. **مفيش نص عربي من الـ backend** (`LD-13`). الـ webhooks بترد بـ `403` فقط عند التوقيع الغلط، وأي خطأ معالجة بيحصل في الـ task (مش بيوصل للمزود).

---

## 11. Business rules & services

### 11.1 خريطة الـ transactions والـ side effects

| العملية | الـ service | `atomic`؟ | الأقفال | بعد الـ commit |
|---|---|---|---|---|
| إنشاء الطلب | `orders.services.checkout.place_order` | نعم (واحدة) | `inventory_inventoryitem` مرتبة بـ `variant_id`، الكوبون، علبة الهدية، صف الـ idempotency | `order.placed`، `catalog.changed` (لو مخزون عدّى الصفر) |
| تغيير حالة الطلب | `orders.services.transitions.transition` | نعم | `orders_order` | الحدث المقابل للحالة |
| بدء دفع أونلاين | `payments.services.start_payment` | **لا حول نداء Paymob**: attempt (commit) ← نداء HTTP ← تحديث (commit) | `payments_payment` | — |
| معالجة نتيجة دفع | `payments.services.handle_paid` | نعم | `payments_payment` | `payment.paid` |
| مراجعة إيصال InstaPay | `payments.services.review_transfer_proof` | نعم | `payments_payment` | `payment.paid` (عند القبول) |
| حجز/تحرير/خصم مخزون | `inventory.services.*` | نعم (جوه الـ caller) | `inventory_inventoryitem` مرتبة | `inventory.low_stock`، `inventory.restocked`، `catalog.changed` |
| الدخول بـ OTP | `customers.otp.verify_code` | نعم | `customers_otpchallenge` | `customer.logged_in` |
| موافقة تقييم | `reviews.services.approve` | نعم (الملخص في نفس الـ transaction) | `catalog_product` | `catalog.changed` |
| طلب استرجاع | `orders.services.returns.request_return` | نعم | بنود الطلب | `return.requested` |
| إنشاء شحنة | `shipping.services.create_shipment` | **لا حول نداء الكورير** (نفس نمط الدفع) | `shipping_shipment` | — |
| تطبيق حالة شحنة | `shipping.services.apply_status` | نعم | `shipping_shipment` | `shipment.status_changed` |

### 11.2 قواعد العمل الأساسية (مرقّمة)

| # | القاعدة | مكانها |
|---|---|---|
| BR-01 | السعر والشحن والخصم بيتحسبوا في السيرفر بس، من `cart.pricing` (`I-24`) | `cart/pricing.py` |
| BR-02 | الطلب `awaiting_confirmation` للـ COD و`awaiting_payment` لغيره | `orders/services/checkout.py` |
| BR-03 | COD فوق `cod_max_order_piasters` مرفوض (دفع مسبق) | `checkout.py` |
| BR-04 | رقم محظور ما يطلبش (`PHONE_BLOCKED`) قبل أي حجز | `checkout.py` |
| BR-05 | حد الشحن المجاني = أقل (المنطقة، العام، الحملة) | `promotions.free_shipping_threshold` |
| BR-06 | الكوبون: نسبة بسقف أو ثابت، على (المجموع − bundles)، وحد لكل رقم وقت الـ checkout | `promotions/services.py` |
| BR-07 | الـ bundle: الخصم على أرخص قطعة في كل مجموعة كاملة | `promotions.bundle_discount` |
| BR-08 | الحجز عند الطلب، الخصم عند الشحن، التحرير عند الإلغاء، الإرجاع بقرار Operator | `inventory/services.py` |
| BR-09 | رقم الطلب من sequence، والفجوات مقبولة | `orders/numbering.py` |
| BR-10 | COD: الدفعة `pending` لحد التسليم، ثم `paid` | `payments.mark_cod_paid` |
| BR-11 | الدفعة الأونلاين: محاولة فاشلة لا تفشّل الدفعة، والمهلة هي اللي تلغي | `payments/services.py` |
| BR-12 | تبديل طريقة الدفع الأونلاين مسموح لو `adjustment` متساوي | `payments.start_payment` |
| BR-13 | زر واتساب لا يعمل إلا لو الرقم = رقم الطلب | `orders/handlers.py` |
| BR-14 | COD المعلّق ما يتلغيش تلقائي، بيتعلّم "متأخر" بعد `cod_alert_hours` | `orders/tasks.py` |
| BR-15 | الاسترجاع على `delivered` وفي `return_window_days` وبكمية متبقية | `orders/services/returns.py` |
| BR-16 | التقييم لبند `delivered`، وواحد لكل بند، وبعد الموافقة بس بيظهر | `reviews/services.py` |
| BR-17 | نشر المنتج يتطلب Variant نشط وصورة `scale` وتصنيف وسعر | `catalog.publish_product` |
| BR-18 | المكافأة بعد `delivered` مرة واحدة لكل طلب، والإحالة لأول طلب فقط | `loyalty/services.py` |
| BR-19 | استرجاع السلة المتروكة للعملاء المسجّلين اللي وافقوا على التسويق فقط | `cart/tasks.py` |
| BR-20 | رسائل Marketing (`review_request`، `cart_recovery`) لمن وافق صراحة (`marketing_opt_in`) | الـ tasks |
| BR-21 | الـ OTP: 6 أرقام، 5 دقايق، 5 محاولات، cooldown 60 ثانية | `customers/otp.py` |
| BR-22 | `online_payment_timeout_minutes` و`transfer_proof_timeout_hours` بيحددوا انتهاء الدفعة | `StoreSettings` + `payments.tasks` |

### 11.3 الـ services بتتصرف إزاي لو الظروف فاسدة

| الحالة | السلوك |
|---|---|
| Paymob/Bosta/واتساب واقعين | الطلب والدفع اليدوي يفضلوا شغالين. الـ tasks بتعيد المحاولة، والـ reconciliation بيصلح، والأدمن عنده بديل يدوي (شحنة يدوية، تأكيد COD بالمكالمة) |
| Redis واقع | الـ API بيشتغل (الـ throttle بيتعطل بـ fail-open مع تنبيه)، والمهام والأحداث بتتجمد لحد رجوعه |
| الـ DB واقعة | `503` من `/health` والـ checkout بيفشل برد `500` (مفيش حالة نص-مكتملة بسبب الـ transaction) |
| Celery متأخر | الصفحات والـ checkout مش متأثرين، الرسايل والشحن بيتأخروا |


---

## 12. Real-time وBackground jobs والـ integrations

### 12.1 Real-time
**مفيش** (قسم 8.1 في الـ overview). صفحة نتيجة الدفع بتعمل polling على `API-23` كل 3 ثواني لحد 30 ثانية.

### 12.2 الأحداث الداخلية: مين بينشر ومين بيستهلك

| الحدث | بيطلع من | بيستهلكه (الملف) |
|---|---|---|
| `order.placed` | `orders/services/checkout.py` | `notifications/handlers.py` |
| `order.confirmed` | `orders/services/transitions.py` | `notifications/handlers.py`، `analytics/handlers.py` |
| `order.cancelled` | `orders/services/transitions.py` | `inventory/handlers.py`، `promotions` (تحرير الكوبون عن طريق handler في `orders`) |
| `order.shipped` | `transitions.py` | `notifications/handlers.py`، `inventory/handlers.py` |
| `order.delivered` | `transitions.py` | `notifications/handlers.py`، `orders/handlers.py` (COD paid)، `loyalty/handlers.py` |
| `order.returned` | `transitions.py` | `inventory/handlers.py` (تنبيه) |
| `return.requested` | `orders/services/returns.py` | `notifications/handlers.py` |
| `payment.paid` | `payments/services.py` | `orders/handlers.py` |
| `payment.failed` | `payments/services.py` | `orders/handlers.py` (لا تغيير) |
| `payment.proof_submitted` | `payments/services.py` | `notifications/handlers.py` |
| `shipment.status_changed` | `shipping/services.py` | `orders/handlers.py`، `notifications/handlers.py` |
| `inventory.low_stock` | `inventory/services.py` | `notifications/handlers.py` |
| `inventory.restocked` | `inventory/services.py` | `wishlist/handlers.py` |
| `review.submitted` | `reviews/services.py` | `notifications/handlers.py` |
| `customer.logged_in` | `customers/otp.py` | `cart/handlers.py`، `wishlist/handlers.py` |
| `whatsapp.button_pressed` | `notifications/tasks.py` | `orders/handlers.py` |
| `catalog.changed` | `catalog`، `storefront_config`، `inventory` | `core/tasks.py` (`revalidate_storefront`) |

**ملاحظة:** تحرير الكوبون عند الإلغاء (`promotions.release`) بيتنادى من handler `order.cancelled` في `orders/handlers.py` (الـ app الأعلى بتنادي service الأدنى).

### 12.3 الـ background jobs

| المهمة | بتشتغل | Idempotent؟ | Retry | Timeout |
|---|---|---|---|---|
| `core.events.run_handler` | بعد كل حدث | الـ handler نفسه | 5 مرات بـ backoff | 120 ث |
| `core.tasks.revalidate_storefront` | `catalog.changed` | نعم | 5 | 30 ث |
| `core.tasks.cleanup_expired` | يوميًا 04:30 | نعم | لا | 300 ث |
| `notifications.tasks.send_message` | بعد `send_template` | بالـ `dedupe_key` | 4 للأخطاء المؤقتة | 60 ث |
| `notifications.tasks.process_whatsapp_event` | بعد API-52 | بالـ `WebhookEvent` | 5 | 60 ث |
| `notifications.tasks.retry_failed` | كل 10 دقايق | نعم | — | 120 ث |
| `payments.tasks.process_paymob_event` | بعد API-49 | بحالة الدفعة | 5 | 60 ث |
| `payments.tasks.reconcile_pending` | كل 10 دقايق | نعم | — | 120 ث |
| `payments.tasks.expire_stale_payments` | كل 10 دقايق | نعم | — | 60 ث |
| `payments.tasks.purge_old_proofs` | شهريًا | نعم | — | 300 ث |
| `orders.tasks.expire_unpaid_orders` | كل 10 دقايق | نعم | — | 120 ث |
| `orders.tasks.flag_stale_cod` | كل 30 دقيقة | نعم | — | 60 ث |
| `orders.tasks.create_shipment_for_order` | زر "إنشاء شحنة" | بوجود شحنة نشطة | 5 | 60 ث |
| `shipping.tasks.process_bosta_event` | بعد API-50 | بـ `ShipmentEvent` unique | 5 | 60 ث |
| `shipping.tasks.poll_active_shipments` | كل ساعة | نعم | — | 300 ث |
| `shipping.tasks.sync_courier_areas` | يوميًا 03:00 | نعم (يحترم الـ override) | — | 600 ث |
| `cart.tasks.expire_carts` | يوميًا 03:30 | نعم | — | 300 ث |
| `cart.tasks.recover_abandoned` | كل 30 دقيقة (module) | بـ `recovery_sent_at` | — | 120 ث |
| `reviews.tasks.send_review_requests` | كل ساعة (module) | بالـ `dedupe_key` | — | 120 ث |
| `customers.tasks.purge_otp` | كل ساعة | نعم | — | 60 ث |
| `wishlist.tasks.purge_guest_items` | يوميًا 04:00 | نعم | — | 120 ث |
| `analytics.tasks.send_outbox` | كل 5 دقايق | بـ unique | 5 | 120 ث |
| `analytics.tasks.refresh_best_sellers` | كل ساعة | نعم | — | 120 ث |

كل المهام `acks_late` و`reject_on_worker_lost`، فمهمة ماتت مع الـ worker بتتعاد، وده سبب إن كلها idempotent.

### 12.4 الـ integrations

| الخدمة | الغرض | المصادقة | Timeouts | لو فشلت | Fake؟ |
|---|---|---|---|---|---|
| **Paymob** | دفع أونلاين (Hosted Checkout) | `Authorization: Token <secret>` ✅، وHMAC-SHA512 للـ callbacks ✅ | 5 اتصال، 15 قراءة | attempt `failed` + `UPSTREAM_UNAVAILABLE`، والـ reconcile | `FakePaymentAdapter` |
| **Bosta** | شحنات COD وتتبع ومناطق | API key ⚠️ + سر webhook ⚠️ | 5 اتصال، 20 قراءة | الشحنة تفضل `pending_creation` وتتعاد، وبديل يدوي من الأدمن | `FakeCourierAdapter` |
| **WhatsApp Cloud API** | قوالب التأكيد والتتبع والـ OTP | Bearer token ✅، وتوقيع `X-Hub-Signature-256` ⚠️ | 5 / 15 | `failed` وretry للمؤقت، والطلب يظهر في COD queue | `FakeAdapter` |
| **Meta CAPI / TikTok Events** | Purchase من السيرفر | access token (env) ⚠️ | 5 / 15 | `failed` وretry، مش بيأثر على الطلب | — |
| **Cloudflare R2** | صور وإيصالات | S3 keys | 5 / 30 | الرفع يفشل برد `502`، القراءة العامة من الـ CDN | `FileSystemStorage` في dev |
| **SMTP** (اختياري) | تنبيهات الأدمن | `MAILERS` | 10 | يتجاهل ويسجّل | console |
| **Sentry** (اختياري) | الأخطاء | DSN | — | يتجاهل | — |

**قاعدة الاتصالات:** كل نداء خارجي عن طريق `adapters/` بـ `httpx` بـ timeouts صريحة (مفيش نداء من غير timeout)، ومش جوه `transaction.atomic`، والأخطاء بتتحول لـ `SendResult`/`CourierError`/`UpstreamError` داخلية.

---

## 13. Security

| # | الخطر | الـ control | مكانه |
|---|---|---|---|
| S-01 | وصول مباشر للـ API من الإنترنت | Caddy بيحجب `/api/*` و`/internal/*`، والسر الداخلي على كل `/api/v1/*` | Caddy + `core/middleware.py` |
| S-02 | تلاعب بالسعر | الأسعار من `cart.pricing` في السيرفر، والـ body مفيهوش مبالغ | `API-22`، `I-24` |
| S-03 | بيع آخر قطعة مرتين | `select_for_update` مرتب + `CHECK` | `inventory/services.py` |
| S-04 | الطلب المكرر | `Idempotency-Key` + unique | `core/idempotency.py` |
| S-05 | Webhook مزوّر أو مكرر | توقيع/سر + `WebhookEvent` unique + إعادة قراءة الحالة من المصدر (Bosta) + مطابقة المبلغ (Paymob) | الـ webhooks |
| S-06 | IDOR | فلترة الملكية في الـ selectors، و`404` | قسم 9.4 |
| S-07 | تخمين OTP/التتبع/الكوبون | rate limits (قسم 4.11)، قفل الـ challenge بعد 5، رد ثابت الشكل | `core/throttling.py`، `customers/otp.py` |
| S-08 | رفع ملفات ضارة | فحص بالمحتوى (Pillow)، حد الحجم، إزالة EXIF، أسماء UUID، الإيصالات في bucket خاص بـ signed URL 10 دقايق | `core/images.py`، `core/storage.py` |
| S-09 | XSS في رسالة الهدية/التقييم/الصفحات | نص عادي (escape في React)، و`body_html` الصفحات بيتنظف بـ `nh3` وقت الحفظ | `sanitize.py` |
| S-10 | SQL injection | ORM فقط. الـ SQL الخام الوحيد: `nextval` (M-13) والـ `RunSQL` في الـ migrations، بدون مدخلات مستخدم | قسم 7.3 |
| S-11 | SSRF | الاتصالات الخارجية كلها لعناوين ثابتة من الإعدادات، ومفيش URL بيجي من مستخدم | `adapters/` |
| S-12 | تسريب أسرار | `.env` لكل عميل برا Git، مفاتيح مختلفة لكل بيئة، ومفيش سر في `StoreSettings` أو الـ API أو اللوج | قسم 15 |
| S-13 | بيانات شخصية في اللوج | `RedactingFilter`، والـ `AuditLog` بيخفي الحقول الحساسة | `core/logging.py` |
| S-14 | الـ Mass assignment | الـ serializers بتحدد الحقول صراحة (مفيش `fields = "__all__"`)، والحالات بتتغير بالـ services | كل `serializers.py` |
| S-15 | الأدمن | 2FA إلزامي، Cloudflare Access، `django-axes`، الأدوار، `AuditLog`، و`status` read-only | قسم 9.3 |
| S-16 | رسائل لأرقام غلط | `marketing_opt_in` صريح، قوالب Marketing خلف flags، وrate limit على التنبيهات | `notifications`، `wishlist` |
| S-17 | ثغرات الاعتماديات | Dependabot + `pip-audit` في الـ CI + تحديث شهري | CI |
| S-18 | توقيت (timing) | `hmac.compare_digest` لكل مقارنة سر/توقيع | الـ middleware والـ adapters |
| S-19 | بيانات الكارت | **مفيش بيانات كارت تدخل النظام** (Hosted Checkout)، والـ `pan` في الـ webhook آخر 4 أرقام فقط وبيتفرّغ بعد 30 يوم | `payments` |
| S-20 | الـ headers | `X_CONTENT_TYPE_OPTIONS`، `X_FRAME_OPTIONS=DENY`، HSTS، `Secure` على الكوكيز | `settings/prod.py` |

### 13.1 الاحتفاظ بالبيانات (Retention) *(افتراضات، `OQ-16`)*

| البيانات | المدة | الآلية |
|---|---|---|
| `core_idempotencykey` | 24 ساعة | `cleanup_expired` |
| `core_webhookevent.payload` | 30 يوم (الصف يفضل) | `cleanup_expired` |
| `customers_otpchallenge` | 24 ساعة | `purge_otp` |
| `notifications_notificationlog` | 90 يوم | `purge_old_logs` |
| `payments_transferproof.image` | 12 شهر | `purge_old_proofs` |
| `analytics_eventoutbox.payload` | 30 يوم | `purge_outbox` |
| `cart_cart` (expired/converted) | 30 يوم | `expire_carts` |
| `wishlist` (guests/alerts) | 90 يوم | `purge_guest_items` |
| `core_auditlog` | سنتين | يدوي |
| الطلبات والعملاء | بدون حذف تلقائي | حذف بيانات العميل مش مغطى (`OQ-12`) |

---

## 14. Logging, monitoring, observability

- **الصيغة:** JSON سطر واحد: `ts`، `level`، `logger`، `message`، `request_id`، `task_id`، `order_number` (لو موجود)، و`extra`. **مفيش** رقم موبايل أو عنوان أو OTP أو token أو سر (`RedactingFilter`).
- **الربط:** `X-Request-Id` بيتولّد في Next وبيعدّي لـ Django، وبيتنقل في headers مهمة Celery (`request_id`)، فنفس المعرّف في اللوج بتاع الـ request والـ task.
- **المستويات:** `INFO` للأحداث التجارية (طلب اتعمل، حالة اتغيرت)، `WARNING` لحالات مقبولة بس مش مثالية (webhook بتوقيع غلط، حالة شحنة مجهولة، مبلغ مختلف)، `ERROR` للفشل الفعلي (يتبعت لـ Sentry).
- **Sentry:** (اختياري) أخطاء Django وCelery، مع `request_id`، وبدون `send_default_pii`.
- **Uptime Kuma:** فحص `/health` كل دقيقة (alert بعد 3 فشلات)، وفحص الـ storefront، وفحص `/webhooks/whatsapp` (GET handshake بتوكن غلط يرجّع `403` = حي).
- **تنبيهات:** مهمة Celery فشلت بعد كل الـ retries ← إيميل `ADMIN_ALERT_EMAILS` (من `core.events.run_handler` عند الفشل النهائي)، `WebhookEvent` بحالة `failed` أكتر من ساعة، شحنة `pending_creation` أكتر من 30 دقيقة، قالب واتساب مش `approved`.
- **مقاييس تجارية** (للأدمن، مش Prometheus): ADM-01 (طلبات اليوم، نسبة التأكيد، RTO، AOV).
- **Audit trail:** `core_auditlog` للأفعال الحساسة، و`OrderStatusEvent` لتاريخ الطلب، و`StockMovement` للمخزون، و`ShipmentEvent` للشحنة.

---

## 15. Configuration & environment

- **مصدر الإعدادات:** `.env` لكل عميل (خارج Git) ← `django-environ` في `config/settings/base.py`. متغير مطلوب ناقص ← `ImproperlyConfigured` عند الإقلاع.
- **القائمة الكاملة:** قسم 9 في `architecture-overview.md` (51 متغير)، منهم **1–41** للـ backend.
- **المطلوب حسب الـ adapter:**

| لو مفعّل | لازم يكون موجود |
|---|---|
| دائمًا | `INTERNAL_API_SECRET`، `REVALIDATE_SECRET`، `PUBLIC_SITE_URL`، `MEDIA_PUBLIC_BASE_URL`، `DJANGO_*`، `DATABASE_URL`، `REDIS_URL`، `STOREFRONT_INTERNAL_URL`، `CLIENT_SLUG`، `R2_*` |
| Paymob (`card/wallet/apple_pay/installment`) | `PAYMOB_BASE_URL`، `PAYMOB_SECRET_KEY`، `PAYMOB_PUBLIC_KEY`، `PAYMOB_HMAC_SECRET`، `PAYMOB_INTEGRATION_IDS` |
| Bosta (`StoreSettings.courier = bosta`) | `BOSTA_BASE_URL`، `BOSTA_API_KEY`، `BOSTA_WEBHOOK_SECRET` |
| واتساب (OTP وتأكيد COD) | `WHATSAPP_*` (6 متغيرات) |
| إيميل تنبيه الأدمن | `SMTP_*`، `DEFAULT_FROM_EMAIL`، `ADMIN_ALERT_EMAILS` |
| Conversions API | `META_CAPI_ACCESS_TOKEN` و/أو `TIKTOK_EVENTS_ACCESS_TOKEN` |

- **إعدادات في الـ DB مش في `.env`:** كل اللي المالك بيغيّره بدون كود: `StoreSettings` (الهوية، الـ modules، طرق الدفع، الحدود والمهل، البائع، الـ IDs العامة، الـ `courier`). **الأسرار دايمًا في `.env`.**
- **Feature flags:** `StoreSettings.modules` (10 أعلام)، والمهام الدورية والـ endpoints بتفحصها.
- **الفرق بين البيئات:** `dev` (Fakes + eager)، `test` (Fakes + eager + سرعة)، `prod` (adapters حقيقية + أمان). `check_deployment` بيفرض إن prod مفيهوش Fake.

---

## 16. Build, migrations, deployment

### 16.1 التشغيل المحلي
1. `uv sync` (من `uv.lock`) ← 2. نسخ `.env.example` لـ `.env` وملء الأساسيات ← 3. `docker compose up -d postgres redis` ← 4. `python manage.py migrate` (M-01..M-22) ← 5. `python manage.py seed --demo --owner-email you@example.com` ← 6. `python manage.py runserver` و`celery -A config worker -B` ← 7. `pytest`.

### 16.2 الـ CI (Backend)
`ruff check` + `ruff format --check` ← `mypy` (اختياري) ← `makemigrations --check --dry-run` ← `pytest` (مع PostgreSQL وRedis service containers) ← `spectacular --validate --fail-on-warn` وتوليد `openapi.json` ← فحص `schema.d.ts` للـ frontend ← `pip-audit`. بعدها build الـ image ورفعه لـ GHCR (تفصيله في `infrastructure-deployment.md`).

### 16.3 النشر لكل عميل (ترتيب ثابت)
1. نسخة احتياطية من الـ DB (`pg_dump`) ← 2. سحب الـ image الجديدة ← 3. `python manage.py migrate` (الـ migrations متوافقة للأمام، قسم 7.3) ← 4. `collectstatic` ← 5. إعادة تشغيل `api` ثم `worker` و`beat` ← 6. `check_deployment` ← 7. فحص `/health` وطلب تجريبي COD.
**أول نشر لعميل:** بعد الخطوة 3: `seed --owner-email ...` (من غير `--demo`) ← ضبط `StoreSettings` من ADM-04 ← `sync_courier_areas` ← ضبط `ShippingZone`s ← تفعيل القوالب (بعد اعتماد Meta) ← طلب تجريبي لكل طريقة دفع.

### 16.4 التراجع
`migrate <app> <previous>` بعد backup، والـ migrations كلها لها `reverse`. الرجوع للـ image القديمة آمن طالما الـ migrations التوافقية (expand) بس هي اللي اتطبقت (القاعدة 2 في 7.3).


---

## 17. Feature walkthroughs

كل walkthrough بيمشي من الضغطة لحد الـ DB وبيرجع، بأسماء الملفات والدوال الحقيقية. **W-nn** مرقّمة، وكلها ميزات الـ MVP (قسم 5 في الـ Discovery ومودولات الـ blueprint). الجداول بـ `T-nn` والـ endpoints بـ `API-nn`.

### W-01 — تصفّح الكتالوج والبحث
**Trigger:** العميلة بتفتح P-02/P-03 أو بتبحث. **Steps:** (1) Next ينادي `API-07` ← `catalog/views.ProductListView` ← `filters.ProductFilter` (يتحقق) ← `selectors.list_products` (queryset أساسي + فلاتر + `text.normalize(q)` + trigram) ← `selectors.facets` ← `serializers.ProductCardSerializer` ← رد مقسّم. (2) تفتح منتج: `API-08` ← `selectors.get_product_detail` ← `ProductDetailSerializer`. **Data:** قراءة T-17، T-18، T-19، T-20، T-32، T-14..T-16. **Failure:** معامل غلط ← `400`؛ منتج `draft` ← `404`. الـ cache على Next بـ tags `catalog` و`product:{slug}`.

### W-02 — السلة
**Trigger:** "أضف للسلة". **Steps:** BFF (`API-13` لو مفيش `sf_cart`) ← `API-15` ← `cart/views.CartItemCreateView` ← `cart.services.resolve_cart` ← `add_item` (`atomic`: فحص الـ Variant، الحد، `inventory.selectors.available_map`، upsert `CartItem`) ← `get_cart_view_data` + `pricing.compute` ← `CartViewSerializer` + header `X-Cart-Token`. **Data:** T-42، T-43، T-18، T-32. **Failure:** `OUT_OF_STOCK` (409)، `NOT_FOUND`. تغيير سعر ← تحذير `PRICE_CHANGED` في `API-14`.

### W-03 — Checkout بالدفع عند الاستلام
**Trigger:** "تأكيد الطلب" (P-06). **Steps:** `API-22` ← `orders/views.CheckoutView` (يقرا `Idempotency-Key`) ← `services/checkout.place_order` (`atomic`): `core.idempotency.begin` ← `CART_EMPTY` ← `customers.is_blocked` ← فحص الدفع والعنوان ← `cart.pricing.compute` ← `inventory` قفل مرتب ← `get_or_create_by_phone` ← `Order`+`OrderItem`+`OrderStatusEvent` (`numbering.next_order_number`) ← `inventory.reserve` ← `promotions.redeem` ← `gifting.attach_gift` ← `payments.create_payment` ← `cart.mark_converted` ← `idempotency.complete` ← commit ← `publish("order.placed")` ← `notifications.handlers` ← `send_template("order_confirm_cod")` ← `tasks.send_message` ← WhatsApp adapter. **Data:** كتابة T-01، T-21، T-44..T-46، T-32، T-33، T-34/T-35، T-40، T-29، T-42، T-13. **Failure:** أي خطأ قبل الـ commit ← rollback كامل. فشل الرسالة ← الطلب موجود ويظهر في COD queue.

### W-04 — دفع أونلاين (Paymob)
**Trigger:** `next_step = pay_online`. **Steps:** `API-24` ← `orders/views.PaymentStartView` (signed token) ← `payments.services.start_payment` (attempt + commit) ← `PaymobAdapter.create_intention` (`POST /v1/intention/`) ← تحديث الـ attempt ← `payment_url` ← العميلة تدفع على Paymob ← `API-49` ← `payments/webhooks.PaymobWebhookView` (HMAC) ← `core_webhookevent` ← `process_paymob_event` ← مطابقة المبلغ ← `handle_paid` ← `publish("payment.paid")` ← `orders/handlers` ← `transitions.confirm` ← `order.confirmed` ← `notifications` + `analytics.enqueue_purchase`. P-07 بتعمل polling على `API-23`. **Data:** T-29، T-30، T-03، T-44، T-46، T-13، T-55. **Failure:** timeout Paymob ← `UPSTREAM_UNAVAILABLE`؛ webhook ضايع ← `reconcile_pending`؛ انتهاء المهلة ← `expire_unpaid_orders` ← إلغاء وتحرير المخزون.

### W-05 — دفع InstaPay اليدوي
**Trigger:** `next_step = upload_transfer_proof` (P-08). **Steps:** `API-23` (يرجّع instructions) ← العميلة تحوّل وترفع ← `API-25` ← `payments.services.record_transfer_proof` (`core.images` ← R2 الخاص ← `TransferProof(submitted)`) ← `payment.proof_submitted` ← إيميل للأدمن ← Operator في P-26 يفتح الصورة بـ `signed_url` ← "قبول" ← `review_transfer_proof(approve)` ← `handle_paid` ← `payment.paid` ← الطلب `confirmed`. **Failure:** رفض ← الطلب يستنى إيصال جديد؛ انتهاء `transfer_proof_timeout_hours` ← الطلب يتلغي.

### W-06 — تأكيد COD من واتساب
**Trigger:** العميلة بتضغط "تأكيد" في الرسالة. **Steps:** Meta ← `API-52` ← `notifications/webhooks` (توقيع على raw body) ← `core_webhookevent` ← `process_whatsapp_event` ← `whatsapp.button_pressed` ← `orders/handlers` (يتأكد إن الرقم = رقم الطلب) ← `transitions.confirm` ← `order.confirmed`. **Failure:** رقم مختلف ← يتجاهل؛ مفيش رد ← `flag_stale_cod` بعد `cod_alert_hours` والـ Operator يتصل من ADM-02.

### W-07 — الشحن والتتبع
**Trigger:** الـ Operator بيضغط "إنشاء شحنة". **Steps:** `OrderAdmin` action ← `transitions.mark_preparing` ← `orders.tasks.create_shipment_for_order` ← `shipping.services.create_shipment` (`pending_creation` + commit ← `BostaAdapter.create` ← تحديث) ← AWB من ADM-03. Bosta ← `API-50` ← `process_bosta_event` ← `adapter.get_status` ← `status_map.to_internal` ← `apply_status` ← `shipment.status_changed` ← `orders/handlers` (`mark_shipped` عند `picked_up`، `mark_delivered`) ← `order.shipped`/`order.delivered` ← رسايل. العميلة بتتابع من `API-26`. **Failure:** `4xx` من Bosta (عنوان) ← الـ Operator يعدّل `CourierAreaMap` ويعيد؛ webhook ضايع ← `poll_active_shipments`.

### W-08 — الدخول بـ OTP
**Trigger:** "احفظ بياناتك". **Steps:** `API-27` ← `customers.otp.request_code` (cooldown، توليد، `OTPChallenge`) ← `send_template("otp_login")` ← العميلة تدخل الكود ← `API-28` ← `otp.verify_code` (قفل، مقارنة HMAC، session جديدة) ← `customer.logged_in` ← `cart.merge_on_login` و`wishlist.merge_guest`. BFF يحط `sf_session`. **Failure:** `OTP_INVALID/EXPIRED/LOCKED`؛ الواتساب مش واصل ← إعادة بعد 60 ثانية (`OQ-05`).

### W-09 — الاسترجاع والاستبدال
**Trigger:** "طلب استرجاع" (P-19). **Steps:** `API-38` ← `orders/services/returns.request_return` (`delivered`، المدة، قفل البنود، الكميات المتبقية) ← `ReturnRequest(requested)` ← `return.requested` ← إيميل أدمن ← P-27: `decide(approve)` ← `mark_received` ← `complete` (والاسترداد يدوي). **Failure:** `RETURN_WINDOW_CLOSED`، كمية زيادة ← `VALIDATION_FAILED`.

### W-10 — التقييمات بالصور
**Trigger:** رسالة `review_request` بعد التسليم بيومين (لو الـ module مفعّل). **Steps:** `reviews.tasks.send_review_requests` ← signed token `review` ← رابط P-14 ← `API-44` ← `API-45` ← `reviews.services.submit_review` (صور عبر `core.images`) ← `review.submitted` ← P-33 ← `approve` ← تحديث ملخص المنتج في نفس الـ transaction ← `catalog.changed` ← تجديد صفحة المنتج. **Failure:** `ALREADY_REVIEWED`، ملف مرفوض.

### W-11 — الهدايا (Lite وBuilder وQuiz)
**Trigger:** checkbox "هدية؟" أو P-11/P-12. **Steps:** `API-46` (الخيارات) ← `API-21` (`cart.services.set_gift` ← `gifting.validate_selection`) ← الإجمالي فيه `gift_fee` ← في `API-22`: `gifting.attach_gift` (قفل العلبة، `OrderGift`). الـ Quiz: `API-48` ← `gifting.quiz.suggest`. **Failure:** `GIFT_UNAVAILABLE`، `MODULE_DISABLED`.

### W-12 — المفضلة وتنبيه الرجوع
**Trigger:** القلب أو "أبلغني". **Steps:** `API-41` ← `wishlist.add` (هوية session أو `sf_cart`). Variant خلصان: `API-43` ← `subscribe_alert` (`consent`) ← لما `inventory.adjust` يرفع المتاح من الصفر ← `inventory.restocked` ← `wishlist.handlers` ← `dispatch_alerts` ← `stock_alert`. **Failure:** الـ Variant مش خلصان ← `VALIDATION_FAILED`؛ رقم الزائر غير متحقق (`OQ-04`).

### W-13 — تجهيز عميل جديد (Flow 11)
**Trigger:** نشر نسخة لعميل. **Steps:** `.env` (`.env.example`) ← `migrate` ← `seed --owner-email` ← `check_deployment` ← ضبط `StoreSettings` (ADM-04) ← `sync_courier_areas` ← `ShippingZone`s ← قوالب واتساب ← طلبات تجريبية. **Failure:** أي بند ناقص ← `check_deployment` يطلع الناقص بالاسم.

### 17.1 تغطية الـ walkthroughs
| ميزة MVP / module | W |
|---|---|
| كتالوج وبحث وفلاتر | W-01 |
| سلة وشحن مجاني وكوبونات | W-02 |
| Checkout ضيف | W-03 |
| دفع أونلاين | W-04 |
| InstaPay يدوي | W-05 |
| تأكيد COD واتساب وحماية الـ COD | W-06 |
| شحن وتتبع | W-07 |
| حساب OTP وعناوين | W-08 |
| مرتجعات | W-09 |
| تقييمات | W-10 |
| هدايا | W-11 |
| مفضلة وتنبيه رجوع | W-12 |
| تجهيز عميل (white-label) | W-13 |


---

## 18. الاختبار والنمو والأسئلة المفتوحة والـ quality gate

### 18.1 استراتيجية الاختبار (الـ backend)

| المستوى | الأداة | بيغطي | الملفات |
|---|---|---|---|
| Unit (دوال خالصة) | pytest | `pricing`، `state_machine`، `status_map`، `quiz`، `phone`، `text`، `tokens` | `tests/cart/test_pricing.py`، `tests/orders/test_state_machine.py`، ... |
| Integration (DB حقيقية) | pytest-django + factory-boy | الـ services والـ selectors وقيود الـ DB والتزامن | `tests/inventory/test_concurrency.py`، `tests/orders/test_checkout*.py` |
| API | DRF `APIClient` | كل endpoint: الأخطاء والملكية والـ throttle وعدد الـ queries | `tests/<app>/test_*_api.py` |
| Adapters | `respx` + fixtures رسمية | Paymob/Bosta/WhatsApp/CAPI من غير شبكة | `test_paymob_adapter.py`، `test_bosta_adapter.py`... |
| Webhooks | pytest | توقيع، تكرار، تأخير، payload ناقص | `test_payment_webhook.py`، `test_shipping_webhook.py`، `test_whatsapp_webhook.py` |
| Contract | pytest + spectacular | OpenAPI، الـ IDs، شكل الخطأ، الـ enums، اتجاه الاستيراد | `tests/contract/*` |
| تزامن | threads + `transaction=True` | آخر قطعة، idempotency، `ALREADY_REVIEWED` | `test_concurrency.py` |
| Admin | pytest | صلاحيات كل دور (مصفوفة 3.3)، و2FA، و`status` read-only | ضمن اختبارات كل app |

**نبدأ منين (ترتيب الأولوية):** (1) `test_pricing` و`test_state_machine` (أرخص وأهم)، (2) `test_concurrency` و`test_checkout_idempotency` (الفلوس والمخزون)، (3) `tests/contract/*` (بيحمي الـ frontend)، (4) الـ webhooks والـ adapters.

### 18.2 إزاي النظام بيكبر

| عايز... | تعدّل إيه | القاعدة |
|---|---|---|
| طريقة دفع جديدة | قيمة في `payment_method` + `adapter` جديد + سطر في `registry` | الـ core ما يتلمسش (`LD-05`) |
| مزوّد شحن جديد | `adapters/<name>.py` + `status_map` + قيمة في `StoreSettings.courier` | نفس الواجهة |
| ميزة اختيارية | flag في `StoreSettings.modules` + app جديد في L6 | بتتقفل بـ `MODULE_DISABLED` |
| endpoint جديد | ID جديد في الآخر في الـ overview، ثم view وselector/service واختبار | `LD-22` |
| حقل جديد في جدول | migration توافقية (null/افتراضي) ثم الكود | قسم 7.3 |
| لغة جديدة | قيمة في `locales` وحقول `title_<lang>` | الـ API بيحل `lang` |
| عميل بخصوصية | `clients/<name>/` (Extension) من غير لمس `apps/` | ترتيب Config ← Adapter ← Extension |
| بحث أقوى | Meilisearch/Typesense (لما الكتالوج عدّى آلاف) | الـ selector هو الوحيد اللي يتغيّر |

### 18.3 الأسئلة المفتوحة (إضافة للـ 11 في الـ overview)

| # | السؤال | ليه مهم | مين يقرر |
|---|---|---|---|
| OQ-12 | حذف/إخفاء بيانات العميل (قانون حماية البيانات الشخصية): الطلبات فيها snapshots، فالحذف محتاج تصميم (إخفاء الاسم والرقم والعنوان في الطلبات القديمة بدل مسحها؟) | قانوني | أنت مع مختص |
| OQ-13 | استرجاع السلة المتروكة بيشتغل للمسجّلين بس، لأن مفيش endpoint بيحفظ الموبايل قبل الـ checkout. تضيف `POST /cart/phone`؟ | بيوسّع نطاق الـ module | أنت |
| OQ-14 | مكان وصول سر Bosta (header ولا query) | تنفيذ `verify_webhook` | يتأكد من docs Bosta وقت Phase 6 |
| OQ-15 | الاسترداد: يدوي من لوحة Paymob (الحالي) ولا نستدعي API استرداد؟ | `is_refunded` والـ P-26 | أنت |
| OQ-16 | مدد الاحتفاظ بالبيانات في 13.1 (سجل الرسايل 90 يوم، الإيصالات 12 شهر، الـ audit سنتين) | قانوني وتشغيلي | أنت مع مختص |

### 18.4 الـ Blueprint deltas من الوثيقة دي (إضافة للـ 11 في الـ overview)

| # | اللي الـ blueprint/overview قاله | التعديل | الأثر |
|---|---|---|---|
| BD-12 | `ShippingRate` جدول منفصل، و`WebhookEvent` في `payments`، ومفيش تنظيف HTML | `ShippingRate` اتدمج في `ShippingZone`، و`WebhookEvent` انتقل لـ `core`، وأُضيف `nh3` | جداول T-03 وT-25 |
| BD-13 | 14 حدث في قسم 8.2 | +3 أحداث: `customer.logged_in`، `whatsapp.button_pressed`، `payment.proof_submitted` | الـ overview قسم 8.2 |
| BD-14 | صور التصنيفات والتشكيلات والـ hero من نوع `Media` | نوع جديد `ImageRef {url, alt, width\|null, height\|null}` (الجداول مفيهاش أبعاد) | الـ overview قسم 6.1 |
| BD-15 | مفيش header رد للسلة ولا throttle لـ `POST /cart` | header `X-Cart-Token` في ردود السلة، وscope `cart_create` (30/ساعة/IP) | الـ overview 4.9 و4.11 |
| BD-16 | `API-22` من غير UTM | حقل `utm` اختياري | الـ overview 6.2 |
| BD-17 | `API-11` في `geo` | تنفيذه في `config/views.py` (لأنه بيجمع `shipping`) | تنفيذ فقط |
| BD-18 | `API-39` بيرجّع `description` | `kind` و`value` و`min_order_piasters` (مفيش نص عربي من الـ backend) | الـ overview 6.2 |
| BD-19 | `OrderView.payment` من غير آخر محاولة | `last_attempt: {status, failure_code}\|null` | الـ overview 6.1 |

**اتطبقت كلها على `architecture-overview.md`** (BD-12..19، وOQ-12..16، والأحداث الجديدة، وشكل `ImageRef`)، وأرقام الـ quality gate هناك اتحدّثت (قسم 16 في الـ overview).

### 18.5 الـ Quality gate

| الفحص | النتيجة |
|---|---|
| **Count: الملفات** | 229 ملف في الشجرة (قسم 4.1)، و229 مواصفة في قسم 5 (153 كاملة و76 مختصرة). فحص آلي: مفيش ملف من الـ manifest من غير مواصفة |
| **Count: الجداول** | 55 جدول (T-01..T-55) في قسم 6.1، و55 مواصفة في قسم 7.2 |
| **Count: الـ endpoints** | 53 مواصفة (API-01..API-53) في قسم 8 = كل الـ IDs في الـ overview ما عدا API-54 (Next.js) |
| **Count: الـ migrations** | 22 (M-01..M-22) في 7.3، وكل جدول ليه رقم migration |
| **Count: الـ walkthroughs** | 13 (W-01..W-13)، وبتغطي كل ميزات الـ MVP والـ modules |
| **Orphan** | كل endpoint ليه view وملفات، وكل جدول ليه مالك وكاتب وقارئ، وكل حدث ليه ناشر ومستهلك (قسم 12.2) |
| **Dependency check** | الاعتماد لتحت بس (قسم 3.2)، وبيتفحص آليًا في `tests/contract/test_api_catalog.py` |
| **Contract check** | الأسماء متطابقة مع الـ overview: الـ IDs، الـ enums، الأخطاء، الأحداث، المتغيرات. الفروق مكتوبة كـ BD |
| **Reading test** | تقدر تجاوب "إيه اللي بيحصل في DB لما العميلة تدوس تأكيد الطلب" من قسم 8 (API-22) وW-03 |
| **Coding test** | أي ملف يتكتب من مواصفته + الجداول + الـ endpoints من غير سؤال، ماعدا المواضع المعلّمة ⚠️ (تفاصيل Bosta وPaymob وWhatsApp وCAPI بتتأكد من docs وقت التنفيذ) |
| **Verified facts** | ✅ Django 6.1 (MAILERS، fetch_mode)، Paymob (HMAC، Intention API، callbacks)، WhatsApp send endpoint. ⚠️ DRF مع Django 6.1، تفاصيل Bosta، Meta/TikTok، R2 |
