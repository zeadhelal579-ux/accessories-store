# Architecture Overview — Accessories Platform

**Mode:** Full — **Based on:** `Accessories_Ecommerce_Discovery_Report.pdf` + قرارات المحادثة (Next.js + TypeScript + Tailwind، Django، بناء من الصفر، منتج جاهز للبيع لعملاء مع تخصيص بسيط).

الملفات المكمّلة: `tools.md` (الأدوات والإصدارات)، `blueprint.md` (الصفحات والبناء)، `flows.md` (رحلات المستخدمين).

---

## 1. فكرة النظام في فقرة

النظام متجر إلكتروني عربي RTL للإكسسوارات، بيتبني مرة واحدة كـ **منتج قابل لإعادة الاستخدام**. كل عميل بيستلم نسخة (deployment) خاصة بيه من نفس الكود، والاختلاف بين العملاء بيتم في **الإعدادات** أولًا، وبعدين في **Adapters** (مزود الدفع والشحن والرسايل)، وآخر حاجة **Extensions** صغيرة خارج الـ core. المتجر الأول (الإكسسوارات) هو الـ demo اللي بيتحط في الـ portfolio.

## 2. Architecture Style

**Modular monolith + BFF + Background workers.**

- **Modular monolith:** Django واحد مقسّم لـ apps منفصلة المسؤوليات. مفيش microservices لأن مفيش requirement بيطلبها، وكل خدمة زيادة هي شغل تشغيل لكل عميل.
- **BFF (Backend for Frontend):** المتصفح بيكلم Next.js بس. Next.js بيكلم Django على شبكة خاصة. Django مش مكشوف للعامة إلا في 3 حاجات: `/admin/` (قدام Cloudflare Access + 2FA)، و`/webhooks/*`، وملفات الـ media.
- **Background workers:** Celery بيعمل كل اللي ممكن يتأخر أو يفشل (واتساب، الشحن، الـ Pixels، التقارير) بعيد عن الـ request بتاع العميل.

## 3. System Architecture

```text
                       ┌──────────────────────────┐
  العميل (موبايل) ───▶│ Cloudflare (CDN + WAF)   │
                       └────────────┬─────────────┘
                                    ▼
                       ┌──────────────────────────┐
                       │ Caddy (HTTPS + routing)  │
                       └──┬──────────┬─────────┬──┘
              /           │          │         │  /webhooks/*  (Paymob, Bosta, WhatsApp)
                          ▼          ▼         ▼
                 ┌────────────┐  ┌──────────────────────────────┐
                 │ Next.js    │  │ Django                       │
                 │ Storefront │─▶│  • DRF API (private)         │
                 │ (SSR/ISR)  │  │  • Admin (/admin, 2FA)       │
                 └────────────┘  │  • Webhook endpoints         │
              شبكة خاصة + سر داخلي └───────┬───────────┬─────────┘
                                          │           │
                                   ┌──────▼───┐   ┌───▼────────┐
                                   │PostgreSQL│   │   Redis    │
                                   └──────────┘   └───┬────────┘
                                                      ▼
                                          ┌────────────────────┐
                                          │ Celery worker+beat │
                                          └──┬─────┬─────┬─────┘
                                             ▼     ▼     ▼
                                        Paymob  Bosta  WhatsApp / SMTP / Pixels(CAPI)

        Object storage (R2): صور المنتجات (public via CDN) + إيصالات InstaPay (private، signed URLs)
```

### Component table

