# Product Planning Blueprint — Accessories Platform (White-label E-commerce, Egypt)

**Mode:** Full
**Based on:** `Accessories_Ecommerce_Discovery_Report.pdf` (14 نوفمبر 2026) + قرارات المحادثة. التاريخ: 14 نوفمبر 2026.

الملفات المكمّلة: `tools.md` (الأدوات والإصدارات)، `architecture-overview.md` (المكونات والداتا والـ APIs والأمان)، `flows.md` (رحلات المستخدمين).

---

## 1. Planning Summary

بنبني **منصة متجر إلكتروني عربي RTL** للإكسسوارات والهدايا في مصر، مرة واحدة وكاملة، كمنتج جاهز للـ portfolio ولبيعه لعملاء بتخصيص بسيط. **الاتجاه:** Next.js + TypeScript + Tailwind للواجهة، وDjango + DRF + PostgreSQL للـ Backend، وCelery + Redis للمهام. **القرار الرئيسي:** Modular monolith بـ **Single-tenant لكل deployment**، وكل اختلاف بين العملاء يتحل بالترتيب: Config ثم Adapters ثم Extensions، بدون لمس الـ core. **مفيش AI** في النظام.

## 2. Architecture Drivers

| Driver | Architectural consequence |
|---|---|
| مطور واحد (Python)، ومشروع كبير بيتبني مرة واحدة | Modular monolith، Django Admin جاهز، أدوات بسيطة، ترتيب بناء بالاعتماديات (مش إصدارات) |
| منتج قابل للبيع بتخصيص بسيط | Single-tenant، Config/Feature flags/Theme tokens، Adapters لكل خدمة خارجية، مجلد `clients/` |
| دفع مصري متعدد (COD وكروت ومحافظ وInstaPay) | Payment Adapter interface، وCOD وInstaPay اليدوي كمزودين من الدرجة الأولى |
| مرتجعات COD 25–35% (تقدير تجاري) | الطلب بيعدي بحالة `awaiting_confirmation`، وتأكيد واتساب، وقائمة محظورين، وتقارير RTO |
| موبايل أولًا، شبكة 4G ضعيفة، عربي RTL | SSR/ISR، صور محسنة، JS قليل، Logical CSS، i18n من أول يوم |
| فلوس ومخزون وطلبات متزامنة | Integer بالقروش، حجز مخزون بـ transaction، Idempotency، Webhook dedupe، State machines |

## 3. Scope & Assumptions

### In scope (كل ده بيتبني مع بعض، والـ modules بتتحكم فيها Feature flags)

- **Core:** كتالوج (Variants، صور بالمقاس، خامة، دليل مقاسات)، مخزون وحجز، بحث وفلاتر، سلة، كوبونات وشحن مجاني، Checkout صفحة واحدة بدون حساب، عناوين مصرية بعلامة مميزة، شحن حسب المحافظة، تتبع الطلب.
- **الدفع:** COD، Paymob (كروت، محافظ، Apple/Google Pay، تقسيط حسب تفعيل الحساب)، InstaPay يدوي.
- **التشغيل:** تأكيد COD بواتساب، قائمة محظورين، شحن عبر Bosta (إنشاء، AWB، تتبع، Webhooks)، مرتجعات واستبدال، لوحة تحكم وتقارير (RTO لكل محافظة/كورير، AOV، نسبة التأكيد)، 2FA للأدمن.
- **Modules (Flags):** هدية Lite (تغليف + كارت)، Gift Builder الكامل، Gift Finder Quiz، تقييمات بصور، Wishlist وتنبيه الرجوع، استرجاع السلة، Loyalty/Referral بسيط (كود مكافأة بعد الطلب)، Bundles، Collections/Drops بعداد حقيقي، نسخة إنجليزية.
- **النمو والجودة:** GA4/Meta/TikTok Pixels + Conversions API، Clarity، SEO بالعربي (Schema وSitemap).
- **المنتج:** نظام Config/Theme tokens، مجلد `clients/`، Docker Compose للنشر، دليل تشغيل، Demo data، اختبارات وCI.

### Out of scope

AR try-on (تكلفة عالية وفايدة مش مثبتة في الـ Discovery)، أي ميزة AI، تطبيقات موبايل، Marketplace متعدد البائعين، POS، Multi-tenant SaaS، عملات متعددة، فئات الساعات/النظارات/الشنط كـ **منطق خاص** (بتتضاف كتصنيفات عادية لو العميل عايز).

### Assumptions (صحّح اللي غلط)

| # | Assumption |
|---|---|
| A1 | أنت المطور الوحيد، وبتكتب Python كويس وTypeScript بمستوى يكفي للـ Frontend |
| A2 | المتجر الأول (إكسسوارات) هو Demo للـ portfolio، ممكن يتحول لمتجر حقيقي أو لا |
| A3 | العملاء المستهدفين مصريين، وبيستخدموا Paymob وBosta وواتساب (أو بدائل ورا Adapters) |
| A4 | كل عميل بيدفع استضافة VPS خاصة بيه، أو بتستضيفها له بسعر |
| A5 | InstaPay للتجار مش مضمون كـ API، فهو يدوي |
| A6 | الإصدارات: Django 6.1 → 6.2 LTS، PostgreSQL 18، Next.js 16 (تفاصيلها في `tools.md`) |

### تعارض مع الـ Discovery (ومعالجته)

