# Project Tools — Accessories Platform (White-label E-commerce, Egypt)

Last verified: 14 نوفمبر 2026. الإصدارات هنا ranges بتتأكد وقت التثبيت، وبعدها بتتثبت في الـ lockfile.

**ازاي تقرأ الملف:** ✅ = اتحقق منه من مصدر رسمي أو أكتر. ⚠️ = مصدر ثانوي أو لسه محتاج تأكيد وقت التثبيت. *Optional* = مش لازم عشان المشروع يشتغل.

الملفات التانية في الحزمة: `blueprint.md` (الخطة والصفحات والبناء)، `architecture-overview.md` (المكونات والداتا والـ APIs)، `flows.md` (رحلات المستخدمين).

---

## 1. Stack Summary

| Area | Tool / Technology | Version / Range | Purpose |
|---|---|---|---|
| Frontend | Next.js (App Router) + React + TypeScript + Tailwind CSS | Next.js 16.x (آخر patch بعد الـ security release بتاع 3 نوفمبر 2026) ✅، React 19.x، Tailwind 4.3.x ⚠️ | الـ Storefront: SSR/ISR، RTL، موبايل أولًا |
| Backend | Python + Django + Django REST Framework | Python 3.13، Django 6.1.x ✅ (والانتقال لـ 6.2 LTS بعد نزوله في أبريل 2027 ⚠️)، DRF 3.17+ ✅ | الـ Business logic، الـ API، لوحة التحكم |
| Database | PostgreSQL | 18.x ✅ (مدعوم لحد نوفمبر 2030) | بيانات الطلبات والمخزون والكتالوج |
| Cache / Broker | Redis (أو Valkey كبديل مباشر) | ⚠️ verify وقت التثبيت | Broker لـ Celery + Rate limiting |
| Background jobs | Celery + Celery Beat | 5.6.x ✅ | واتساب، الشحن، الـ retries، المهام المجدولة |
| File storage | S3-compatible object storage (الافتراضي Cloudflare R2) | ⚠️ verify الأسعار والحدود | صور المنتجات، إيصالات InstaPay (private) |
| Hosting | VPS واحد لكل عميل + Docker Compose + Caddy + Cloudflare | Docker Engine حديث، Caddy 2.x ⚠️ | النشر والـ HTTPS والـ CDN |
| AI / ML | مفيش | — | مفيش ميزة محتاجة AI (السبب في القسم 3 تحت) |

---

## 2. Libraries & SDKs

### Backend (Python)

| Package | Layer | Purpose | Why selected | Required? |
|---|---|---|---|---|
| `djangorestframework` | API | REST API | ناضج وتوثيقه كبير، وفيه Throttling جاهز | Yes |
| `drf-spectacular` | API | OpenAPI schema | بنولّد منه TypeScript types للـ Frontend | Yes |
| `django-filter` | API | فلترة المنتجات | فلاتر السعر واللون والخامة بدون كود يدوي | Yes |
| `psycopg` (v3) | DB | PostgreSQL driver | الـ driver الحديث الموصى به | Yes |
| `celery[redis]` | Jobs | Background tasks | السبب في جدول Technology Decisions (Async jobs) | Yes |
| `django-storages[s3]` + `boto3` | Files | الرفع لـ R2/S3 | بيشتغل مع أي S3-compatible | Yes |
| `Pillow` | Files | فحص الصور وتصغيرها وإزالة EXIF | أمان الرفع + تقليل الحجم | Yes |
| `phonenumbers` | Domain | تطبيع وفحص أرقام الموبايل المصرية | الرقم هو هوية العميل | Yes |
| `httpx` | Integrations | الاتصال بـ Paymob وBosta وWhatsApp | Timeouts ودعم async اختياري وسهل في الاختبار | Yes |
| `tenacity` | Integrations | Retry بـ backoff | للمكالمات الخارجية اللي بتفشل | Optional |
| `django-otp` | Security | 2FA للأدمن (TOTP) | الـ Discovery طلب 2FA ⚠️ تأكد من خطوات الدمج مع الـ admin | Yes |
| `django-axes` | Security | حماية تسجيل دخول الأدمن من التخمين | بسيط وبيقفل الهجمات | Optional (موصى به) |
| `django-environ` | Config | قراءة الإعدادات من `.env` | تكوين لكل عميل بدون تعديل كود | Yes |
| `gunicorn` + `whitenoise` | Serving | تشغيل Django وخدمة static للأدمن | WSGI كافي (مفيش WebSocket) | Yes |
| `sentry-sdk` | Observability | تتبع الأخطاء | يكشف مشاكل الـ production بسرعة | Optional (موصى به) |
| `django-unfold` | Admin | شكل أدمن أحدث للـ demos | مفيد للـ portfolio | Optional ⚠️ تأكد من دعم RTL قبل الاعتماد عليه |
| `django-import-export` | Admin | استيراد المنتجات من CSV وتصدير التقارير | بيسرّع تجهيز كل عميل جديد | Optional |
| `django-simple-history` | Audit | سجل تعديلات النماذج الحساسة | تتبع مين غيّر سعر أو حالة | Optional |