| Component | Responsibility | Inputs | Outputs | Talks to | Security boundary |
|---|---|---|---|---|---|
| **Storefront (Next.js)** | عرض الصفحات، السلة، الـ Checkout، الحساب. يطبق الـ theme tokens والـ feature flags | طلبات المتصفح، بيانات الـ API | HTML + JSON للمتصفح | Django (شبكة خاصة) | عام. مفيش أسرار في الـ client. الكوكيز HttpOnly |
| **API (Django + DRF)** | كل الـ Business logic: كتالوج، سلة، طلبات، دفع، شحن | طلبات من Next.js فقط | JSON | PostgreSQL، Redis، Celery | خاص. بيقبل طلبات بسر داخلي + كوكيز العميل المعاد توجيهها |
| **Admin (Django Admin)** | إدارة الطلبات والمنتجات والمخزون والإعدادات | موظفو المتجر | شاشات إدارة | PostgreSQL | قدام Cloudflare Access + 2FA (TOTP) + أدوار |
| **Webhook endpoints** | استقبال إشعارات Paymob وBosta وWhatsApp | طلبات من الخدمات الخارجية | `200` سريع + مهمة في الطابور | Redis (Celery) | عام. كل واحد بيتحقق بطريقته (HMAC / secret / `X-Hub-Signature-256`) |
| **Worker (Celery)** | تنفيذ المهام الخارجية بـ retry | مهام من Redis | تحديث حالات في DB، رسايل، شحنات | Paymob، Bosta، WhatsApp، SMTP، Pixels | شبكة خاصة. أسرار الخدمات من `.env` |
| **Scheduler (Celery Beat)** | مهام مجدولة (انتهاء الدفع المعلّق، تنبيه المخزون، مراجعة الشحنات، استرجاع السلة) | جدول ثابت في الكود | مهام للـ worker | Redis | خاص |
| **PostgreSQL** | مصدر الحقيقة الوحيد | Queries | — | Django فقط | شبكة خاصة، مفيش port عام، backup مشفّر |
| **Redis** | Broker + Rate limit counters | — | — | Django، Celery | شبكة خاصة |
| **Object storage (R2)** | الصور والإيصالات | رفع من Django | روابط CDN / signed URLs | Django، CDN | الإيصالات في bucket خاص |
| **Caddy + Cloudflare** | HTTPS، توجيه، حماية، Cache | كل الطلبات | توجيه للخدمة المناسبة | Next.js، Django | نقطة الدخول الوحيدة |

---

## 4. تنظيم الـ Backend (Django)

### قواعد الطبقات (Clean Architecture بصيغة خفيفة)

كل app جواه نفس الترتيب: `models` → `services` → `selectors` → `api` (+ `tasks` و`adapters`).

1. **الـ views رقيقة:** بتستقبل وتتحقق وتنادي service وترجّع. مفيش business logic فيها.
2. **كل الكتابة بتمر على `services`** جوه `transaction.atomic`. الـ selectors للقراءة بس.
3. **الـ apps بتكلم بعض عن طريق الـ services**، مش بتستورد models بعض وتكتب فيها مباشرة.
4. **أي خدمة خارجية ورا Adapter** (واجهة موحدة + implementation لكل مزود + Fake للاختبار).
5. **الـ side effects بعد الـ commit:** أي واتساب أو شحن أو Pixel بيتجدول بـ `transaction.on_commit` وبعدين Celery. المهام لازم تكون **idempotent** (تتنفذ مرتين من غير ضرر).
6. **شبكة أمان:** مهام Reconciliation دورية بتصلح أي حاجة ضاعت (webhook اتأخر، شحنة محتاجة حالة).

### الـ Apps