| الـ Discovery قال | القرار الحالي | المعالجة |
|---|---|---|
| ابدأ V1 بفئة أو اتنين وأجّل الباقي | بناء كامل مرة واحدة | الـ modules متعزلة ورا Flags، وترتيب البناء بيخلي النواة تشتغل الأول، وأخطر Module (Gift Builder) في الآخر. لو الوقت ضاق، بتتقفل الـ flags وتتأجل من غير ما النواة تتأثر |
| استخدم منصة جاهزة (Shopify/Woo) في V1 | Django من الصفر | الهدف اتغير من "إطلاق متجر أسرع" لـ "منتج قابل لإعادة الاستخدام". التعويض: Django Admin، Adapters، وSeed data |
| اعمل اختبار طلب قبل شراء مخزون | المشروع منتج مش متجر واحد | الاختبار بيتحول لجزء من **Checklist إطلاق كل عميل** (في `flows.md` Flow 11) |
| InstaPay ضمن Paymob | InstaPay يدوي | المصادر بتذكر إنه لسه قيد الإطلاق للتجار |
| استرجاع السلة والتقييم بالواتساب في P1 | Optional ورا flags | تكلفتهم (Marketing templates) أعلى بكتير من رسايل التأكيد |
| Gift Builder "منتج تاني" يتأجل | داخل الـ scope كآخر module | مفتوح لقرار العميل، ويتقفل بـ flag |

## 4. Technology Stack & Rationale

| Area | Selection | الإصدار |
|---|---|---|
| Frontend | Next.js + TypeScript + Tailwind | 16.x / 4.3.x |
| Backend | Django + DRF | 6.1.x (→ 6.2 LTS) |
| Database | PostgreSQL | 18.x |
| Jobs | Celery + Redis | 5.6.x |
| Storage | R2 (S3-compatible) | — |
| Hosting | VPS + Docker Compose + Caddy + Cloudflare | — |
| AI | مفيش | — |

الـ stack ده مناسب لأن أنت بتعرف Python، وDjango بيدّيك لوحة التحكم (أكبر قطعة في أي متجر من الصفر)، وNext.js بيدّي أداء الموبايل والـ SEO، وكل حاجة أكبر من كده (search engine، microservices، Kubernetes) من غير requirement. التفاصيل كاملة في `tools.md`.

## أين الأقسام التانية؟

| القسم | الملف |
|---|---|
| System Architecture، End-to-End Flows، Data Architecture، API & Integrations، Security & Reliability | `architecture-overview.md` |
| User Flows، Experience Journey | `flows.md` |
| الصفحات، الأقسام، Feature Mapping، الاختبار، ترتيب البناء، المراجعة النقدية، الأسئلة، التسليم | هنا |

---

## 10. Pages / Screens

**Total count: 37** — واجهة عامة (16) + منطقة العميل (5) + لوحة الإدارة (16). مش بنعد الـ Drawers والـ Modals ولا Variants نفس القالب.

### واجهة عامة (Storefront)

| # | Page / Screen | Purpose | User / Role | Entry | Main actions | Next step |
|---|---|---|---|---|---|---|
| 1 | Home `/` | تعريف + طريق سريع للمنتجات | زائر | إعلان/ريلز/بحث | تصفح قسم، بحث، واتساب | Listing أو PDP |
| 2 | Listing `/c/[slug]` | عرض تصنيف أو تشكيلة أو New/Sale (قالب واحد) | زائر | Home/قائمة | فلترة، ترتيب | PDP |
| 3 | Search `/search` | نتائج البحث | زائر | شريط البحث | فلترة | PDP |
| 4 | Product (PDP) `/p/[slug]` | قرار الشراء | زائر | Listing/إعلان | اختيار Variant، هدية، إضافة للسلة | Cart |
| 5 | Cart `/cart` | مراجعة السلة والشحن المجاني | زائر | Drawer/PDP | تعديل، كوبون | Checkout |
| 6 | Checkout `/checkout` | إتمام الطلب | زائر/عميل | Cart | بيانات، عنوان، دفع، تأكيد | Thanks أو الدفع |
| 7 | Payment result `/payment/result` | نتيجة دفع Paymob | عميل | رجوع من Paymob | يشوف النتيجة، يعيد المحاولة | Thanks أو Checkout |
| 8 | InstaPay payment `/orders/[number]/pay` | تعليمات التحويل ورفع الإيصال | عميل | بعد الـ Checkout | نسخ البيانات، رفع إيصال | Thanks |
| 9 | Order confirmation `/orders/[number]/thanks` | تأكيد الطلب والخطوة القادمة | عميل | بعد الطلب | واتساب، تتبع، حفظ البيانات | Track/Account |
| 10 | Track order `/track` | تتبع بالرقم + الموبايل | عميل | رابط واتساب | عرض Timeline، طلب استرجاع | Account/Return |
| 11 | Gift Builder `/gift/builder` | بناء علبة هدية | مشتري هدية | PDP/Home | اختيار قطعة وعلبة وكارت ومستلم | Cart |
| 12 | Gift Finder `/gift/finder` | اقتراح هدية بـ 3 أسئلة | مشتري هدية | Home | الإجابة وفتح اقتراح | PDP/Builder |
| 13 | Wishlist `/wishlist` | المفضلة | عميل | أيقونة القلب | إضافة للسلة، تنبيه رجوع | PDP/Cart |
| 14 | Review `/review/[token]` | إرسال تقييم بالصور | عميل | رابط واتساب | تقييم + صور | PDP |
| 15 | Content page `/pages/[slug]` | من نحن، تواصل، شحن واسترجاع، خصوصية، شروط، دليل مقاسات (قالب واحد) | زائر | Footer/PDP | قراءة، واتساب | رجوع |
| 16 | Not found / Error | استرداد من خطأ | الكل | رابط غلط | رجوع للرئيسية/بحث | Home |

### منطقة العميل (Account)