**مش محتاجينه:** `django-cors-headers` (الـ Frontend بيكلم الـ API من السيرفر مش من المتصفح)، `django-money` (الفلوس integer)، Meilisearch/Elasticsearch (الكتالوج صغير).

### Frontend (TypeScript)

| Package | Layer | Purpose | Why selected | Required? |
|---|---|---|---|---|
| `next`, `react`, `react-dom` | Core | الـ Storefront | SSR/ISR وتحسين الصور | Yes |
| `tailwindcss` (v4) | Styling | الـ Utility CSS | الـ Logical utilities (`ms-`/`me-`/`ps-`/`pe-`) بتخلي الـ RTL طبيعي ✅ | Yes |
| `next-intl` | i18n | عربي افتراضي + إنجليزي اختياري | الـ i18n من أول يوم أرخص بكتير من إضافته بعدين ⚠️ تأكد من دعم Next 16 | Yes |
| `react-hook-form` + `zod` | Forms | الـ Checkout وفورمات الحساب | تحقق فوري بجانب الحقل | Yes |
| `openapi-typescript` + `openapi-fetch` | API client | Types مولّدة من OpenAPI بتاع Django | أي تغيير في الـ API يكسر الـ build بدل ما يكسر الـ production | Yes |
| Radix UI primitives (أو shadcn/ui فوقها) | UI | Dialog وSheet وAccordion وTabs متاحة للجميع | Accessibility جاهزة ⚠️ تأكد من RTL | Yes |
| `vaul` | UI | Bottom sheet للفلاتر والسلة على الموبايل | مصمم للموبايل | Optional |
| `@tanstack/react-query` | State | Client-side data (بحث، Wishlist) | بس لو احتجنا تحديث تفاعلي | Optional |
| `lucide-react` | UI | أيقونات | خفيفة ومنظمة | Optional |

**مش محتاجينه:** مكتبة carousel (الـ PDP gallery بـ CSS scroll-snap)، GTM في الإطلاق الأول (بنبعت الأحداث من كودنا).

---

## 3. AI / Models

مش في المشروع. الـ Gift Finder Quiz بقواعد ثابتة، وكتابة وصف المنتجات يدوي. لو عميل طلب AI لاحقًا بيتضاف كـ extension مش في الـ core.

---

## 4. External Services