| App | تملك إيه | أهم Entities | تعتمد على |
|---|---|---|---|
| `core` | أدوات مشتركة: Idempotency، الأدوار، تطبيع الهاتف، audit | IdempotencyKey، AuditLog | — |
| `storefront_config` | إعدادات المتجر والـ theme والـ flags والمحتوى | StoreSettings، Page، Banner، HomeSection | `core` |
| `geo` | المحافظات والمدن والمناطق + ربطها بالكوريرز | Governorate، City، Area، CourierAreaMap | `core` |
| `catalog` | المنتجات والتصنيفات والتشكيلات | Category، Collection، Product، Variant، ProductMedia، OptionValue | `core` |
| `inventory` | المخزون والحجز والحركات | InventoryItem، StockMovement | `catalog` |
| `customers` | العملاء (الهاتف هو الهوية) والـ OTP والعناوين | Customer، Address، OTPChallenge، BlockedPhone | `geo` |
| `promotions` | الكوبونات وعروض الشحن المجاني والـ bundles | Coupon، Promotion، BundleRule | `catalog` |
| `cart` | السلة (مجهولة أو مرتبطة بعميل) | Cart، CartItem | `catalog`، `inventory`، `promotions` |
| `shipping` | مناطق الشحن والأسعار + Courier adapters + الشحنات | ShippingZone، ShippingRate، Shipment، ShipmentEvent | `geo` |
| `payments` | Payment adapters + الدفعات + Webhook events | Payment، PaymentAttempt، WebhookEvent، TransferProof | `core` |
| `orders` | الطلبات والـ state machine والـ checkout والمرتجعات | Order، OrderItem، OrderStatusEvent، ReturnRequest | `cart`، `payments`، `shipping`، `inventory` |
| `gifting` | خيارات الهدية (علب، كروت) والـ Builder والـ Quiz | GiftBox، GiftCard، OrderGift، QuizRule | `catalog`، `orders` |
| `notifications` | القوالب والإرسال والـ logs (واتساب، إيميل) | MessageTemplate، NotificationLog | `core` |
| `reviews` | التقييمات بالصور | Review، ReviewPhoto | `orders`، `catalog` |
| `wishlist` | المفضلة وتنبيه رجوع المخزون | WishlistItem، StockAlert | `catalog`، `customers` |
| `loyalty` | مكافأة بعد الطلب والإحالات | RewardCoupon، Referral | `orders`، `promotions` |
| `analytics` | إرسال أحداث Pixels/CAPI والتقارير | EventOutbox (اختياري)، تقارير مجمعة | `orders` |

> الترتيب في عمود "تعتمد على" هو اتجاه الاعتماد المسموح. أي اعتماد دائري ممنوع.

### نموذج إعادة الاستخدام (White-label)

| الطبقة | إيه اللي بيتغير | مثال | يتعدل فين |
|---|---|---|---|
| **1. Config** (الأولوية) | الاسم، اللوجو، الألوان (design tokens)، الخطوط، الـ WhatsApp number، السياسات، الصفحات، البنرات، المحافظات المتاحة، أسعار الشحن، الـ modules (feature flags)، IDs التحليلات | عميل يطفي الـ Gift Builder ويفتح الـ Reviews | `StoreSettings` + `.env` + محتوى من الأدمن |
| **2. Adapters** | مزود الدفع والشحن والرسايل | عميل يستخدم Kashier ومحدش بيستخدم Bosta | `clients/<name>/config` يختار الـ adapter، ولو جديد يتكتب adapter واحد |
| **3. Extensions** | ميزة خاصة بعميل | تقرير مخصص أو حقل إضافي في الـ checkout | Django app إضافي في `clients/<name>/` وroute override في الـ storefront. **مفيش تعديل في الـ core** |

**القاعدة:** لو العميل طلب حاجة، اسأل بالترتيب: يتحل بـ Config؟ يتحل بـ Adapter؟ لو لأ، Extension. وإن اتكررت Extension عند عميلين، تتحول لـ module في الـ core بـ flag.

**ليه Single-tenant:** كل عميل بياناته ودفعه وشحنه منفصلين، فالأمان والتخصيص أبسط. تكلفته تشغيل نسخة لكل عميل (Docker Compose جاهز). لو عدد العملاء كبر لدرجة إن التشغيل بقى عبء، ده وقت تقيّم Multi-tenant كمنتج منفصل.

---

## 5. Data Architecture

### الكيانات الأساسية