| # | Page | Purpose | Role | Entry | Main actions | Next step |
|---|---|---|---|---|---|---|
| 17 | Login (OTP) `/account/login` | دخول بالموبايل | عميل | بعد الطلب/قائمة | طلب كود، إدخاله | Orders |
| 18 | Orders `/account/orders` | قائمة الطلبات | عميل مسجّل | بعد الدخول | عرض، إعادة شراء | Order detail |
| 19 | Order detail `/account/orders/[number]` | تفاصيل وتتبع واسترجاع | عميل مسجّل | Orders | تتبع، طلب مرتجع | Return/Support |
| 20 | Addresses `/account/addresses` | إدارة العناوين | عميل مسجّل | Account | إضافة/تعديل | Checkout |
| 21 | Profile & rewards `/account/profile` | بيانات وأكواد مكافأة | عميل مسجّل | Account | تعديل، نسخ كود | Shop |

### لوحة الإدارة (Django Admin + صفحات مخصصة)

| # | Screen | Purpose | Role | نوع التنفيذ |
|---|---|---|---|---|
| 22 | Dashboard | طلبات اليوم، تحتاج تأكيد، مخزون منخفض، شحنات متأخرة، مبيعات | Owner/Operator | **Custom** |
| 23 | Orders | قائمة وتفاصيل وتغيير حالة وTimeline | Operator | Admin + actions |
| 24 | COD confirmation queue | الطلبات المنتظرة تأكيد، مع اتصال/واتساب | Operator | **Custom** |
| 25 | Shipments board | حالة الشحنات وAWB والمتأخر | Operator | **Custom** |
| 26 | Payments & InstaPay review | مراجعة الإيصالات والدفعات | Operator | Admin + preview |
| 27 | Returns & exchanges | طلبات المرتجع والاستبدال | Operator | Admin |
| 28 | Products & variants | منتجات وصور ومخزون أولي | Content | Admin |
| 29 | Inventory & low stock | حركات وتنبيهات | Operator | Admin + report |
| 30 | Categories & collections | تنظيم الكتالوج | Content | Admin |
| 31 | Promotions | كوبونات وشحن مجاني وBundles | Owner | Admin |
| 32 | Gift options | علب وكروت وأسعارها | Owner | Admin |
| 33 | Reviews moderation | موافقة/رفض | Content | Admin |
| 34 | Customers & blocked phones | عملاء وقائمة المحظورين | Operator | Admin |
| 35 | Content | صفحات وبنرات وأقسام الرئيسية | Content | Admin |
| 36 | Store settings | هوية، modules، دفع/شحن، IDs | Owner | **Custom** |
| 37 | Notifications | قوالب وسجل الإرسال | Owner | Admin |

### Page specs (الصفحات الأساسية)

### Page: Home
- **Purpose:** توصل العميلة لمنتج في أقل من 10 ثواني.
- **User / role:** زائر من موبايل (غالبًا من إعلان).
- **User goal:** تلاقي الحاجة اللي بتدور عليها أو تتلهم.
- **Entry:** ريلز، إعلان، بحث، رابط مباشر.
- **Main content:** أحدث تشكيلة، 6 أقسام بحد أقصى، "هدايا جاهزة" حسب الميزانية، الأكتر مبيعًا، آراء بصور، شريط ثقة.
- **Main actions:** فتح قسم/منتج، بحث، واتساب.
- **Data needed:** `GET /home`، `GET /store/config`.
- **API dependencies:** `/home`, `/categories`, `/products` (best sellers).
- **Permissions:** عام.
- **States:** loading (Skeleton)، empty (مفيش منتجات: رسالة + واتساب)، error (إعادة محاولة)، success.
- **Next step:** Listing أو PDP.

### Page: Listing
- **Purpose:** تصفح منظم بفلاتر.
- **User goal:** تضيّق الاختيارات لحاجة مناسبة.
- **Entry:** Home، قائمة، بحث.
- **Main content:** عنوان + عدد المنتجات، شبكة بمنتجين في الصف على الموبايل، Badges صادقة، صورة تانية بالسحب.
- **Main actions:** فلترة (Bottom sheet)، ترتيب، "أضف سريع" للمنتجات بدون Variants.
- **Data needed / API:** `GET /products` (filters, page).
- **States:** loading، empty ("مفيش نتايج" + مسح الفلاتر)، error، success. الفلاتر بتتحفظ بعد الرجوع من PDP.
- **Next step:** PDP.

### Page: Product (PDP)
- **Purpose:** صفحة القرار، وده مكان كسب الثقة (الحجم والخامة).
- **User goal:** تتأكد إن القطعة مناسبة وتطلبها.
- **Entry:** Listing، إعلان.
- **Main content:** معرض 5–8 صور + فيديو قصير + In-scale، الاسم والسعر والتقييم، Variants كـ Chips، دليل مقاسات inline، خيار هدية، شريط ثقة، الخامة والعناية، "كمّل الإطلالة"، تقييمات بصور.
- **Main actions:** اختيار Variant، تفعيل الهدية، "أضف للسلة" (ثابت أسفل الشاشة).
- **Data needed / API:** `GET /products/{slug}`، `/related`، `/reviews`.
- **States:** loading، out-of-stock ("خلصت! أبلغك؟")، error، success.
- **Next step:** Cart Drawer ثم Checkout.

### Page: Cart
- **Purpose:** مراجعة سريعة قبل الدفع.
- **Main content:** البنود، شريط "فاضلك X ج.م للشحن المجاني"، اقتراح Upsell واحد، كود الخصم مطوي، تقدير الشحن والإجمالي.
- **Main actions:** تعديل كمية، حذف، كوبون، متابعة.
- **API:** `GET /cart`, `/cart/items`, `/cart/coupon`, `/cart/shipping-estimate`.
- **States:** empty (رجوع للتسوق)، error، success. السعر بيتحسب في السيرفر.
- **Next step:** Checkout.