| Service | Purpose | Integration method | If it fails |
|---|---|---|---|
| **Paymob (Accept)** ✅ | كروت، محافظ (Vodafone Cash وOrange Cash وe& money وWe Pay)، Apple/Google Pay، تقسيط (valU وSympl وSouhoola وHalan وغيرهم) | Hosted Checkout عبر Intention API + Webhook + Redirect URLs. الـ base URL لمصر `accept.paymob.com` | الطلب يفضل `awaiting_payment`، وCOD وInstaPay اليدوي يفضلوا شغالين، وفيه Reconciliation task بتسأل Paymob عن الحالة |
| **Bosta** ✅ | إنشاء الشحنات (COD)، تتبع، إلغاء، طباعة AWB، Pickups، قوائم المدن والمناطق | REST API + Webhooks (بتبعت POST عند كل تغيير حالة ومعاها secret) | الشحنة تتعمل بـ retry، ولو فشلت يعملها الأدمن يدويًا من لوحة Bosta ويلصق رقم التتبع، وفيه polling للشحنات النشطة لو الـ webhook ضاع |
| **WhatsApp Business Platform (Cloud API)** ✅ | رسايل التأكيد والتتبع واستقبال ردود الأزرار | Templates + Webhook (GET handshake بـ `hub.*`، وPOST موقّع بـ `X-Hub-Signature-256`) | الطلب يفضل في طابور COD للأدمن عشان يكلم العميل، وفيه SMS fallback اختياري |
| **Cloudflare** | DNS وCDN وWAF وR2 وAccess (حماية `/admin`) | DNS + Proxy + R2 S3 API | الموقع يشتغل بدون CDN (أبطأ). والصور على R2 نسخة احتياطية في الـ backup |
| **SMTP provider** (أي مزود) | إيميلات المعاملات والتنبيهات | SMTP عبر Django | الإيميل Optional، والواتساب هو القناة الأساسية |
| **GA4 + Meta Pixel/Conversions API + TikTok Pixel/Events API + Microsoft Clarity** | قياس الفانل والإعلانات | Pixels من الـ Frontend + Events من الـ Backend بعد تأكيد الطلب | Optional لكل عميل (الـ IDs في Store Settings)، وفشلها مش بيوقف الطلب |
| **Sentry** + **Uptime Kuma** | أخطاء + مراقبة uptime | SDK + self-hosted | المتجر يشتغل، بس من غير تنبيهات |

**أسعار واتساب (⚠️ verify على Meta rate card):** من 1 يوليو 2025 التسعير بقى per-message. مدونات مزودين بتذكر لمصر حوالي 0.077$ لرسالة الـ marketing وحوالي 0.0043$ للـ utility، يعني الـ marketing أغلى بحوالي 18 ضعف. ده سبب إن استرجاع السلة وطلب التقييم ورا Feature Flags.

---

## 5. Infrastructure & DevOps

| Tool | Purpose | Required? |
|---|---|---|
| Git + GitHub (monorepo) | الكود في مكان واحد: `backend/` و`storefront/` | Yes |
| GitHub Actions | CI: lint + tests + build images | Yes |
| GHCR (GitHub Container Registry) | تخزين Docker images | Yes |
| Docker + Docker Compose | تشغيل: next, django, celery-worker, celery-beat, postgres, redis, caddy | Yes |
| Caddy | Reverse proxy و HTTPS تلقائي | Yes |
| Cloudflare (DNS/CDN/WAF/Access) | سرعة وحماية، وAccess قدام `/admin` | Yes |
| Backups | `pg_dump` ليلي مشفّر → bucket خارج السيرفر (مثلًا `restic` على R2 ⚠️) + تجربة restore شهرية | Yes |
| Sentry | Errors في Django وNext | Optional (موصى به) |
| Uptime Kuma | فحص الـ storefront والـ API والـ webhook endpoints | Optional (موصى به) |
| Dependabot (أو Renovate) | تنبيهات تحديث الاعتماديات | Yes (Next.js نزلت security release يوم 3 نوفمبر 2026) |
| Coolify أو Dokploy | واجهة نشر بدل SSH | Optional |

---

## 6. Development Tools

| Tool | Purpose | Required? |
|---|---|---|
| `uv` | إدارة Python وpackages وlockfile | Yes |
| `pnpm` | إدارة packages للـ Frontend | Yes |
| Ruff | Lint + format لـ Python | Yes |
| ESLint + Prettier (أو Biome) | Lint + format لـ TypeScript | Yes |
| `mypy` + `django-stubs` | فحص الأنواع في Python | Optional |
| `pytest` + `pytest-django` + `factory-boy` | اختبارات الـ Backend | Yes |
| `respx` | Mock لمكالمات `httpx` (Paymob/Bosta/WhatsApp) | Yes |
| Vitest | اختبارات وحدات الـ Frontend | Yes |
| Playwright | E2E على viewport موبايل وشبكة بطيئة + axe للـ accessibility | Yes |
| Bruno (أو Postman) | تجربة الـ API وحفظ الـ collections في Git | Optional |
| `pre-commit` | تشغيل الـ lint قبل الـ commit | Yes |
| Lighthouse CI | قياس أداء الموبايل في الـ CI | Yes |
| Chrome DevTools + جهاز موبايل حقيقي | اختبار على 4G ضعيف | Yes |