| المجال | Entity | حقول أساسية | ملاحظات |
|---|---|---|---|
| Config | StoreSettings (singleton) | الاسم، الـ theme tokens، الـ modules JSON، رقم واتساب، مزود الدفع/الشحن المفعّل، حدود الشحن المجاني، سياسات، IDs التحليلات | واحد لكل deployment |
| Catalog | Product | title_ar، title_en (اختياري)، slug، الوصف، الخامة، العناية، category، collection، status | الـ slug فريد |
| Catalog | Variant | SKU، اللون، المقاس/الطول، price_piasters، compare_at_price_piasters، الوزن | السعر integer بالقروش |
| Catalog | ProductMedia | الصورة/الفيديو، النوع (close-up، on-hand، scale، packaging)، الترتيب، alt_ar | يدعم صورة الـ In-scale |
| Inventory | InventoryItem | variant، `on_hand`، `reserved`، حد التنبيه | المتاح = `on_hand - reserved` |
| Inventory | StockMovement | variant، الكمية، السبب (reserve/release/ship/adjust)، المرجع | سجل لا يتعدل |
| Customers | Customer | phone (E.164 +20)، الاسم، الحالة | الهاتف فريد وهو الهوية |
| Customers | Address | customer، governorate، city/area، الشارع، landmark، ملاحظات | يدعم "علامة مميزة" |
| Customers | BlockedPhone | phone، السبب، التاريخ | فلتر الاحتيال |
| Geo | Governorate / City / Area | الاسم عربي/إنجليزي | شجرة ثابتة مزامَنة من الكورير |
| Geo | CourierAreaMap | area، courier، external_id | يعالج مشكلة تطابق العناوين، مع override من الأدمن |
| Cart | Cart / CartItem | token (cookie)، customer اختياري، variant، qty، السعر وقت الإضافة | تنتهي بعد مدة |
| Promotions | Coupon / Promotion | الكود، النوع، القيمة، الحد الأدنى، حدود الاستخدام، الانتهاء | |
| Orders | Order | number، customer snapshot (الاسم، الهاتف)، address snapshot، status، المجموع، الشحن، الخصم، المصدر (UTM)، idempotency_key | Snapshot عشان تعديل العميل لعنوانه ما يغيّرش طلب قديم |
| Orders | OrderItem | variant، الكمية، سعر الوحدة، العنوان وقت الشراء | |
| Orders | OrderStatusEvent | order، from، to، actor، السبب، التاريخ | Timeline كامل |
| Orders | ReturnRequest | order، البنود، السبب، النوع (استبدال/استرجاع)، الحالة | يربط بمرتجع الكورير |
| Payments | Payment | order، provider، method، المبلغ، status، reference | |
| Payments | WebhookEvent | provider، event_id (unique)، payload، processed_at | يمنع معالجة الحدث مرتين |
| Payments | TransferProof | payment، صورة/مرجع التحويل، حالة المراجعة | InstaPay اليدوي |
| Shipping | ShippingZone / ShippingRate | المحافظات، السعر، المدة، حد الشحن المجاني | |
| Shipping | Shipment | order، courier، tracking_number، AWB، status، cod_amount، cod_settled | |
| Shipping | ShipmentEvent | shipment، الحالة الخارجية، الداخلية، الوقت | سجل الحالات |
| Gifting | GiftBox / GiftCard / OrderGift | السعر، المخزون، الرسالة، إخفاء السعر، المستلم، ميعاد التسليم | العلب ليها مخزون كمنتجات |
| Reviews | Review / ReviewPhoto | order_item، التقييم، النص، الصور، حالة الموافقة | لازم مرتبطة بطلب مسلّم |
| Wishlist | WishlistItem / StockAlert | customer أو phone، variant | |
| Notifications | MessageTemplate / NotificationLog | الاسم، اللغة، النوع (utility/marketing)، الحالة، message_id | الـ log بيمنع التكرار |
| Core | IdempotencyKey / AuditLog | المفتاح، النتيجة، من غيّر إيه | |

### العلاقات (مبسّطة)

```text
Category ─< Product ─< Variant ─1 InventoryItem
Collection >─< Product
Customer ─< Address            Customer ─< Order
Cart ─< CartItem >─ Variant
Order ─< OrderItem >─ Variant
Order ─< OrderStatusEvent       Order ─< Payment ─< WebhookEvent
Order ─< Shipment ─< ShipmentEvent
Order ─0..1 OrderGift >─ GiftBox/GiftCard
Order ─< ReturnRequest          OrderItem ─0..1 Review ─< ReviewPhoto
Governorate ─< City ─< Area ─< CourierAreaMap
```

### قواعد البيانات المهمة