### Page: Checkout
- **Purpose:** أقل احتكاك لإتمام الطلب.
- **User goal:** تطلب بدون مجهود أو حساب.
- **Entry:** Cart.
- **Main content:** ملخص قابل للطي، الموبايل أول حقل، الاسم، المحافظة ← المنطقة ← الشارع ← علامة مميزة، الشحن والمدة، بطاقات طرق الدفع بسطر شرح لكل واحدة، رسالة الهدية (لو مفعّلة)، كوبون مطوي، الإجمالي الثابت، زر "تأكيد الطلب".
- **Main actions:** إدخال البيانات، اختيار الدفع، تأكيد.
- **Data needed / API:** `GET /geo/*`، `POST /checkout` (Idempotency-Key)، `POST /orders/{n}/payment/start`.
- **Permissions:** عام (Guest).
- **States:** تحقق فوري بجانب الحقل، loading عند التأكيد (الزر معطّل)، خطأ مخزون (يوضح القطعة)، رقم محظور، success.
- **Next step:** Thanks / صفحة الدفع.

### Page: Track order
- **Purpose:** تهدئة القلق بعد الطلب وتقليل رسايل "فين طلبي؟".
- **Main content:** رقم الطلب + موبايل، Timeline، رقم تتبع الكورير، زر واتساب.
- **API:** `GET /orders/track` (Rate limit، رد عام لو مفيش نتيجة).
- **States:** empty (بيانات غير مطابقة)، error، success. **Next step:** طلب استرجاع/Account.

### Page: Admin — COD confirmation queue
- **Purpose:** مفيش طلب COD يتشحن قبل التأكيد.
- **User / role:** Operator. **Goal:** يحسم كل طلب منتظر.
- **Main content:** الطلبات بالأقدم، القيمة، المحافظة، وقت الرسالة، حالة الرد، زر واتساب/اتصال.
- **Main actions:** تأكيد، تعديل عنوان، إلغاء مع سبب، إضافة للمحظورين.
- **Permissions:** Operator/Owner. **States:** empty ("مفيش طلبات منتظرة")، success.
- **Next step:** Shipments board.

---

## 11. Page Sections & Content Order

### Page: Home
Order: Header -> Announcement -> Hero -> Categories -> Ready gifts -> Best sellers -> Social proof -> Trust strip -> Footer

| # | Section | Purpose | Content | User action | Data source |
|---|---|---|---|---|---|
| 1 | Header (ثابت) | وصول ثابت لأهم الأدوات | بحث، سلة، قائمة، واتساب | بحث/فتح السلة | Config |
| 2 | Announcement bar | شحن مجاني وعروض حقيقية | نص + شريط تقدم | قراءة | Promotions |
| 3 | Hero | أحدث تشكيلة (بانر واحد، مش slider) | صورة + عنوان + CTA | فتح التشكيلة | HomeSection |
| 4 | Categories | وصول للأقسام (6 حد أقصى) | صور واضحة + أسماء | فتح قسم | Categories |
| 5 | Ready gifts | طريق للهدايا حسب الميزانية | شرائح ميزانية + Quiz | فتح Gift Finder | Gifting |
| 6 | Best sellers | دليل اجتماعي + اختيار سريع | منتجات | فتح PDP | Orders (aggregates) |
| 7 | Social proof | ثقة | صور عميلات + تقييمات | قراءة | Reviews |
| 8 | Trust strip | تهدئة المخاوف | شحن • استبدال • دفع عند الاستلام | — | Config |
| 9 | Footer | السياسات والتواصل | روابط، واتساب، طرق الدفع | فتح صفحة | Pages |

**Why this order:** العميلة جاية من ريلز لمنتج، فالوصول للمنتجات أولًا (Hero ثم الأقسام)، وبعدها الدليل الاجتماعي والثقة بعد ما بقت مهتمة.

### Page: Product (PDP)
Order: Gallery -> Title/Price/Rating -> Variants -> Size guide -> Gift option -> Trust strip -> Add to cart (sticky) -> Material & care -> Complete the look -> Reviews

| # | Section | Purpose | Content | User action | Data source |
|---|---|---|---|---|---|
| 1 | Gallery | تثبيت الحجم والجودة | 5–8 صور (قريبة، على اليد، بجانب عملة، تغليف) + فيديو صامت | سحب/تكبير | ProductMedia |
| 2 | Title/Price/Rating | تعريف القطعة | الاسم، السعر، النجوم والعدد | — | Product، Reviews |
| 3 | Variants | اختيار | لون/مقاس كـ Chips، توفر | اختيار | Variant، Inventory |
| 4 | Size guide (inline) | إزالة قلق المقاس | جدول وطريقة قياس | قراءة | Page/Product |
| 5 | Gift option | تحويل لهدية | Checkbox + سعر التغليف | تفعيل | GiftBox |
| 6 | Trust strip | تقليل التردد | استبدال سهل • دفع عند الاستلام • شحن بتتبع | — | Config |
| 7 | Add to cart (sticky) | الفعل | زر ثابت أسفل الشاشة | إضافة | Cart |
| 8 | Material & care | صدق الخامة | أكورديون | قراءة | Product |
| 9 | Complete the look | رفع AOV | منتجات مكملة | إضافة | Related |
| 10 | Reviews | إثبات | معرض صور ثم النصوص | قراءة | Reviews |

**Why this order:** الأولوية للحجم والخامة (سبب أول للتردد)، وبعدها زر الشراء والثقة، والتقييمات آخر لمن يحتاج إثبات إضافي.

### Page: Checkout
Order: Order summary -> Phone -> Name -> Address -> Shipping -> Payment -> Gift message -> Coupon -> Total & Confirm