---

## 7. Technology Decisions

| Layer | Selected | Why | Alternative | Why not |
|---|---|---|---|---|
| Backend framework | Django + DRF | أنت متعلم Python، ولوحة التحكم جاهزة تقريبًا (أكبر شغلانة في الـ build من الصفر)، وفيه أمان أساسي جاهز | ASP.NET Core / Node | لوحة التحكم تتبني من الصفر |
| Django version | 6.1.x ثم 6.2 LTS بعد نزوله ⚠️ | 6.1 هو الحالي، والانتقال 6.1 → 6.2 LTS أسهل من البدء على 5.2 والمرور بـ 6.0 و6.1 | Django 5.2 LTS | ✅ مدعوم أمنيًا لحد أبريل 2028 لكن فيه خطوتين ترقية قدام. **Fallback:** لو أي package أساسي مش بيدعم 6.1 نرجع لـ 5.2 LTS |
| API style | REST + OpenAPI | الـ Frontend بيولّد Types من الـ schema | GraphQL | تعقيد زيادة بدون requirement |
| Frontend ↔ Backend | Next.js كـ BFF: المتصفح بيكلم Next بس، وNext بيكلم Django على شبكة خاصة | مفيش CORS، وسطح هجوم أصغر، وSSR أسرع | المتصفح يكلم Django مباشرة | CORS وCSRF أعقد، والـ API كله عام |
| Customer auth | رقم موبايل + OTP، Session cookie (HttpOnly) | العميل المصري بيتعامل بالموبايل، وبدون باسورد | Email + password | احتكاك أعلى |
| Payments | Adapter interface: Paymob + COD + Manual transfer (InstaPay) | كل عميل ممكن يبدّل المزود بدون لمس الـ core | تكامل Paymob مباشر في الـ views | بيقفل المنتج على مزود واحد |
| Async jobs | Celery + Redis | Django 6.0 فيه Tasks framework لكنه ما بيوفرش worker، والـ backends الجاهزة للتطوير والاختبار بس ✅ | Django Tasks | محتاج infra خارجي برضه |
| Search | PostgreSQL (trigram + تطبيع عربي) | كتالوج صغير لمتوسط | Meilisearch / Typesense | تعقيد بدون requirement. بيتضاف لو الكتالوج زاد عن آلاف أو احتاج typo tolerance |
| Images | Next.js `<Image>` من R2 وCloudflare CDN، مع تصغير وإزالة EXIF عند الرفع | صفر كود إضافي | Variants مجهزة مسبقًا أو Cloudinary | تعقيد/تكلفة بدون داعي |
| Hosting | VPS + Docker Compose لكل عميل | بسيط وقابل للنسخ لكل عميل | Kubernetes / PaaS | Kubernetes مبالغة، PaaS أغلى لكل عميل |
| Multi-tenancy | **Single-tenant لكل deployment** | كل عميل بياناته معزولة وتخصيصه أسهل، وتعديل الـ core للـ multi-tenant بعدين مكلف جدًا | Multi-tenant SaaS | يحتاج عزل بيانات وفوترة وتشغيل مركزي، وده منتج تاني |
| Money | Integer بالقروش (piasters) | تجنب أخطاء الكسور، وPaymob بيشتغل بالـ minor units | `DecimalField` | مقبول لكن أسهل نغلط في التحويل |
| Admin | Django Admin مخصّص + صفحات مخصصة للـ COD queue والـ Dashboard | أسرع طريق للوحة تحكم كاملة | Admin مبني بـ React | أسابيع زيادة بدون قيمة للعميل |
| Time | تخزين UTC وعرض `Africa/Cairo` | مصر عندها DST، فمنعتمدش على الوقت المحلي في الداتا | وقت محلي | أخطاء في المهام المجدولة |