1. **الفلوس:** Integer بالقروش في كل حتة (السعر، الخصم، الشحن، الإجمالي). التحويل لجنيه للعرض بس.
2. **المخزون:** `available = on_hand - reserved`. الحجز بيتم **داخل نفس الـ transaction** بتاع إنشاء الطلب بـ `select_for_update` على سطور المخزون (عشان اتنين ميشتروش آخر قطعة). الحجز بيتحرر عند الإلغاء أو انتهاء المهلة، وبيتحول لخصم فعلي عند الشحن.
3. **Snapshots:** الطلب بيحتفظ بنسخة من بيانات العميل والعنوان وأسعار البنود وقت الشراء.
4. **الوقت:** UTC في الداتا، وعرض بتوقيت `Africa/Cairo`.
5. **الهاتف:** يتطبع لصيغة E.164 قبل أي حفظ أو مقارنة.
6. **Indexes مهمة:** `Customer.phone` (unique)، `Order.number` (unique)، `Order(status, created_at)`، `WebhookEvent(provider, event_id)` (unique)، `Variant.sku` (unique)، `InventoryItem(variant)`، `Product.slug` (unique)، trigram على نص البحث العربي المطبّع.
7. **بيانات حساسة:** رقم الموبايل والعنوان، وإيصالات التحويل. لا نخزن بيانات الكروت أبدًا (Hosted Checkout بيمنع وصولها لنا). الإيصالات في bucket خاص، وسجلات اللوج بتخفي جزء من الرقم.

### الـ State machines

**Order.status**

| من | إلى | المحفّز |
|---|---|---|
| (جديد، دفع أونلاين أو InstaPay) | `awaiting_payment` | إنشاء الطلب |
| (جديد، COD) | `awaiting_confirmation` | إنشاء الطلب |
| `awaiting_payment` | `confirmed` | Webhook دفع ناجح، أو الأدمن يوافق على إيصال InstaPay |
| `awaiting_payment` | `cancelled` | فشل أو انتهاء مهلة الدفع |
| `awaiting_confirmation` | `confirmed` | العميل ضغط "تأكيد" في واتساب، أو الأدمن أكّد بعد مكالمة |
| `awaiting_confirmation` | `cancelled` | العميل ألغى، أو الأدمن ألغى |
| `confirmed` | `preparing` | الأدمن بدأ التجهيز |
| `preparing` | `shipped` | الشحنة اتعملت واتسلّمت للكورير |
| `shipped` | `delivered` | حالة تسليم من الكورير |
| `shipped` | `returned` | رجوع للمرسل (RTO) |
| `delivered` | `returned` | مرتجع معتمد |
| أي حالة قبل `shipped` | `cancelled` | بقرار مسموح |

**Payment.status:** `pending` → `paid` | `failed`، وبعد الدفع `refunded` أو `partially_refunded`. في COD الدفعة `pending` لحد التسليم وبعدها `paid`، ومعاها `cod_settled` على الشحنة عند تحويل الكورير للفلوس.

**Shipment.status (داخلي):** `pending_creation`، `created`، `picked_up`، `in_transit`، `out_for_delivery`، `delivered`، `delivery_failed`، `returning`، `returned`، `cancelled`. الـ Adapter بيترجم حالات الكورير للحالات دي. جدول الترجمة بيتكتب ويتختبر وقت التنفيذ من توثيق الكورير.

---

## 6. End-to-End Flows (التقنية)

### Flow A — طلب COD من الألف للياء

| # | الخطوة | المكون |
|---|---|---|
| 1 | العميل يدوس "تأكيد الطلب" ومعاه `Idempotency-Key` | Next.js → Django `POST /checkout` |
| 2 | تحقق: الهاتف (E.164 وغير محظور)، العنوان ↔ المحافظة، المخزون، الكوبون، السعر النهائي من السيرفر (مش من المتصفح) | `orders` service |
| 3 | في transaction واحدة: إنشاء الطلب `awaiting_confirmation`، حجز المخزون، تسجيل Payment `pending` | `orders` + `inventory` |
| 4 | بعد الـ commit: مهمة إرسال Template "تأكيد الطلب" بأزرار (تأكيد / تعديل العنوان / إلغاء) + مهمة أحداث التحليلات | Celery |
| 5 | العميل يضغط "تأكيد" → Webhook من واتساب → الطلب `confirmed` | Webhook + `orders` |
| 6 | الأدمن يجهّز → "إنشاء شحنة" → مهمة Bosta → رقم تتبع وAWB | `shipping` + Celery |
| 7 | Webhook من Bosta بتغيّر الحالة → ShipmentEvent + تحديث الطلب + رسالة تتبع للعميل | Webhook + `notifications` |
| 8 | التسليم → الطلب `delivered`، الدفعة `paid`، وبعد يومين مهمة طلب التقييم (لو الـ flag مفتوح) | Celery Beat |