| # | Section | Purpose | Content | User action | Data source |
|---|---|---|---|---|---|
| 1 | Order summary (قابل للطي) | طمأنة | البنود والإجمالي | فتح/طي | Cart |
| 2 | Phone (أول حقل) | هوية + استرجاع السلة | حقل 01xxxxxxxxx | كتابة | — |
| 3 | Name | تعريف | حقل واحد | كتابة | — |
| 4 | Address | أدق عنوان | محافظة ← منطقة ← شارع ← علامة مميزة | اختيار/كتابة | Geo |
| 5 | Shipping | شفافية | التكلفة والمدة | — | ShippingRate |
| 6 | Payment | اختيار الطريقة | بطاقات + شرح سطر | اختيار | Config |
| 7 | Gift message | اختياري | كتابة الرسالة وإخفاء السعر | كتابة | Gifting |
| 8 | Coupon (مطوي) | عدم خلق بحث عن كوبونات | حقل | فتح/تطبيق | Promotions |
| 9 | Total & Confirm | الفعل | الإجمالي شامل الشحن + "تأكيد الطلب" | تأكيد | Cart |

**Why this order:** أسهل البيانات أولًا والموبايل أول (استرجاع السلة)، والدفع بعد معرفة الشحن عشان الإجمالي ميتغيرش.

### Page: Admin — COD queue
Order: Filters -> Queue list -> Order drawer (details + actions)

| # | Section | Purpose | Content | User action | Data source |
|---|---|---|---|---|---|
| 1 | Filters | تضييق | محافظة، قيمة، وقت | فلترة | Orders |
| 2 | Queue list | الأولويات | الأقدم أولًا، حالة الرد | اختيار طلب | Orders |
| 3 | Order drawer | الحسم | تفاصيل + تأكيد/تعديل/إلغاء + اتصال/واتساب | حسم | Orders، Notifications |

**Why this order:** الأقدم أولًا لتقليل وقت الانتظار، والتفاصيل جنب القائمة لتجنب التنقل.

---

## 14. Feature-to-Architecture Mapping

| Feature | Frontend | Backend | Data | External | Notes |
|---|---|---|---|---|---|
| كتالوج وPDP (Variants، خامة، In-scale) | Listing، PDP | `catalog` API | Product، Variant، ProductMedia | R2/CDN | ISR + تجديد عند التعديل |
| بحث وفلاتر | Search، Bottom sheet | `GET /products` + `django-filter` | Product + Index trigram | — | تطبيع عربي للنص |
| سلة وشحن مجاني | Cart Drawer + Cart | `cart` + `promotions` | Cart، CartItem، Promotion | — | السعر في السيرفر |
| Checkout Guest بصفحة واحدة | Checkout | `POST /checkout` | Order، OrderItem | — | Idempotency |
| عناوين مصرية + ربط الكورير | Checkout (قوائم) | `geo` + sync من Bosta | Governorate، Area، CourierAreaMap | Bosta | Override من الأدمن |
| شحن حسب المحافظة + تقدير | Cart، Checkout | `shipping` | ShippingZone، ShippingRate | — | |
| COD + تأكيد واتساب | Thanks، COD queue | `orders` + `notifications` | Order، NotificationLog | WhatsApp | Template + أزرار |
| Paymob (كروت، محافظ، Apple/Google Pay، تقسيط) | Checkout، Payment result | `payments` + Webhook | Payment، WebhookEvent | Paymob | الطرق حسب حساب التاجر |
| InstaPay يدوي | صفحة الدفع اليدوي | `payments` | TransferProof | R2 (private) | مراجعة الأدمن |
| تتبع الطلب | Track | `orders` + `shipping` | Order، ShipmentEvent | Bosta | Rate limit |
| الشحن (إنشاء، AWB، Webhooks) | Shipments board | `shipping` adapter | Shipment، ShipmentEvent | Bosta | Reconciliation |
| حماية COD (محظورين، عربون، قواعد) | Checkout (رسالة) | `customers` + `orders` | BlockedPhone | — | قواعد قابلة للضبط |
| هدية Lite | PDP، Checkout | `gifting` | OrderGift، GiftBox | — | العلب كمنتجات بمخزون |
| Gift Builder + Quiz | Builder، Finder | `gifting` | GiftBox، GiftCard، QuizRule | — | آخر Module |
| حسابات OTP وعناوين | Account | `customers` | Customer، Address، OTPChallenge | WhatsApp | Rate limit |
| Wishlist + تنبيه رجوع | Wishlist، PDP | `wishlist` | WishlistItem، StockAlert | WhatsApp | |
| تقييمات بصور | PDP، Review | `reviews` | Review، ReviewPhoto | WhatsApp (Marketing) | Flag |
| استرجاع السلة | — | `cart` + Beat | Cart | WhatsApp (Marketing) | Flag + تكلفة |
| Loyalty/Referral | Profile | `loyalty` | RewardCoupon، Referral | — | بسيط: كود بعد الطلب |
| مرتجعات واستبدال | Order detail | `orders` | ReturnRequest | Bosta | |
| لوحة التحكم والتقارير | Admin | `analytics` aggregates | Order، Shipment | — | RTO لكل محافظة وكورير |
| المخزون والحجز | — | `inventory` | InventoryItem، StockMovement | — | `select_for_update` |
| Pixels وConversions API | Pixels في الـ Frontend | Celery tasks | EventOutbox (اختياري) | GA4، Meta، TikTok | Flag لكل عميل |
| SEO بالعربي | Metadata، Sitemap، Schema | `/pages` و`/products` | — | — | JSON-LD Product |
| i18n (عربي + إنجليزي) | `next-intl` | حقول `_ar`/`_en` | Product، Page | — | عربي افتراضي |
| White-label (Config/Flags/Tokens) | Theme tokens | `storefront_config` | StoreSettings | — | الـ core بدون تعديل |
| 2FA وأدوار الأدمن | — | `django-otp` + Groups | User، Group | Cloudflare Access | |
| Backups ومراقبة | — | Scripts + Sentry | — | R2، Sentry، Uptime Kuma | restore شهري |