---

## 8. Research Sources

| Source | What it confirmed | Confidence |
|---|---|---|
| Django 6.0 release notes (docs.djangoproject.com) | Python 3.12–3.14، Tasks framework بدون worker، CSP مدمج | ✅ رسمي |
| djangoproject.com weblog: Django 6.0 released | 5.2 يستلم أمان لحد أبريل 2028 | ✅ رسمي |
| ecorpit.com: Django 6.2 LTS article | 6.2 LTS في 6 أبريل 2027، 6.1 يستلم أمان لحد ديسمبر 2027، Python لـ 6.1 هو 3.12–3.15 | ⚠️ ثانوي، تأكد من djangoproject.com/download |
| DRF release notes 3.17 | إضافة دعم Django 6.0 وPython 3.14 | ✅ رسمي. ⚠️ دعم 6.1 يتأكد من release notes |
| Celery changelog 5.6 | دعم Python 3.14 | ✅ رسمي |
| nextjs.org/blog | Next.js 16.4 بتاريخ 6 أكتوبر 2026، وSecurity Release بتاريخ 3 نوفمبر 2026 | ✅ رسمي |
| it-server-room.com (Next.js support policy) | Next 16 يحتاج Node 20.9+ | ⚠️ ثانوي |
| postgresql.org/support/versioning + update release بتاريخ 12 نوفمبر 2026 | PG 18 مدعوم لحد 14 نوفمبر 2030، وPG 19 لسه RC2 | ✅ رسمي |
| Tailwind (releases.sh + KB) | v4.3.x وفيها الـ logical utilities | ⚠️ ثانوي |
| developers.paymob.com (Overview، تحديث 3 أغسطس 2026) | طرق الدفع، Hosted Checkout، المفاتيح المطلوبة، الـ webhook، إن بعض الطرق مش مفعّلة تلقائي وتحتاج account manager | ✅ رسمي |
| Bosta Node SDK + Bosta.Net README + تعليقات plugin الـ WooCommerce | API للشحن، وWebhook بسرّ، وCities/Zones/Districts، ومشاكل شائعة في تطابق العناوين العربية | ✅/⚠️ |
| مصادر WhatsApp Cloud API (وثائق ومكتبات مجتمعية) | الـ handshake، التوقيع على raw body، نافذة 24 ساعة، حد 3 أزرار تفاعلية | ⚠️ تأكد من docs ميتا |
| Vendor blogs لتسعير واتساب | Marketing أغلى من Utility في مصر | ⚠️ تأكد من Meta rate card |

---

## 9. Notes for the Developer

1. **الإصدارات:** ثبّت كل حاجة في `uv.lock` و`pnpm-lock.yaml`. Next.js نزلت security release في 3 نوفمبر 2026، فابدأ على آخر patch.
2. **قبل ما تثبت Django 6.1:** افحص إن DRF وdjango-otp وdjango-storages وCelery integration بيدعموه. لو أي واحد معطّل، ابدأ على 5.2 LTS وانقل بعد 6.2.
3. **Paymob:** الـ HMAC بتاع الـ webhook وترتيب الحقول فيه لازم يتأكدوا من الـ docs وقت الكتابة، ومتتنفذش من الذاكرة. وبعض طرق الدفع (Apple Pay وBNPL) بتتفعل من Paymob نفسها.
4. **Bosta:** الـ webhook عندها بسر مش HMAC، فاعتبر الـ payload إشارة وأعد قراءة الحالة من الـ API.
5. **Meta/WhatsApp:** نافذة الـ 24 ساعة معناها إن أي رسالة بادئ بيها المتجر لازم تكون Template معتمد. ابدأ إجراءات الاعتماد بدري.
6. **قرارات متتغيرش بسهولة:** Single-tenant لكل deployment، Integer بالقروش، رقم الموبايل كهوية، الـ state machines، الـ Adapters (تفاصيلها في `blueprint.md` قسم Critical Review).
7. **الأسرار:** كل حاجة في `.env` لكل عميل ومش في Git.