**فشل واسترداد:** الرد على الواتساب ما جاش خلال مهلة قابلة للضبط ← الطلب يظهر في **COD queue** والأدمن يكلمه. فشل إنشاء الشحنة ← retry ثم تنبيه الأدمن. الـ webhook اتأخر ← مهمة Reconciliation بتسأل Bosta عن الشحنات النشطة.

### Flow B — دفع أونلاين (Paymob)

1. Checkout ينشئ الطلب `awaiting_payment` ويحجز المخزون بمهلة.
2. الـ Backend ينادي Paymob (Intention API) ويرجّع رابط الدفع المستضاف. العميل يتحول لصفحة Paymob (لا نلمس بيانات الكارت).
3. Paymob تبعت **Webhook** لـ `/webhooks/paymob`. نتحقق من التوقيع (HMAC، وتفاصيله من الـ docs وقت التنفيذ)، نسجّل `WebhookEvent` بـ event_id فريد، ونحدّث Payment والطلب.
4. العميل يرجع لـ `/payment/result`. الصفحة **ما بتعتمدش على الـ redirect** لتحديد النجاح، بتسأل الـ Backend عن حالة الطلب.

**فشل واسترداد:** Webhook مكرر ← يتجاهل (unique event_id). Webhook ما وصلش ← مهمة بتسأل Paymob عن الدفعات المعلّقة. انتهاء المهلة ← الطلب يتلغي والمخزون يتحرر.

### Flow C — InstaPay يدوي

الطلب `awaiting_payment` ← الصفحة تعرض رقم/handle الـ InstaPay (من Store Settings) ومبلغ الطلب ← العميل يحوّل ويرفع صورة الإيصال أو مرجع العملية ← الأدمن يراجع في شاشة "Payments & InstaPay" ويوافق ← `confirmed`. **ليه يدوي:** مصادر مزود الدفع بتذكر إن InstaPay للتجار لسه قيد الإطلاق، فمش هنبني على حاجة مش مؤكدة.

### Flow D — Webhooks الواردة (قاعدة عامة)

التحقق أولًا، بعدين تسجيل الحدث، بعدين رد `200` سريع، بعدين المعالجة في Celery.
- **Paymob:** HMAC (من الـ docs).
- **Bosta:** سر مشترك بمقارنة constant-time. الـ payload إشارة بس، والحالة الحقيقية بتتقرا من الـ API.
- **WhatsApp:** GET handshake بـ `hub.mode` و`hub.verify_token` و`hub.challenge`. POST موقّع بـ `X-Hub-Signature-256` على الـ raw body بالـ app secret، ونحفظ `message id` لمنع التكرار.

### Flow E — دخول العميل (OTP)

رقم الموبايل ← طلب OTP (Rate limit لكل رقم وIP) ← رسالة واتساب (Authentication template) ← إدخال الكود ← جلسة HttpOnly. **فشل:** الرسالة ما وصلتش ← زر إعادة الإرسال بعد مهلة، وSMS fallback اختياري (Open Question).

### Flow F — تحديث الصفحات بعد تعديل الأدمن

الأدمن يعدل منتج ← بعد الـ commit مهمة تنادي نقطة `revalidate` في Next.js بسر مشترك ← صفحات المنتج والتصنيف تتجدد (ISR) من غير ما ننتظر انتهاء الـ cache.

---

## 7. API & Integrations (Proposed)