> مفيش صف فيه عمود فاضي بيحتاج حل.

---

## 16. Testing Strategy

| Critical journey | Test level | What proves it works |
|---|---|---|
| Checkout COD كامل (Guest) | E2E (Playwright، موبايل + 4G بطيئة) | طلب `awaiting_confirmation` + رسالة اتبعتت (Fake) + تظهر في COD queue |
| آخر قطعة لمشتريين في نفس اللحظة | Integration (تزامن) | واحد بس ينجح والتاني يتلقى رسالة مخزون |
| تكرار الضغط على "تأكيد الطلب" | API | نفس الطلب يرجع بنفس `Idempotency-Key` |
| Paymob: نجاح، فشل، Webhook مكرر، Webhook متأخر | Integration + Fixtures (`respx`) | حالة واحدة صحيحة، و`WebhookEvent` فريد، والـ Reconciliation تصلح |
| تحول حالات الطلب (State machine) | Unit | الانتقالات المسموحة فقط، والممنوعة ترفع خطأ |
| ردود واتساب (تأكيد/إلغاء) والتوقيع | Integration | توقيع غلط ← رفض، وتكرار `message id` ← تجاهل |
| Webhook Bosta وترجمة الحالات | Integration + Fixtures | كل حالة خارجية لها حالة داخلية، والـ polling يصلح الغايب |
| حساب السعر والشحن والكوبونات | Unit | الأرقام بالقروش مطابقة، وحالات الحدود (حد أدنى، انتهاء، شحن مجاني) |
| OTP والـ Rate limit | API | قفل بعد محاولات، ولا تسريب لوجود رقم |
| التتبع بدون تسريب | API | رد عام لبيانات غير مطابقة |
| صلاحيات الأدمن | Integration | كل Role يوصل لشاشاته بس، و2FA إجباري |
| رفع الصور والإيصالات | Integration | رفض غير الصور، EXIF مشيل، الإيصال بـ signed URL |
| العنوان والمزامنة | Integration | مناطق الكورير متطابقة، والـ override يشتغل |
| أداء الموبايل | Lighthouse CI | LCP/TBT ضمن حدود تحددها وقت التنفيذ على 4G بطيئة |
| Accessibility + RTL | Playwright + axe | مفيش مشاكل حرجة، والاتجاه صحيح في الصفحات الأساسية |
| تجهيز عميل جديد | Smoke (Checklist) | Flow 11 في `flows.md` ينجح بدون تعديل الـ core |
| Backup/Restore | Drill شهري | نسخة تتسترد وتفتح |

اختبار الأمان الشامل قبل الإطلاق هو خطوة منفصلة (skill `security-test`).

---

## 17. Build Order

ده **ترتيب فني حسب الاعتماديات** مش إصدارات ولا جدول زمني. كل Phase بتسيب النظام شغال.

### Phase 0 — Foundation
- **Builds:** Monorepo، Docker Compose للتطوير، Django project بإعدادات لكل بيئة، Next skeleton، CI، lint/test، `StoreSettings`.
- **Depends on:** لا شيء.
- **Output:** `docker compose up` يشغّل Django وNext وPostgres وRedis، والـ CI أخضر.
- **Parallelizable:** فتح حسابات Paymob (Sandbox) وBosta (Staging) وMeta (تطبيق + رقم تجريبي).
- **Must wait:** كل اللي بعده.

### Phase 1 — Geo, Catalog, Inventory
- **Builds:** `geo`، `catalog`، `inventory` + Admin + Seed (25 منتج وصور + شجرة المحافظات).
- **Depends on:** Phase 0.
- **Output:** منتجات بـ Variants ومخزون من الأدمن، و`GET /products` شغال.
- **Parallelizable:** Phase 8 (الواجهة).
- **Must wait:** Cart.

### Phase 2 — Customers & Auth
- **Builds:** `customers`، OTP (Messenger وهمي)، العناوين، أدوار الأدمن + 2FA.
- **Depends on:** Phase 0، 1 (geo).
- **Output:** دخول OTP وعناوين محفوظة، والأدمن بـ 2FA.
- **Parallelizable:** Phase 3.

### Phase 3 — Cart, Promotions, Shipping rates
- **Builds:** `cart`، `promotions`، `shipping` (مناطق وأسعار).
- **Depends on:** Phase 1.
- **Output:** سلة بإجماليات وشحن مجاني وتقدير شحن.
- **Must wait:** Orders.

### Phase 4 — Orders & COD Checkout
- **Builds:** `orders` (Checkout، State machine، الحجز، Idempotency، Timeline)، API التتبع.
- **Depends on:** Phase 2، 3.
- **Output:** طلب COD كامل من الـ API، والمخزون بيتحجز، وتتبع بالرقم والموبايل.
- **Must wait:** Payments، Shipping.

### Phase 5 — Payments
- **Builds:** Payment adapter interface، Manual transfer، Paymob (Hosted Checkout + Webhook + Reconciliation)، `WebhookEvent`.
- **Depends on:** Phase 4، وحساب Paymob Sandbox.
- **Output:** دفع تجريبي ناجح وفاشل ومكرر بدون ازدواج.
- **Parallelizable:** Phase 6.

### Phase 6 — Shipping (Bosta)
- **Builds:** Courier adapter، مزامنة المناطق، إنشاء شحنة وAWB، Webhook وترجمة الحالات، Reconciliation.
- **Depends on:** Phase 4، وStaging من Bosta.
- **Output:** شحنة تتعمل من الأدمن وحالتها بتتحدث.