كل المسارات تحت `/api/v1`. بتتولّد وثائقها من OpenAPI. "Auth": **Public** = بدون تسجيل، **Cart** = كوكي السلة، **Session** = عميل مسجّل، **Signed** = رابط موقّع، **Webhook** = توقيع المرسل.

| Endpoint (proposed) | Purpose | Auth | Input | Output | Side effects |
|---|---|---|---|---|---|
| `GET /store/config` | الإعدادات العامة (theme، flags، سياسات) | Public | — | Config JSON | — |
| `GET /pages/{slug}` | صفحات المحتوى | Public | slug | محتوى | — |
| `GET /home` | أقسام الصفحة الرئيسية | Public | — | بنرات وأقسام | — |
| `GET /categories`, `GET /collections` | التصنيفات والتشكيلات | Public | — | قوائم | — |
| `GET /products` | قائمة + فلاتر + بحث + ترتيب | Public | filters, q, page | منتجات + facets | — |
| `GET /products/{slug}` | تفاصيل المنتج | Public | slug | منتج + variants + media | — |
| `GET /products/{slug}/related` | "كمّل الإطلالة" | Public | slug | منتجات | — |
| `GET /products/{slug}/reviews` | التقييمات | Public | slug, page | تقييمات | — |
| `GET /geo/governorates`, `GET /geo/governorates/{id}/areas` | قوائم العناوين | Public | id | مناطق | — |
| `POST /cart` | إنشاء سلة | Public | — | cart token | كوكي |
| `GET /cart` | السلة بالأسعار والشحن | Cart | — | سلة + إجماليات | — |
| `POST /cart/items`, `PATCH/DELETE /cart/items/{id}` | تعديل البنود | Cart | variant, qty | سلة | — |
| `POST/DELETE /cart/coupon` | تطبيق/إزالة كوبون | Cart | code | سلة | — |
| `GET /cart/shipping-estimate` | تقدير الشحن | Cart | governorate | تكلفة + مدة | — |
| `POST /checkout` | إنشاء الطلب | Cart + `Idempotency-Key` | بيانات العميل والعنوان وطريقة الدفع وخيار الهدية | رقم الطلب + خطوة الدفع التالية | حجز مخزون، مهام الرسائل والتحليلات |
| `POST /orders/{number}/payment/start` | بدء دفع Paymob | Signed | method | رابط الدفع | مكالمة Paymob |
| `POST /orders/{number}/transfer-proof` | رفع إيصال InstaPay | Signed | صورة/مرجع | تأكيد | تنبيه الأدمن |
| `GET /orders/track` | تتبع بالرقم + الموبايل | Public + Rate limit | number, phone | Timeline | — |
| `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/logout`, `GET /auth/me` | الدخول | Public / Session | phone, code | جلسة / بيانات | رسالة واتساب |
| `GET /me/orders`, `GET /me/orders/{number}` | طلبات العميل | Session | — | طلبات | — |
| `GET/POST/PATCH/DELETE /me/addresses` | العناوين | Session | عنوان | عناوين | — |
| `POST /me/orders/{number}/return` | طلب استرجاع/استبدال | Session | بنود وسبب | طلب مرتجع | تنبيه الأدمن |
| `GET/POST/DELETE /wishlist` | المفضلة وتنبيه الرجوع | Session أو رقم | variant | قائمة | — |
| `POST /reviews` | إرسال تقييم | Signed (رابط من واتساب) | تقييم، نص، صور | تأكيد | يدخل للمراجعة |
| `GET /gift/options`, `POST /gift/quote` | علب وكروت وتسعير الهدية | Public | اختيارات | سعر | — |
| `POST /gift/finder` | Quiz الهدية | Public | 3 إجابات | 3 اقتراحات | — |
| `POST /webhooks/paymob` | نتائج الدفع | Webhook (HMAC) | حدث | `200` | تحديث دفع/طلب |
| `POST /webhooks/bosta` | حالات الشحن | Webhook (سر) | حدث | `200` | تحديث شحنة/طلب + رسالة |
| `GET/POST /webhooks/whatsapp` | handshake + ردود الأزرار + حالات الرسائل | Webhook (توقيع) | حدث | `200` / challenge | تأكيد/إلغاء طلب |
| `POST /internal/revalidate` (Django → Next) | تحديث الـ cache | سر مشترك | paths | `200` | تجديد صفحات |

**الأدمن** مش بيستخدم API: هو Django Admin (شاشات سيرفر) + صفحات custom.

---

## 8. Security & Reliability

| الخطر | الـ Control |
|---|---|
| الوصول لبيانات العملاء | الـ API خاص (شبكة داخلية)، الأدمن قدام Cloudflare Access + 2FA، أدوار (Owner / Operator / Content) |
| تلاعب بالسعر من المتصفح | السعر والشحن والخصم بيتحسبوا دايمًا في السيرفر |
| بيع آخر قطعة لاتنين | `select_for_update` على المخزون داخل transaction الـ checkout |
| تكرار الطلب (ضغط مرتين / ريفريش) | `Idempotency-Key` على `/checkout` |
| Webhook مزوّر أو مكرر | تحقق توقيع/سر + `WebhookEvent` فريد + إعادة قراءة الحالة من المصدر |
| تخمين OTP أو تتبع الطلبات | Rate limit (DRF + Redis) على OTP والتتبع والكوبونات، والتتبع برقم + موبايل |
| رفع ملفات ضارة | فحص النوع والحجم بـ Pillow، إزالة EXIF (فيها الموقع)، الإيصالات في bucket خاص بـ signed URLs |
| XSS في رسالة الهدية والتقييمات | Escape في React + تنظيف المدخلات في الـ API |
| طلبات COD الوهمية | تأكيد واتساب، قائمة أرقام محظورة، عربون للطلبات العالية (بحد قابل للضبط)، تقرير RTO لكل محافظة وكورير |
| تسريب الأسرار | `.env` لكل عميل خارج Git، مفاتيح مختلفة لكل بيئة |
| فشل خدمة خارجية | Retries + Reconciliation + بدائل يدوية موثقة (الأدمن يعمل الشحنة يدويًا، COD يفضل متاح) |
| فقدان البيانات | Backup ليلي مشفّر خارج السيرفر + تجربة restore شهرية |
| ثغرات الاعتماديات | Dependabot + `pip-audit` و`npm audit` في الـ CI + تحديث شهري |
| الخصوصية | سياسة خصوصية وموافقة صريحة لرسايل الـ marketing، وراجع قانون حماية البيانات الشخصية المصري مع مختص (مش استشارة قانونية من هنا) |

---

## 9. Deployment & Environments

| البيئة | الوصف |
|---|---|
| **Local** | `docker compose up` يشغّل الكل + بيانات demo (seed) + كوريرز ومزودي دفع Fake |
| **Staging** (اختياري) | نفس الـ Compose على VPS صغير + حسابات Sandbox (Paymob test، Bosta staging، رقم WhatsApp تجريبي) |
| **Production لكل عميل** | VPS + Compose + `.env` خاص + دومين + Cloudflare |

**الـ Compose services:** `caddy`، `storefront` (Next)، `api` (gunicorn)، `worker` (Celery)، `beat` (Celery Beat)، `postgres`، `redis`. **CI/CD:** GitHub Actions يبني Images ويرفعها لـ GHCR، والسيرفر يسحب ويعيد التشغيل.

**Observability:** Sentry للأخطاء، Uptime Kuma لفحص (الـ storefront، `/api/health`، الـ webhooks)، وتنبيه الأدمن لو مهمة Celery فشلت بعد كل الـ retries.

## 10. متى نضيف حاجة جديدة (مسارات الترقية)

| الإشارة | الإضافة |
|---|---|
| الكتالوج عدى آلاف المنتجات أو العميل عايز بحث بتسامح أخطاء | Meilisearch/Typesense |
| الـ DB هي عنق الزجاجة في القراءة | Read replica + cache لنتائج الكتالوج |
| عملاء كتير والتشغيل بقى تقيل | تقييم Multi-tenant كمنتج منفصل |
| عميل عايز تطبيق موبايل | الـ API جاهز (OpenAPI)، وبيتبني Client جديد |
| عميل عايز AI | Extension منفصل، مش في الـ core |