### Phase 7 — Notifications
- **Builds:** Adapter واتساب (Templates، Webhook، التوقيع)، بوابة تأكيد COD، SMTP.
- **Depends on:** Phase 4، وتطبيق Meta وقوالب معتمدة (ابدأ بدري).
- **Output:** رسالة تأكيد بأزرار، وضغطة الزرار بتغيّر حالة الطلب.

### Phase 8 — Storefront shell & catalog pages
- **Builds:** Next، Theme tokens، i18n/RTL، العميل المولّد من OpenAPI، Home، Listing، Search، PDP، Header/Footer.
- **Depends on:** Phase 1 (API جاهز أو mock).
- **Output:** تصفح كتالوج حقيقي على موبايل بسرعة مقبولة.
- **Parallelizable:** Phase 2–7.

### Phase 9 — Cart, Checkout, Payment & Tracking pages
- **Builds:** Cart Drawer + Cart، Checkout، Payment result، InstaPay، Thanks، Track.
- **Depends on:** Phase 3–6، 8.
- **Output:** رحلة الشراء كاملة E2E (COD وPaymob وInstaPay).

### Phase 10 — Account, Wishlist, Reviews, Returns
- **Builds:** صفحات الحساب، Wishlist، Reviews، ReturnRequest.
- **Depends on:** Phase 2، 4، 9.

### Phase 11 — Admin custom screens
- **Builds:** Dashboard، COD queue، Shipments board، مراجعة الإيصالات، Store settings، Content.
- **Depends on:** Phase 4–7.
- **Output:** مشغّل يدير اليوم كله من الأدمن.

### Phase 12 — Gift module
- **Builds:** Gift Builder الكامل وGift Finder Quiz (هدية Lite بتتبني قبل كده مع الـ Checkout في Phase 4 و9).
- **Depends on:** Phase 9.
- **Must wait:** لا شيء بعده بيعتمد عليه.

### Phase 13 — Growth modules (Flags)
- **Builds:** Loyalty/Referral، استرجاع السلة، طلب التقييم، Bundles، Collections/Drops.
- **Depends on:** Phase 7، 9، 10.

### Phase 14 — Analytics & SEO
- **Builds:** Pixels وConversions API، Clarity، Sitemap، Schema، Metadata بالعربي.
- **Depends on:** Phase 9.

### Phase 15 — Hardening & Packaging
- **Builds:** مراجعة أمان وأداء، Backup وrestore، المراقبة، README ودليل التشغيل، Demo seed، Screenshots، `clients/` template، **اختبار العميل التاني**.
- **Depends on:** كل اللي قبله.
- **Output:** منتج جاهز للعرض وللتسليم لعميل.

### Folder structure

```text
accessories-platform/
  backend/
    config/            إعدادات Django (base/dev/prod)، urls، celery
    apps/
      core/  storefront_config/  geo/  catalog/  inventory/
      customers/  promotions/  cart/  shipping/  payments/  orders/
      gifting/  notifications/  reviews/  wishlist/  loyalty/  analytics/
    tests/
  storefront/          Next.js (app/, components/, lib/api-client, i18n/)
  clients/
    _template/         config + seed + env.example + theme tokens
    <client-name>/     config وextensions خاصة بالعميل (بدون لمس الـ core)
  deploy/              docker-compose، Caddyfile، scripts (backup/restore)
  docs/                tools.md, blueprint.md, architecture-overview.md, flows.md
  .github/workflows/   CI
```

---

## 18. Critical Review

### Overengineering check

- **مبرَّر بـ requirement:** Celery + Redis (واتساب والشحن بـ retry ومهام مجدولة)، Adapters (مزودين مختلفين لكل عميل)، Idempotency وWebhook dedupe (فلوس)، BFF (أمان وSSR).
- **مش موجود لأن مفيش requirement:** GraphQL، search engine، microservices، Kubernetes، Multi-tenant، AI، carousel library، GTM.
- **اللي لازم تراقبه:** Optional tools (`django-unfold`، `mypy`، Chatwoot) مش دخلين إلا لو لقيت سبب حقيقي.
- **أكبر خطر Scope مش Technology:** Gift Builder وLoyalty وAbandoned cart وQuiz بتزود المساحة. مفصولين ورا flags عشان ينقطعوا بدون كسر.

### Riskiest technical assumption (قابل للاختبار)

> **"أي عميل جديد يتجهز بالـ Config والـ Adapters وExtension صغيرة، من غير ما نعدّل ولا ملف في الـ core."**

**اختبره:** لما النواة تشتغل، اعمل عميل تاني وهمي (هوية مختلفة، تصنيفات مختلفة، COD + دفع يدوي بس، من غير Bosta) من `clients/` وحدها. لو احتجت تعدل أي ملف في `apps/` أو `storefront/` الأساسي، يبقى الفصل مش كفاية ولازم تصلحه قبل ما تبيع حاجة.

**افتراضات تانية خارج نطاق كودك:** موافقات Paymob (تحقق الأعمال) وMeta (قوالب واتساب) وBosta (مفاتيح) ممكن تتأخر. اعتمد على Sandbox وFakes وابدأها من أول يوم.

### Locked decisions (متتغيرش بسهولة)

| القرار | ليه |
|---|---|
| Single-tenant لكل deployment | تغييره لـ multi-tenant بعدين بيمس كل جدول وكل query |
| Integer بالقروش للفلوس | تحويلها بعد وجود بيانات مؤلم ومعرّض لأخطاء |
| رقم الموبايل (E.164) هو هوية العميل | كل الطلبات والتتبع والـ OTP قايمين عليه |
| State machines (Order/Payment/Shipment) ومعاني الحجز | كل الواجهات والتقارير والرسايل بتعتمد عليها |
| الـ Adapter interfaces (دفع، شحن، رسائل) | هي نقطة التخصيص للعملاء |
| BFF: المتصفح ما بيكلمش Django مباشرة | الأمان والـ CORS والـ Cache مبنيين عليه |
| REST + OpenAPI contract | الـ Frontend بيولّد منه الأنواع |
| UTC في الداتا + `Africa/Cairo` للعرض | منع أخطاء الوقت والـ DST |
| عربي افتراضي + i18n من أول يوم | إضافته بعد بناء الواجهات مكلفة |

---

## 19. Open Questions & Risks

| Item | Type | Impact | Proposed resolution |
|---|---|---|---|
| حجم المشروع على مطور واحد | Risk | عالي | ترتيب البناء بالاعتماديات، وflags للـ modules، وإمكانية قفل الـ Gift Builder والنمو لو الوقت ضاق |
| حساب Paymob (تحقق الأعمال) وتفعيل الطرق | Question | عالي (لو اتأخر مفيش دفع حقيقي) | افتح Sandbox الآن، وابني على Fake provider، وCOD يفضل شغال |
| مفاتيح Bosta (Staging/Production) وحالات الـ API | Question | عالي | اطلبها بدري، وتأكد من جدول الحالات وقت Phase 6 |
| اعتماد Meta وقوالب واتساب، وأي رقم هيتربط بالـ API | Question | عالي | ابدأ بدري، وقرر رقم للـ API منفصل عن رقم الدعم اليدوي |
| الدعم البشري على واتساب (Inbox) | Question | متوسط | ابدأ برقم منفصل، وبعدين قيّم Chatwoot أو BSP |
| بديل OTP لو واتساب مش متاح (SMS مثلًا) | Question | متوسط | قرار وقت Phase 2: ابدأ واتساب فقط مع إتاحة الحساب كـ Optional |
| تكلفة رسايل واتساب Marketing | Risk | متوسط | Flags، وتقدير التكلفة لكل عميل قبل التفعيل، ومراجعة Meta rate card |
| مطابقة العناوين العربية مع الكورير | Risk | متوسط | جداول مزامنة محلية + override من الأدمن (التعليقات على plugins الشحن بتشتكي من ده) |
| توافق Django 6.1 مع الـ packages | Risk | متوسط | فحص قبل التثبيت، والرجوع لـ 5.2 LTS لو حصل تعارض |
| تحديثات أمان Next.js المتكررة | Risk | متوسط | Dependabot وتحديث شهري، وبدء على آخر patch |
| شكل Django Admin ودعم RTL في العروض | Risk | منخفض–متوسط | جرّب `django-unfold` مبكرًا، وإلا خليه الافتراضي |
| الترخيص والملكية لما تبيع الكود | Question | متوسط | قرر نموذج البيع (ترخيص/تسليم/صيانة) قبل أول عميل، ومع مختص قانوني |
| الامتثال القانوني (حماية المستهلك، حماية البيانات الشخصية، موافقة رسايل التسويق) | Question | متوسط | سياسات بالعربي وopt-in صريح، وراجعها مع مختص (مش استشارة قانونية) |
| تكلفة استضافة كل عميل ومين يدفعها | Question | منخفض | تحديد باقة افتراضية في وثيقة البيع |
| اسم المنتج والهوية الخاصة بالـ portfolio | Question | منخفض | قرار قبل Phase 15 |

---

## 20. Handoff to Development

**هنبني إيه؟** منصة متجر إلكتروني عربي RTL للإكسسوارات، منتج قابل للبيع لعملاء مع تخصيص بسيط.

**الـ stack؟** Next.js 16 + TypeScript + Tailwind 4 للواجهة. Django 6.1 (ثم 6.2 LTS) + DRF + PostgreSQL 18 + Celery/Redis للـ Backend. Docker Compose على VPS + Caddy + Cloudflare. مفيش AI.

**المكونات الكبرى؟** Storefront (Next) ← API (Django) ← PostgreSQL، وCelery للمهام، وAdmin (Django)، وAdapters للدفع (Paymob/COD/يدوي) والشحن (Bosta) والرسايل (WhatsApp).

**الصفحات؟** 37: 16 واجهة عامة، و5 للحساب، و16 للإدارة (تفاصيلها في القسم 10).

**الرحلات الرئيسية؟** شراء COD كزائر، دفع أونلاين، InstaPay، هدية، تتبع واسترجاع، تشغيل الأدمن، تجهيز عميل جديد (`flows.md`).

**الداتا والـ APIs؟** كيانات وعلاقات وState machines وقائمة endpoints في `architecture-overview.md` (الأقسام 5 و7).

**مكان الـ AI؟** مفيش.

**اللي يتبني الأول؟** Phase 0 → 1 → (3 + 2) → 4 مع بدء الواجهة (Phase 8) بالتوازي.

**الافتراضات المتبقية؟** A1–A6 (قسم 3)، والأسئلة المفتوحة في قسم 19.

**القرارات المقفولة؟** قسم 18.

### 3 خطوات هذا الأسبوع

1. **Phase 0:** أنشئ الـ monorepo وDocker Compose للتطوير وDjango project بالتقسيم اللي في المجلد وStoreSettings، وCI أخضر.
2. **افتح الحسابات اللي بتتأخر:** Paymob (Sandbox + بدء تحقق الأعمال)، Bosta (Staging)، Meta Developer (تطبيق + رقم تجريبي لواتساب).
3. **Phase 1 (بداية):** نماذج `catalog` و`inventory` و`geo` + Admin + Seed لـ 25 منتج demo، عشان الواجهة تبدأ على بيانات حقيقية.

**الخطوة التالية بعد الموافقة:** skill `deep-architecture` لشرح كل ملف وendpoint وجدول، وبعدها `coding-guidelines` للبناء folder بـ folder.
