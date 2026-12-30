# Frontend Architecture — Accessories Platform (Storefront)

**الوثيقة:** 3 من 4 (overview ← backend-database ← **frontend** ← infrastructure)
**مبنية على:** `architecture-overview.md` (العقد) + `backend-database-architecture.md` + `tools.md` + `blueprint.md` + `flows.md` + Discovery Report
**Mode:** Full — **آخر تحديث:** 15 نوفمبر 2026
**مكانها في الريبو:** `docs/deep/frontend-architecture.md`

**علامات الثقة:** ✅ اتحقق منه من مصدر رسمي. ⚠️ مصدر ثانوي أو يتأكد وقت التثبيت. *(افتراض)* قرار أو رقم محتاج موافقتك.


## 1. أهداف الوثيقة (Goals)

الوثيقة دي هي **مخطط تنفيذ الـ storefront** (Next.js): كل ملف هيتكتب في `storefront/`، وإزاي كل صفحة (P-01..P-21) بتتبني، وإزاي المتصفح بيكلم الـ backend من غير ما يلمسه مباشرة. بيقراها أنت وأداة كتابة الكود.

**أولويات التصميم بالترتيب:**
1. **سرعة الموبايل على 4G:** أقل JavaScript ممكن. الصفحات العامة Server Components، وأي حاجة تفاعلية جزيرة (island) صغيرة.
2. **الثقة والـ checkout بأقل احتكاك:** صور بالمقاس الحقيقي، وصفحة واحدة، وأخطاء مفهومة بجانب الحقل.
3. **أمان الحدود:** المتصفح ما بيكلمش Django، والـ BFF هو نقطة التحويل الوحيدة (`LD-06` و`LD-12`).
4. **عربي RTL أولًا** وi18n من أول يوم (`LD-09`)، بخصائص CSS منطقية.
5. **مفيش بيانات شخصية في الصفحات المخزّنة** (`LD-21`).
6. **قابلية إعادة الاستخدام:** الهوية والـ modules من `API-01` وقت التشغيل (`LD-11`)، فنفس الكود بيخدم أي عميل.

**الوثيقة دي بتغطي:** `storefront/` كله، والـ BFF، و`API-54`، و21 صفحة (P-01..P-21). **الـ P-22..P-37** (شاشات الأدمن) في `backend-database-architecture.md`. الـ Docker والـ Caddy في `infrastructure-deployment.md`. العقد في `architecture-overview.md`.

**الإشارات:** `P-nn` الصفحات، `API-nn` الـ endpoints، `LD-nn` القرارات، `OQ-nn`/`BD-nn` الأسئلة والتعديلات. `FW-nn` (walkthroughs الـ frontend) و`FD-nn` (قرارات الـ frontend) بتتعرّف هنا.

---

## 2. الـ Tech stack وليه

الأدوات من `tools.md`. ✅ اتحقق من مصدر رسمي، ⚠️ ثانوي أو يتأكد وقت التثبيت (`pnpm-lock.yaml` بيثبّت الإصدار الفعلي).

| الاهتمام | الاختيار | الإصدار | التحقق | ليه (مربوط بالمشروع) |
|---|---|---|---|---|
| الإطار | Next.js (App Router) | 16.x | ✅ (من `tools.md`، وآخر patch أمني 3 نوفمبر 2026) | SSR/ISR للـ SEO وسرعة الموبايل، و`proxy.ts` للـ locale |
| UI | React | 19.x | ✅ | Server Components تقلل الـ JS |
| اللغة | TypeScript (strict) | ⚠️ | ⚠️ | الـ types بتتولّد من OpenAPI، فأي تغيير في الـ API بيكسر الـ build |
| الـ CSS | Tailwind CSS v4 | 4.3.x | ⚠️ | الـ utilities المنطقية (`ms-`/`ps-`/`start-`) بتخلي RTL طبيعي، والـ tokens بـ `@theme` |
| i18n | `next-intl` | v4 | ⚠️ (مصدر ثانوي: شغال مع Next 16 في `proxy.ts`) | عربي افتراضي وإنجليزي اختياري |
| النماذج | `react-hook-form` + `zod` | ⚠️ | ⚠️ | تحقق فوري بجانب الحقل، ومخطط واحد للنوع والتحقق |
| الـ API client | `openapi-typescript` + `openapi-fetch` | ⚠️ | ⚠️ | types من schema الـ Django (`LD-07`) |
| server-state (المتصفح) | `@tanstack/react-query` | ⚠️ | ⚠️ | السلة والمفضلة والجلسة وpolling الدفع |
| UI primitives | Radix UI | ⚠️ | ⚠️ يتأكد دعم RTL | Accessibility جاهزة |
| Bottom sheet | `vaul` | ⚠️ | اختياري | فلاتر وسلة على الموبايل |
| الأيقونات | `lucide-react` | ⚠️ | اختياري | |
| الاختبار | Vitest + Playwright + axe | ⚠️ | ⚠️ | موبايل + 4G بطيئة + accessibility |
| الجودة | ESLint + Prettier، Lighthouse CI | ⚠️ | ⚠️ | حدود أداء الموبايل في الـ CI |

**اللي اتحقق منه النهارده وبيأثر على التصميم:**
- **`revalidateTag` في Next 16 بياخد وسيط ثاني:** الشكل بوسيط واحد مهجّر. للإبطال الفوري من خدمة خارجية (Django) بنستخدم `revalidateTag(tag, { expire: 0 })` ✅. و`updateTag` مش متاحة من Route Handler. ده بيحدد `API-54`.
- **`NEXT_PUBLIC_*` بتتحط في الـ build:** القيمة بتتثبت وقت `next build`، فأي متغير بيتحتاج وقت التشغيل لازم يتقرا في السيرفر ✅ (يدعم `LD-11`).
- **`proxy.ts` بدل `middleware.ts`** في Next 16 ✅.

**ما اتفكر فيه وانرفض:** مكتبة carousel (الـ gallery بـ CSS scroll-snap)، وRedux/Zustand (مفيش global client state يستاهل)، وGTM في الإطلاق الأول (الأحداث من كودنا، `tools.md`).

---

## 3. تدفق البيانات (High-level data flow)

```mermaid
flowchart LR
  B["المتصفح (React: islands)"] -->|"صفحات HTML/RSC"| NX["Next.js (Server Components)"]
  B -->|"/bff/v1/*: JSON أو multipart (كوكيز HttpOnly)"| BFF["BFF: app/bff/[...path]/route.ts"]
  NX -->|"fetch + tags (من غير كوكيز شخصية)"| DJ["Django /api/v1"]
  BFF -->|"X-Internal-Secret + X-Session-Token + X-Cart-Token + X-Client-IP"| DJ
  DJ -->|"POST /internal/revalidate (API-54)"| REV["app/internal/revalidate/route.ts"]
  REV -->|"revalidateTag / revalidatePath"| NX
```

| القناة | بتنقل إيه | ليه منفصلة |
|---|---|---|
| **Server Components ← Django مباشرة** | الكتالوج والصفحات والإعدادات (بيانات عامة) مخزّنة بـ tags | HTML كامل من أول رد ومفيش JS للبيانات دي. **بدون** `X-Session-Token`/`X-Cart-Token` (`LD-21`) |
| **المتصفح ← `/bff/v1` ← Django** | كل حاجة شخصية أو تفاعلية: السلة، الـ checkout، الحساب، المفضلة، التتبع، الرفع | الكوكيز HttpOnly (مش بتتشاف من JS)، والـ BFF بيحوّلها لـ headers وبيضيف السر الداخلي |
| **Django ← `/internal/revalidate`** | `{tags, paths}` بعد ما الأدمن يعدّل | الصفحات تتجدد من غير ما نستنى انتهاء الـ cache |

**الفخ اللي الفصل ده بيمنعه:** لو صفحة منتج مخزّنة (ISR) استخدمت كوكي السلة، HTML فيه سلة عميلة هيتقدم لعميلة تانية. عشان كده الـ Server Components **ما بتقراش كوكيز أبدًا** (اختبار `cache-safety.spec.ts`)، وأي حاجة شخصية جزيرة بتتحمل من `/bff/v1` بعد الـ hydration.

---

## 4. هيكل المشروع (Project structure)

### 4.1 الشجرة الكاملة

**178 ملف** بيتكتبوا بإيدك: 121 ليهم مواصفة كاملة، و57 مختصرة (ملفات إعداد، وprimitives بسيطة، واختبارات). **ملفات بتتولّد:** `pnpm-lock.yaml`، و`src/lib/api/schema.d.ts` (من `openapi-typescript` في الـ CI، بيتعمل commit ومتفحوص بـ `git diff --exit-code`)، ومجلد `.next/`. الـ Dockerfile والـ Caddyfile في `infrastructure-deployment.md`.

```text
storefront/
├── messages/
│   ├── ar.json   # الترجمة العربية (الافتراضية)
│   └── en.json   # الترجمة الإنجليزية
├── src/
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (account)/
│   │   │   │   ├── account/
│   │   │   │   │   ├── addresses/
│   │   │   │   │   │   └── page.tsx   # P-20 العناوين
│   │   │   │   │   ├── login/
│   │   │   │   │   │   └── page.tsx   # P-17 دخول OTP
│   │   │   │   │   ├── orders/
│   │   │   │   │   │   ├── [number]/
│   │   │   │   │   │   │   └── page.tsx   # P-19 تفاصيل طلب
│   │   │   │   │   │   └── page.tsx   # P-18 طلباتي
│   │   │   │   │   └── profile/
│   │   │   │   │       └── page.tsx   # P-21 الملف والمكافآت
│   │   │   │   ├── layout.tsx   # layout الحساب مع حارس الدخول
│   │   │   │   └── loading.tsx   # skeleton الحساب
│   │   │   ├── (checkout)/
│   │   │   │   ├── checkout/
│   │   │   │   │   └── page.tsx   # P-06 إتمام الطلب
│   │   │   │   ├── orders/
│   │   │   │   │   └── [number]/
│   │   │   │   │       ├── pay/
│   │   │   │   │       │   └── page.tsx   # P-08 دفع InstaPay
│   │   │   │   │       └── thanks/
│   │   │   │   │           └── page.tsx   # P-09 تأكيد الطلب
│   │   │   │   ├── payment/
│   │   │   │   │   └── result/
│   │   │   │   │       └── page.tsx   # P-07 نتيجة الدفع
│   │   │   │   ├── layout.tsx   # layout الـ checkout المبسّط
│   │   │   │   └── loading.tsx   # skeleton الـ checkout
│   │   │   ├── (shop)/
│   │   │   │   ├── c/
│   │   │   │   │   └── [slug]/
│   │   │   │   │       └── page.tsx   # P-02 تصنيف أو تشكيلة
│   │   │   │   ├── cart/
│   │   │   │   │   └── page.tsx   # P-05 السلة
│   │   │   │   ├── gift/
│   │   │   │   │   ├── builder/
│   │   │   │   │   │   └── page.tsx   # P-11 Gift Builder
│   │   │   │   │   └── finder/
│   │   │   │   │       └── page.tsx   # P-12 Gift Finder
│   │   │   │   ├── p/
│   │   │   │   │   └── [slug]/
│   │   │   │   │       └── page.tsx   # P-04 صفحة المنتج
│   │   │   │   ├── pages/
│   │   │   │   │   └── [slug]/
│   │   │   │   │       └── page.tsx   # P-15 صفحة محتوى
│   │   │   │   ├── review/
│   │   │   │   │   └── [token]/
│   │   │   │   │       └── page.tsx   # P-14 التقييم
│   │   │   │   ├── search/
│   │   │   │   │   └── page.tsx   # P-03 البحث
│   │   │   │   ├── track/
│   │   │   │   │   └── page.tsx   # P-10 تتبع الطلب
│   │   │   │   ├── wishlist/
│   │   │   │   │   └── page.tsx   # P-13 المفضلة
│   │   │   │   ├── layout.tsx   # layout المتجر: header وfooter وcart drawer
│   │   │   │   ├── loading.tsx   # skeleton المتجر
│   │   │   │   └── page.tsx   # P-01 الرئيسية
│   │   │   ├── error.tsx   # P-16 صفحة الخطأ
│   │   │   ├── layout.tsx   # الـ layout الجذر: html وdir وخطوط وproviders
│   │   │   └── not-found.tsx   # P-16 صفحة مش موجودة
│   │   ├── bff/
│   │   │   └── [...path]/
│   │   │       └── route.ts   # الـ BFF: وسيط المتصفح لـ Django
│   │   ├── internal/
│   │   │   └── revalidate/
│   │   │       └── route.ts   # API-54: تجديد الكاش
│   │   ├── global-error.tsx   # خطأ الـ layout الجذر
│   │   ├── robots.ts   # robots.txt
│   │   └── sitemap.ts   # sitemap.xml من API-04
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AnnouncementBar.tsx   # شريط الإعلان
│   │   │   ├── Footer.tsx   # الـ footer
│   │   │   ├── Header.tsx   # الـ header الثابت
│   │   │   ├── LocaleSwitcher.tsx   # تبديل اللغة
│   │   │   ├── MobileMenu.tsx   # قائمة الموبايل
│   │   │   ├── Providers.tsx   # TanStack Query وConfig وToast
│   │   │   ├── ThemeStyle.tsx   # حقن theme tokens
│   │   │   ├── TrustStrip.tsx   # شريط الثقة
│   │   │   ├── UtmCapture.tsx   # التقاط الـ UTM
│   │   │   └── WhatsAppFab.tsx   # زر واتساب الثابت
│   │   └── ui/
│   │       ├── accordion.tsx   # Accordion
│   │       ├── button.tsx   # Button وIconButton
│   │       ├── chip.tsx   # Chip وBadge
│   │       ├── field.tsx   # Label وInput وTextarea وSelect وCheckbox وFieldMessage
│   │       ├── price.tsx   # عرض السعر
│   │       ├── product-image.tsx   # صورة المنتج مع الأولوية
│   │       ├── progress.tsx   # شريط التقدم
│   │       ├── rich-text.tsx   # عرض HTML المنظّف
│   │       ├── sheet.tsx   # Sheet وDialog
│   │       ├── skeleton.tsx   # Skeleton
│   │       ├── stars.tsx   # النجوم
│   │       ├── states.tsx   # Spinner وEmptyState وErrorState
│   │       ├── tabs.tsx   # Tabs
│   │       └── toast.tsx   # Toast وToaster
│   ├── features/
│   │   ├── account/
│   │   │   ├── components/
│   │   │   │   ├── AccountGate.tsx   # حماية صفحات الحساب (راحة فقط)
│   │   │   │   ├── AddressForm.tsx   # نموذج العنوان
│   │   │   │   ├── AddressList.tsx   # قائمة العناوين P-20
│   │   │   │   ├── OrderDetailView.tsx   # تفاصيل الطلب P-19
│   │   │   │   ├── OrdersList.tsx   # قائمة الطلبات P-18
│   │   │   │   ├── OtpDialog.tsx   # OTP داخل dialog
│   │   │   │   ├── OtpForm.tsx   # نموذج الـ OTP
│   │   │   │   ├── ProfileForm.tsx   # الاسم والمكافآت P-21
│   │   │   │   ├── ReturnForm.tsx   # نموذج الاسترجاع
│   │   │   │   └── RewardsList.tsx   # أكواد المكافأة
│   │   │   ├── hooks/
│   │   │   │   └── useSession.ts   # حالة الجلسة
│   │   │   └── schemas.ts   # مخططات zod
│   │   ├── cart/
│   │   │   ├── components/
│   │   │   │   ├── AddToCartBar.tsx   # زر الإضافة الثابت في PDP
│   │   │   │   ├── CartDrawer.tsx   # Cart Drawer
│   │   │   │   ├── CartItemRow.tsx   # بند السلة
│   │   │   │   ├── CouponField.tsx   # كود الخصم
│   │   │   │   ├── FreeShippingBar.tsx   # شريط الشحن المجاني
│   │   │   │   └── UpsellCard.tsx   # اقتراح واحد
│   │   │   └── hooks/
│   │   │       ├── useCart.ts   # قراءة السلة
│   │   │       └── useCartMutations.ts   # تعديل السلة
│   │   ├── catalog/
│   │   │   ├── components/
│   │   │   │   ├── FilterSheet.tsx   # الفلاتر (Bottom sheet)
│   │   │   │   ├── Pagination.tsx   # الصفحات
│   │   │   │   ├── ProductCard.tsx   # كارت المنتج
│   │   │   │   ├── ProductGallery.tsx   # معرض الصور (scroll-snap)
│   │   │   │   ├── ProductGrid.tsx   # شبكة المنتجات
│   │   │   │   ├── ProductSummary.tsx   # لوحة الشراء في صفحة المنتج
│   │   │   │   ├── ReviewList.tsx   # التقييمات وتحميل المزيد
│   │   │   │   ├── SizeGuide.tsx   # دليل المقاسات inline
│   │   │   │   ├── SortSelect.tsx   # الترتيب
│   │   │   │   └── VariantPicker.tsx   # اختيار اللون والمقاس
│   │   │   └── hooks/
│   │   │       └── useFilters.ts   # حالة الفلاتر في الـ URL
│   │   ├── checkout/
│   │   │   ├── components/
│   │   │   │   ├── AddressFields.tsx   # حقول العنوان المصري
│   │   │   │   ├── CheckoutForm.tsx   # نموذج الـ checkout
│   │   │   │   ├── OrderSummaryPanel.tsx   # ملخص الطلب القابل للطي
│   │   │   │   ├── PaymentMethodCards.tsx   # كروت طرق الدفع
│   │   │   │   └── PhoneField.tsx   # حقل الموبايل
│   │   │   ├── hooks/
│   │   │   │   └── useCheckout.ts   # منطق الإرسال والـ idempotency
│   │   │   └── schemas.ts   # مخططات zod
│   │   ├── gift/
│   │   │   ├── components/
│   │   │   │   ├── GiftBuilder.tsx   # Gift Builder بـ 3 خطوات
│   │   │   │   ├── GiftFinderQuiz.tsx   # Quiz الهدية
│   │   │   │   └── GiftToggle.tsx   # خيار الهدية Lite
│   │   │   └── hooks/
│   │   │       └── useGiftSelection.ts   # اختيار الهدية على السلة
│   │   ├── home/
│   │   │   └── components/
│   │   │       ├── CategoryTiles.tsx   # أقسام الرئيسية
│   │   │       ├── HeroBanner.tsx   # البانر
│   │   │       └── HomeSections.tsx   # الهدايا والأكثر مبيعًا والآراء
│   │   ├── orders/
│   │   │   ├── components/
│   │   │   │   ├── InstapayInstructions.tsx   # تعليمات التحويل
│   │   │   │   ├── OrderTimeline.tsx   # الـ Timeline
│   │   │   │   ├── PaymentResultView.tsx   # نتيجة الدفع
│   │   │   │   ├── ProofUploader.tsx   # رفع الإيصال
│   │   │   │   ├── ThanksPanel.tsx   # شاشة الشكر وحفظ البيانات
│   │   │   │   └── TrackForm.tsx   # نموذج التتبع
│   │   │   └── hooks/
│   │   │       └── useOrder.ts   # قراءة الطلب والـ polling
│   │   ├── reviews/
│   │   │   └── components/
│   │   │       ├── PhotoPicker.tsx   # اختيار الصور
│   │   │       ├── ReviewForm.tsx   # نموذج التقييم
│   │   │       └── StarInput.tsx   # اختيار النجوم
│   │   └── wishlist/
│   │       ├── components/
│   │       │   ├── HeartButton.tsx   # زر القلب
│   │       │   ├── StockAlertForm.tsx   # أبلغني لما يرجع
│   │       │   └── WishlistGrid.tsx   # شبكة المفضلة P-13
│   │       └── hooks/
│   │           └── useWishlist.ts   # المفضلة
│   ├── i18n/
│   │   ├── navigation.ts   # Link وuseRouter مع اللغة
│   │   ├── request.ts   # تحميل الرسايل لكل request
│   │   └── routing.ts   # اللغات والـ prefix
│   ├── lib/
│   │   ├── api/
│   │   │   ├── browser/
│   │   │   │   ├── account.ts   # API-31 لـ 39
│   │   │   │   ├── auth.ts   # API-27 لـ 30
│   │   │   │   ├── cart.ts   # API-13 لـ 21
│   │   │   │   ├── catalog.ts   # API-07 (عدّاد الفلاتر)
│   │   │   │   ├── checkout.ts   # API-22 لـ 26
│   │   │   │   ├── client.ts   # عميل المتصفح عبر /bff/v1
│   │   │   │   ├── geo.ts   # API-11 و12
│   │   │   │   ├── gift.ts   # API-46 لـ 48
│   │   │   │   ├── reviews.ts   # API-10 و44 و45
│   │   │   │   └── wishlist.ts   # API-40 لـ 43
│   │   │   ├── server/
│   │   │   │   ├── catalog.ts   # API-05 لـ 10
│   │   │   │   ├── fetcher.ts   # fetch للسيرفر مع tags
│   │   │   │   └── store.ts   # API-01 و02 و03 و04
│   │   │   ├── errors.ts   # ApiError وربط code بمفتاح ترجمة
│   │   │   ├── http.ts   # أنواع مشتركة وتطبيع الأخطاء
│   │   │   └── keys.ts   # مفاتيح TanStack Query
│   │   ├── bff/
│   │   │   ├── allowlist.ts   # قائمة الـ endpoints المسموحة للمتصفح
│   │   │   ├── cookies.ts   # أسماء وخيارات الكوكيز
│   │   │   ├── forward.ts   # تحويل الطلب لـ Django وتحويل الكوكيز
│   │   │   └── origin.ts   # فحص Origin للطلبات غير GET
│   │   ├── config/
│   │   │   └── env.ts   # قراءة متغيرات البيئة وقت التشغيل
│   │   ├── analytics.ts   # إرسال أحداث الـ Pixels
│   │   ├── cn.ts   # دمج classNames
│   │   ├── format.ts   # تنسيق الأسعار والتواريخ والأرقام
│   │   ├── idempotency.ts   # توليد Idempotency-Key
│   │   ├── seo.ts   # metadata وJSON-LD
│   │   ├── theme.ts   # تنظيف theme tokens
│   │   └── utm.ts   # التقاط مصدر الزيارة
│   ├── styles/
│   │   ├── globals.css   # Tailwind v4 والقواعد العامة
│   │   └── tokens.css   # الـ design tokens
│   ├── instrumentation.ts   # تفعيل Sentry (اختياري)
│   └── proxy.ts   # اللغة وheaders الأمان وRequest ID
├── tests/
│   ├── e2e/
│   │   ├── bff-security.spec.ts   # أمان الـ BFF
│   │   ├── cache-safety.spec.ts   # LD-21
│   │   ├── catalog-pdp.spec.ts   # تصفح ومنتج
│   │   ├── checkout-cod.spec.ts   # COD كامل
│   │   ├── fixtures.ts   # fixtures الـ E2E (Fake adapters)
│   │   ├── payment-return.spec.ts   # العودة من الدفع
│   │   └── rtl-a11y.spec.ts   # RTL وaxe
│   └── unit/
│       ├── bff-allowlist.test.ts   # الـ allowlist يطابق الـ API IDs
│       ├── errors.test.ts   # ربط الأكواد بمفاتيح الترجمة
│       ├── format.test.ts   # الأسعار والتواريخ والأرقام
│       ├── logical-properties.test.ts   # منع خصائص يمين/شمال الفيزيائية
│       ├── origin.test.ts   # فحص Origin
│       ├── schemas.test.ts   # مخططات النماذج
│       └── theme.test.ts   # تنظيف theme tokens
├── .env.example   # قالب متغيرات البيئة
├── .prettierrc   # إعدادات التنسيق
├── eslint.config.mjs   # قواعد ESLint
├── lighthouserc.json   # حدود الأداء في الـ CI
├── next.config.ts   # إعدادات Next: standalone، images، headers
├── package.json   # الاعتماديات والـ scripts
├── playwright.config.ts   # إعدادات E2E (موبايل + 4G بطيئة)
├── postcss.config.mjs   # plugin Tailwind v4
├── tsconfig.json   # إعدادات TypeScript (strict)
└── vitest.config.ts   # إعدادات اختبارات الوحدات
```

### 4.2 النمط المختار وليه

**Feature folders فوق `app/` رقيقة.** صفحات `app/` بتجمّع بس (تجيب البيانات وتركّب مكونات)، والمنطق والمكونات في `features/<feature>/`، والـ primitives المشتركة في `components/ui/`. البديل اللي اتفكر فيه: كل المكونات في `components/` مسطّحة. اترفض لأن 60+ مكون في مجلد واحد بيصعّب معرفة مين بيستخدم مين.

### 4.3 قواعد الاستيراد (إيه يستورد إيه)

| من ↓ يستورد ← | `app/` | `features/*` | `components/layout` | `components/ui` | `lib/*` |
|---|---|---|---|---|---|
| `app/` | — | ✅ | ✅ | ✅ | ✅ |
| `features/<a>` | ❌ | ✅ نفسه فقط (والاستثناءات المعلنة تحت) | ❌ | ✅ | ✅ |
| `components/layout` | ❌ | ✅ (`cart` و`wishlist` و`account` للعدّادات) | — | ✅ | ✅ |
| `components/ui` | ❌ | ❌ | ❌ | ✅ | `cn` و`format` فقط |
| `lib/api/server` | ❌ | ❌ | ❌ | ❌ | `lib/config` و`lib/api/http` |
| `lib/api/browser` | ❌ | ❌ | ❌ | ❌ | `lib/api/*` |

**القواعد:** (1) `lib/api/server/*` و`lib/bff/*` و`lib/config/env.ts` فيهم `import "server-only"`، فاستيرادهم من مكوّن client بيكسر الـ build. (2) `lib/api/browser/*` ما بيستوردوش حاجة من `server`. (3) `features/<a>` ما بتستوردش `features/<b>` إلا لمكوّنات محددة معلنة: `HeartButton` و`GiftToggle` و`AddToCartBar` (في كروت المنتج وصفحته)، و`AddressFields` و`PhoneField` (من `checkout` لـ `account`)، و`ProductCard` (من `catalog` للمفضلة والهدايا والرئيسية). (4) أي مكوّن client بيتعلّم `"use client"` في أول سطر، وبيتحط أدنى ما يمكن في الشجرة.

### 4.4 المجلدات واحد واحد

- **`src/app/`:** مسارات Next. `[locale]` للغة، ومجموعات `(shop)` و`(checkout)` و`(account)` بتحدد الـ layout بدون ما تظهر في الـ URL. `bff/` و`internal/` خارج `[locale]` (مفيش لغة في مسار الـ API).
- **`src/i18n/` و`messages/`:** إعداد `next-intl` وملفات الترجمة (مفتاح لكل نص، بما فيها `errors.<CODE>` و`errors.field.<CODE>`).
- **`src/lib/api/`:** طبقة الـ API: `server/` (للـ Server Components، بـ tags) و`browser/` (للـ islands، عن طريق `/bff/v1`)، و`http.ts` و`errors.ts` مشتركين.
- **`src/lib/bff/`:** أدوات الـ BFF (الـ allowlist والتحويل والكوكيز وفحص الـ Origin). كلها server-only.
- **`src/features/`:** 9 features: `catalog`، `cart`، `checkout`، `orders`، `account`، `wishlist`، `gift`، `reviews`، `home`.
- **`src/components/ui/`:** primitives بدون معرفة بالدومين. **`components/layout/`:** الـ header والـ footer والـ providers.
- **`src/styles/`:** `globals.css` (Tailwind) و`tokens.css`. **`tests/`:** `unit/` (Vitest) و`e2e/` (Playwright).

**أين يروح الكود؟** بيعرض بيانات عامة ومخزّنة؟ ← `app/` + `lib/api/server`. تفاعلي أو شخصي؟ ← مكوّن client في `features/<x>/components` + hook + دالة في `lib/api/browser`. شكل عام من غير دومين؟ ← `components/ui`.


---

## 5. مواصفات الملفات (File-by-file)

**القراءة:** كل ملف في الشجرة (قسم 4.1) له مواصفة بنفس المسار (نسبةً لـ `storefront/`). الملفات **الكاملة** عناوين `####`، والمختصرة نقاط تحت المجموعة. صفحات `page.tsx` مواصفتها هنا مختصرة (المسار والبيانات والـ cache)، وبناءها خطوة بخطوة في **فصل 9**. الـ endpoints بـ `API-nn` ومواصفاتها في `backend-database-architecture.md`.

### 5.1 الجذر والإعدادات

#### `package.json`
**In plain words:** الاعتماديات والأوامر.
**Responsibility:** تعريف الـ packages والـ scripts و`engines`. **Must not:** أي سر.
**Contains:** `engines.node >= 20.9` ✅. **scripts:** `dev`، `build`، `start`، `lint`، `typecheck` (`tsc --noEmit`)، `test` (`vitest run`)، `test:e2e`، `gen:api` (`openapi-typescript ../backend/openapi.json -o src/lib/api/schema.d.ts`)، `check:api` (`gen:api` ثم `git diff --exit-code`). **dependencies:** `next`، `react`، `react-dom`، `next-intl`، `tailwindcss` و`@tailwindcss/postcss`، `react-hook-form` و`@hookform/resolvers`، `zod`، `openapi-fetch`، `@tanstack/react-query`، `radix-ui`، `vaul`، `lucide-react`، `clsx`، `tailwind-merge`، `server-only`. **devDependencies:** `typescript`، `openapi-typescript`، `vitest`، `@playwright/test`، `@axe-core/playwright`، `eslint` وconfig Next، `prettier`، `@lhci/cli`.
**How it works:** `pnpm install --frozen-lockfile` في الـ CI. **Edge cases:** `next-intl` ما يتحدّثش لإصدار رئيسي من غير اختبار الـ routing. **Related / Tested by:** CI.

#### `next.config.ts`
**In plain words:** إعدادات Next.
**Responsibility:** `output: "standalone"`، الصور، الـ headers، plugin `next-intl`. **Must not:** قراءة أسرار.
**Contains:** `withNextIntl("./src/i18n/request.ts")(config)`. `poweredByHeader: false`. `images`: `formats: ["image/webp"]`، `deviceSizes: [360, 480, 640, 768, 1080, 1440]`، `imageSizes: [64, 128, 256]`، `minimumCacheTTL: 2592000`، `remotePatterns: [{ protocol: "https", hostname: process.env.MEDIA_HOSTNAME }]`. `headers()`: `/bff/:path*` ← `Cache-Control: no-store`.
**How it works:** **قرار `FD-03` (يحسم `OQ-03`):** `images.remotePatterns` بتتحمّل **وقت الـ build** ⚠️ يتأكد وقت التثبيت، فـ`MEDIA_HOSTNAME` بيتمرّر كـ **build arg** وتتبني image للـ storefront لكل عميل من نفس الـ commit (الـ backend image مشتركة). لو التجربة أثبتت إن الـ config بتتقرا وقت التشغيل، الـ build arg بيتشال. `MEDIA_HOSTNAME` فاضي ← الـ build بيفشل (مش بيسيب `remotePatterns` مفتوح). **ما بنستخدمش `hostname: "**"`** (بيحوّل السيرفر لـ image proxy لأي موقع). **Edge cases:** الـ optimizer محتاج `sharp` وذاكرة، فـ`.next/cache/images` بيتركّب كـ volume (infra doc). **Related / Tested by:** `catalog-pdp.spec.ts`.

#### `playwright.config.ts`
**Responsibility:** إعدادات الـ E2E على موبايل وشبكة بطيئة. **Contains:** مشروع `mobile` (viewport `390×844`، `locale: "ar-EG"`، `timezoneId: "Africa/Cairo"`)، ومحاكاة 4G بطيئة عن طريق CDP (حوالي 1.6Mbps، latency 150ms)، و`webServer` بيشغّل Django (settings `test` وFake adapters) والـ storefront، و`baseURL`. **How it works:** `fixtures.ts` بيعمل seed قبل الاختبارات. **Related / Tested by:** كل `tests/e2e/*`.

#### `.env.example`
**Responsibility:** قالب متغيرات الـ storefront (المتغيرات 3 و4 و42 و43 من قسم 9 في الـ overview). **Contains:** `API_INTERNAL_URL`، `INTERNAL_API_SECRET`، `REVALIDATE_SECRET`، `PUBLIC_SITE_URL`، `MEDIA_PUBLIC_BASE_URL`، `STOREFRONT_SENTRY_DSN` (اختياري)، و**build arg** `MEDIA_HOSTNAME`. **Must not:** أي `NEXT_PUBLIC_*` (`LD-11`). **How it works:** `lib/config/env.ts` بيتحقق منهم عند الإقلاع.

#### `src/proxy.ts`
**In plain words:** أول حاجة بتتنفذ على كل طلب صفحة (Next 16: `proxy.ts` بدل `middleware.ts` ✅).
**Responsibility:** تحديد اللغة، وheaders الأمان، وRequest ID. **Must not:** نداء الـ API أو قراءة الـ session.
**Contains:** `export default function proxy(request)` و`export const config = { matcher }` (بيستثني `/_next`، `/bff`، `/internal`، الملفات الثابتة).
**How it works:** (1) `createMiddleware(routing)` من `next-intl` (العربي من غير prefix، `/en/...` للإنجليزي ⚠️). (2) على الرد: `X-Request-Id` (لو مش موجود)، `Referrer-Policy: same-origin` (عشان الـ signed token في الـ URL ما يتسرّبش)، `X-Content-Type-Options: nosniff`، `X-Frame-Options: DENY`، `Permissions-Policy: camera=(), microphone=(), geolocation=()`، و`Content-Security-Policy-Report-Only` (يتشدد بعد اختبار الـ Pixels، `OQ-17`). **Edge cases:** `/en` لما `modules.english` مقفول ← الـ layout بيعمل `notFound` (الـ proxy ما بيقراش الـ config). **Related / Tested by:** `bff-security.spec.ts`، `rtl-a11y.spec.ts`.

**ملفات إعداد مختصرة:**
- `src/instrumentation.ts` — `register()` بتحمّل Sentry لو `STOREFRONT_SENTRY_DSN` موجود، بدون `sendDefaultPii`.
- `tsconfig.json` — `strict`، `noUncheckedIndexedAccess`، `moduleResolution: "bundler"`، alias `@/*` ← `src/*`.
- `postcss.config.mjs` — plugin `@tailwindcss/postcss` فقط.
- `eslint.config.mjs` — `next/core-web-vitals` + `next/typescript`، وقاعدة تمنع استيراد `lib/api/server` أو `lib/bff` من ملف فيه `"use client"`، وتمنع `localStorage`/`sessionStorage` لأي حاجة غير الـ idempotency، وتمنع `dangerouslySetInnerHTML` خارج `rich-text.tsx` و`ThemeStyle.tsx` و`lib/seo.ts`.
- `.prettierrc` — `printWidth: 100`، `trailingComma: "all"`، plugin ترتيب classes لـ Tailwind.
- `vitest.config.ts` — `jsdom` للمكونات و`node` لـ `lib/bff`، alias `@`.
- `lighthouserc.json` — حدود الـ CI على PDP وListing والـ checkout بـ preset الموبايل: LCP ≤ 2.5 ثانية، TBT ≤ 200ms، CLS ≤ 0.1، وJS الأولي (gzip) ≤ 170KB للـ PDP *(افتراضات، تتظبط بعد أول قياس حقيقي)*.

### 5.2 `src/i18n/` والترجمة

#### `src/i18n/routing.ts`
**Responsibility:** `routing = defineRouting({ locales: ["ar", "en"], defaultLocale: "ar", localePrefix: "as-needed" })` ⚠️ (اسم الخيار يتأكد من docs `next-intl`). **How it works:** العربي من غير prefix، والإنجليزي `/en/...` (`FD-04`). **Edge cases:** عميل من غير إنجليزي ← `layout` بيعمل `notFound()` لـ `en` لو `modules.english=false`.

#### `src/i18n/request.ts`
**Responsibility:** `getRequestConfig` بتحمّل `messages/{locale}.json` لكل طلب، و`timeZone: "Africa/Cairo"`، و`formats` (أرقام غربية: `ar-EG-u-nu-latn`، `LD-19`). **How it works:** locale غير مدعوم ← `notFound()`. الرسايل بتتبعت للـ client بـ namespaces مختارة بس (في `Providers`/الصفحات).

- `src/i18n/navigation.ts` — `createNavigation(routing)` ← `Link`، `redirect`، `usePathname`، `useRouter`. **كل التنقل في المشروع بيستخدمهم** (مش `next/link` مباشرة)، عشان الـ prefix يتحط صح.

#### `messages/ar.json`
**Responsibility:** مفتاح لكل نص. **Must not:** نص بيتبني بـ concatenation. **Contains:** namespaces: `common`، `nav`، `home`، `catalog`، `product`، `cart`، `checkout`، `orders`، `track`، `account`، `wishlist`، `gift`، `reviews`، `errors` (`errors.<CODE>` للأكواد الـ 26 + `NETWORK_ERROR`، و`errors.field.<CODE>`)، `a11y`. التعدد والتصريف عن طريق ICU (`{count, plural, ...}`). الـ microcopy من الـ Discovery قسم 7.5 (مثل "فاضلك {amount} وشحنك مجاني"، "رقم الموبايل لازم يبدأ بـ 01 ويكون 11 رقم"). **Edge cases:** مفتاح ناقص في `en.json` ← fallback للعربي. **Related / Tested by:** `tests/unit/errors.test.ts`.

- `messages/en.json` — نفس مفاتيح `ar.json` بالإنجليزي (مكتمل قبل تفعيل `modules.english`).

### 5.3 `src/lib/` — الإعدادات وطبقة الـ API

#### `src/lib/config/env.ts`
**Responsibility:** `serverEnv()` بترجّع كائن متحقق منه. **Must not:** تتحمّل من مكوّن client (`import "server-only"`). **How it works:** `zod` لـ `API_INTERNAL_URL` (URL)، `INTERNAL_API_SECRET` (≥ 32)، `REVALIDATE_SECRET` (≥ 32)، `PUBLIC_SITE_URL`، `MEDIA_PUBLIC_BASE_URL`، `STOREFRONT_SENTRY_DSN?`. بتتخزن في module-level. فشل ← خطأ واضح بأسماء المتغيرات الناقصة وقت الإقلاع.

#### `src/lib/api/http.ts`
**Responsibility:** `ApiErrorBody` (شكل الخطأ في قسم 7 من الـ overview)، `parseErrorBody(res)`، `Paginated<T>`. **Must not:** `fetch`. **How it works:** `parseErrorBody` بتقرا JSON؛ لو الشكل مش `{error:{code,...}}` (مثلًا 502 من proxy) ← بتبني `{code: status >= 500 ? "UPSTREAM_UNAVAILABLE" : "INTERNAL_ERROR"}`. **Related / Tested by:** `errors.test.ts`.

#### `src/lib/api/errors.ts`
**Responsibility:** `ApiError` و`errorMessageKey` و`fieldMessageKey` و`isApiCode`. **Must not:** نص مباشر (`LD-13`). **Contains:** `class ApiError extends Error { status; code; details: {field, code}[]; requestId; retryAfter? }`. `errorMessageKey(code) = "errors." + code`، `fieldMessageKey(code) = "errors.field." + code`. كود `NETWORK_ERROR` (status 0) بيتولّد في الـ client لما الشبكة تقطع (مش من الـ 26). **Related / Tested by:** `errors.test.ts`.

- `src/lib/api/keys.ts` — مفاتيح TanStack Query: `qk.cart(governorateId?, paymentMethod?)`، `qk.me`، `qk.wishlist`، `qk.order(number)`، `qk.track(number)`، `qk.addresses`، `qk.orders(page)`، `qk.rewards`، `qk.reviews(slug, page)`، `qk.areas(governorateId)`، `qk.governorates`، `qk.giftOptions`. دوال بتطلّع مصفوفات ثابتة.

#### `src/lib/api/server/fetcher.ts`
**Responsibility:** `serverGet<T>(path, { query, tags, revalidate, lang })`: الـ fetch الوحيد للـ Server Components. **Must not:** `cookies()` أو `headers()` (بتخلي الصفحة dynamic وتكسر الـ ISR، `LD-21`).
**How it works:** `import "server-only"`. بيبني `API_INTERNAL_URL + "/api/v1" + path + query` (الـ query مرتبة أبجديًا عشان نفس الطلب = نفس مفتاح الكاش)، headers: `X-Internal-Secret`، `X-Request-Id: crypto.randomUUID()`. `fetch(url, { next: { revalidate, tags }, signal: AbortSignal.timeout(10_000) })` ✅. فشل شبكة ← إعادة محاولة واحدة ثم `ApiError`. `404` ← `ApiError(NOT_FOUND)` والمستدعي بيحوّله لـ `notFound()`. **Edge cases:** `revalidate` الافتراضي 300 كشبكة أمان لو `API-54` فشل. **Related / Tested by:** `cache-safety.spec.ts`.

#### `src/lib/api/server/store.ts`
**Responsibility:** `getStoreConfig(lang)` (`API-01`، tags `["config"]`، 300)، `getHome(lang)` (`API-02`، `["home"]`، 300)، `getPage(slug, lang)` (`API-03`، `["page:"+slug]`، 3600)، `getSitemapData()` (`API-04`، `["catalog"]`، 3600). كلهم مغلّفين بـ `React.cache` (الـ layout والصفحة بيطلبوا نفس الشيء في نفس الـ render).

#### `src/lib/api/server/catalog.ts`
**Responsibility:** `getCategories` (`API-05`)، `getCollections` (`API-06`)، `getProducts(params, lang)` (`API-07`، tags: `catalog` + `category:{slug}`/`collection:{slug}`، revalidate 120)، `getProduct(slug, lang)` (`API-08`، `["product:"+slug]`، 600)، `getRelated` (`API-09`)، `getReviewsFirstPage` (`API-10`). **How it works:** `getProducts` بتتحقق من `params` بـ zod (نفس قيم `API-07`) قبل النداء.

#### `src/lib/api/browser/client.ts`
**Responsibility:** `api` (openapi-fetch typed) بيكلم `/bff/v1`. **Must not:** استيراد من `server`.
**How it works:** `createClient<paths>({ baseUrl: "", fetch: bffFetch })`. `bffFetch(req)` بيعيد كتابة `/api/v1/...` ← `/bff/v1/...` و`credentials: "same-origin"`. Middleware `onResponse`: غير `2xx` ← `ApiError`. فشل الشبكة ← `ApiError(NETWORK_ERROR)`. `unwrap(promise)` بيرجّع `data` أو يرمي. `withSignedToken(token)` بيضيف `X-Signed-Token`. `429` ← `ApiError(RATE_LIMITED)` مع `retryAfter`.

#### `src/lib/api/browser/cart.ts`
**Responsibility:** `getCart({governorateId, paymentMethod})` (`API-14`)؛ `addItem(variantId, qty)` (`API-15`)؛ `setQuantity(itemId, qty)` (`API-16`)؛ `removeItem(itemId)` (`API-17`)؛ `applyCoupon(code)` (`API-18`)؛ `removeCoupon()` (`API-19`)؛ `getShippingEstimate(governorateId)` (`API-20`)؛ `setGift(selection)` (`API-21`). (`API-13` بينادي عليها الـ BFF تلقائيًا.) كلها بترجّع `CartView` ما عدا الـ estimate. الأخطاء `ApiError` (`OUT_OF_STOCK`، `COUPON_INVALID`، `GIFT_UNAVAILABLE`، `MODULE_DISABLED`).

#### `src/lib/api/browser/checkout.ts`
**Responsibility:** `placeOrder(body, idempotencyKey)` (`API-22`، header `Idempotency-Key`)؛ `getOrder(number, token)` (`API-23`)؛ `startPayment(number, token, method)` (`API-24`)؛ `uploadProof(number, token, {file, reference})` (`API-25`، multipart)؛ `trackOrder({number, phone?, token?})` (`API-26`). **How it works:** `uploadProof` بيبني `FormData` من غير `Content-Type`. `placeOrder` بيضيف `utm` من `readUtm()`.

#### `src/lib/api/browser/auth.ts`
**Responsibility:** `requestOtp(phone)` (`API-27`)؛ `verifyOtp(challengeId, code)` (`API-28`، الـ BFF بيشيل `session_token`)؛ `logout()` (`API-29`)؛ `getMe()` (`API-30`).

#### `src/lib/api/browser/account.ts`
**Responsibility:** `updateName` (`API-31`)؛ `listOrders(page)` (`API-32`)؛ `getMyOrder(number)` (`API-33`)؛ `listAddresses` (`API-34`)؛ `createAddress` (`API-35`)؛ `updateAddress` (`API-36`)؛ `deleteAddress` (`API-37`)؛ `requestReturn(number, body)` (`API-38`)؛ `getRewards` (`API-39`).

#### `src/lib/api/browser/wishlist.ts`
**Responsibility:** `getWishlist` (`API-40`)؛ `addToWishlist(productId, variantId?)` (`API-41`)؛ `removeFromWishlist(productId)` (`API-42`)؛ `subscribeStockAlert({variantId, phone?, consent})` (`API-43`).

#### `src/lib/api/browser/reviews.ts`
**Responsibility:** `getReviews(slug, {page, hasPhotos})` (`API-10`، لتحميل المزيد)؛ `prepareReview(token)` (`API-44`)؛ `submitReview(token, {orderItemId, rating, text, photos})` (`API-45`، multipart).

#### `src/lib/api/browser/gift.ts`
**Responsibility:** `getGiftOptions(lang)` (`API-46`)؛ `quoteGift({items, boxId, cardId})` (`API-47`)؛ `findGift({recipient, budgetMaxPiasters, occasion})` (`API-48`).

- `src/lib/api/browser/catalog.ts` — `countProducts(params)` ← `GET /products?page_size=1` (`API-07`) بيرجّع `total` بس لعدّاد الفلاتر الحي في `FilterSheet`.
- `src/lib/api/browser/geo.ts` — `getGovernorates(lang)` (`API-11`) و`getAreas(governorateId, lang)` (`API-12`). نتايج ثابتة تقريبًا (cache طويل).

### 5.4 `src/lib/bff/` (الـ BFF)

#### `src/lib/bff/allowlist.ts`
**In plain words:** القائمة الوحيدة للـ endpoints اللي المتصفح يقدر يوصلها (deny by default).
**Responsibility:** `ROUTES: BffRoute[]` و`matchRoute(method, segments)`.
**Contains:** 40 مدخل: `API-07` (عدّاد الفلاتر)، `API-10..API-12`، `API-13..API-48`. كل مدخل: `id`، `method`، `pattern` (مثل `cart/items/:id`)، `auth` (`public`/`cart`/`session`/`signed`)، `needsCart` (لـ `API-15` و`API-21` و`API-41`)، `multipart` (لـ `API-25` و`API-45`)، `timeoutMs` (20 ثانية، و60 للـ multipart). **غير مسموح:** `API-01..06` و`API-08` و`API-09` (server-only)، `API-49..53` (webhooks وhealth)، و`API-54` (على Next نفسه).
**How it works:** `matchRoute` بيقارن الـ method وعدد الأجزاء والأجزاء الثابتة/المتغيرة (`:id` رقم، `:number` نص). غير متطابق ← `null` ← `404`. **Related / Tested by:** `tests/unit/bff-allowlist.test.ts`.

#### `src/lib/bff/forward.ts`
**In plain words:** تحويل الطلب لـ Django وتحويل الكوكيز لـ headers (والعكس).
**Responsibility:** `forward(request, route, params)`. **Must not:** يمرّر headers المتصفح كلها (allowlist فقط).
**How it works (بالترتيب):** (1) **الـ headers الصادرة:** `Content-Type`، `Idempotency-Key`، `X-Signed-Token` (من المتصفح) + المولّدة: `X-Internal-Secret` من `serverEnv()`، `X-Request-Id` (الوارد لو UUID أو جديد)، `X-Client-IP` من `CF-Connecting-IP` ثم أول عنصر في `X-Forwarded-For`، `X-Session-Token` من كوكي `sf_session`، `X-Cart-Token` من كوكي `sf_cart`. (2) **ensureCart:** لو `route.needsCart` ومفيش `sf_cart` ولا `sf_session` ← `POST /cart` (`API-13`) أولًا واستخدام `cart_token`. (3) **الجسم:** JSON (حد 1MB)؛ multipart بيتمرّر stream (`duplex: "half"`) بحد `Content-Length` ≤ 12MB وإلا `413`. (4) `fetch` بـ `cache: "no-store"` و`redirect: "manual"` و`AbortSignal.timeout(route.timeoutMs)`. (5) **معالجة الرد:** `API-13` ← نشيل `cart_token` من الـ JSON ونحطه كوكي؛ `API-28` ← نشيل `session_token` ونحطه كوكي `sf_session`؛ `API-29` ناجح ← نمسح `sf_session`؛ أي رد فيه `X-Cart-Token` ← نحدّث كوكي `sf_cart` منه (ونشيله من الـ headers)؛ بنمرّر بس `Content-Type` و`Retry-After` و`Idempotent-Replayed`. (6) فشل الشبكة/timeout ← `502` بالشكل الموحد (`UPSTREAM_UNAVAILABLE`). كل رد `Cache-Control: no-store`. **Edge cases:** `session_token` و`cart_token` ما بيوصلوش للمتصفح أبدًا. **Related / Tested by:** `bff-security.spec.ts`.

#### `src/lib/bff/cookies.ts`
**Responsibility:** `COOKIE_NAMES = { session: "sf_session", cart: "sf_cart", utm: "sf_utm" }` و`cookieOptions(kind)` و`setSession` و`setCart` و`clear`. **How it works:** `sf_session` و`sf_cart`: `httpOnly`، `secure` في production، `sameSite: "lax"`، `path: "/"`، `maxAge: 30 يوم` (قسم 4.9 في الـ overview). `sf_utm` بيتحط من الـ client (`utm.ts`).

#### `src/lib/bff/origin.ts`
**In plain words:** حماية الـ CSRF للـ BFF (`LD-12`).
**Responsibility:** `assertSameOrigin(request)`. **How it works:** لكل method غير `GET`/`HEAD`: (1) `Origin` موجود ← لازم يساوي `new URL(PUBLIC_SITE_URL).origin`. (2) غايب ← `Sec-Fetch-Site` لازم `same-origin`. (3) غير كده `403 FORBIDDEN`. وللـ routes اللي JSON: `Content-Type` لازم `application/json` (بيمنع form-post عابر). **Related / Tested by:** `origin.test.ts`، `bff-security.spec.ts`.

### 5.5 `src/lib/` — أدوات مساعدة

#### `src/lib/format.ts`
**Responsibility:** `formatPrice(piasters, locale)` و`formatNumber` و`formatDate(iso, locale, style)` و`formatPhone(e164)` و`formatRemaining(ms)`. **How it works:** `Intl.NumberFormat("ar-EG-u-nu-latn")` (أرقام غربية، `LD-19`)؛ السعر = `piasters / 100` بكسور فقط لو لازم، متبوع بـ "ج.م" (أو "EGP" في `en`)، **والقسمة للعرض بس** (مفيش حساب عشري). التواريخ بـ `timeZone: "Africa/Cairo"` وتقويم ميلادي. `formatPhone("+201012345678")` ← "010 1234 5678". **Edge cases:** `piasters` سالب (`payment_adjustment`) بيتعرض كخصم. **Related / Tested by:** `format.test.ts`.

#### `src/lib/utm.ts`
**Responsibility:** `captureUtm()` و`readUtm()`. **How it works:** `captureUtm` (client): لو الـ URL فيه `utm_source/medium/campaign` ومفيش كوكي `sf_utm` (first-touch) ← بتكتبه JSON (كل قيمة ≤100 حرف، منظّفة) بكوكي `SameSite=Lax; Max-Age=30d` (مش HttpOnly لأن الـ JS بيقراه). `readUtm()` بترجّع `{source, medium, campaign}` أو `undefined` وبتتحط في `API-22`.

#### `src/lib/idempotency.ts`
**Responsibility:** `getCheckoutKey()` و`clearCheckoutKey()`. **How it works:** UUID v4 بـ `crypto.randomUUID()` بيتخزن في `sessionStorage["checkout_idem"]` (يفضل بعد الـ refresh داخل نفس التبويب)، وبيتمسح بعد نجاح `API-22` (`FD-06`). `sessionStorage` غير متاح ← مفتاح في الذاكرة. **ده الاستخدام الوحيد المسموح للـ storage** (قاعدة ESLint).

#### `src/lib/theme.ts`
**In plain words:** تنظيف قيم الـ theme قبل ما تتحقن في الـ CSS.
**Responsibility:** `sanitizeTokens(raw)` و`tokensToCss(tokens)`. **Must not:** يسمح بـ `url()` أو `;` أو `}` أو `expression` أو تعليقات.
**How it works:** `StoreConfig.theme_tokens` جاية من الأدمن، فهي **مدخل غير موثوق**. أسماء مسموحة فقط (`--color-brand-{50..900}`، `--color-surface*`، `--color-ink*`، `--color-border`، `--color-success/warning/danger`، `--radius-{sm,md,lg}`، `--font-sans` من قائمة بدائل محددة). القيم بـ regex: ألوان (`#hex`، `rgb()`، `hsl()`، `oklch()` بأرقام فقط)، أطوال (`px`/`rem` بحد أقصى 64). أي حاجة تانية تتسقط ويتسجّل تحذير. **Related / Tested by:** `theme.test.ts` (حالات حقن CSS).

#### `src/lib/seo.ts`
**Responsibility:** `buildMetadata(...)` و`productJsonLd(product, config)` و`breadcrumbJsonLd(items)` و`organizationJsonLd(config)` و`jsonLdScript(obj)`. **How it works:** `buildMetadata` بيطلّع `title`/`description`/`alternates.canonical` (من `PUBLIC_SITE_URL`)، و`hreflang` بس لو `modules.english`، وOpenGraph بصورة المنتج. `productJsonLd`: schema.org `Product` بـ `offers` (السعر بالجنيه من القروش، `availability` من `in_stock`، `priceCurrency: "EGP"`) و`aggregateRating` لو فيه تقييمات. `jsonLdScript` بيعمل escape لـ `<` (`\u003c`). **Related / Tested by:** `catalog-pdp.spec.ts`.

#### `src/lib/analytics.ts`
**Responsibility:** `track(name, payload)` (client). **How it works:** بتبعت لـ Meta Pixel وTikTok وGA4 **اللي IDs بتوعهم في `StoreConfig.analytics`** وتحمّلوا. الأحداث: `ViewContent`، `AddToCart`، `InitiateCheckout`، `Purchase` (بـ `event_id = "purchase:{number}"` **نفس** الـ `event_id` اللي الـ backend بيبعته لـ CAPI عشان المنصة تشيل التكرار)، `Search`. أي فشل بصمت. **Edge cases:** مفيش موافقة cookies/تتبع في الإطلاق الأول ⚠️ `OQ-17`.

- `src/lib/cn.ts` — `cn(...inputs)` = `twMerge(clsx(inputs))`.

### 5.6 `src/styles/`

#### `src/styles/globals.css`
**Responsibility:** `@import "tailwindcss"` و`@import "./tokens.css"`، وقواعد القاعدة. **Contains:** `:focus-visible` بحلقة من `--color-focus`؛ `@media (prefers-reduced-motion: reduce)` بتعطّل الـ transitions؛ utility للـ scroll-snap؛ padding الـ safe-area للـ sticky bar (`pb-[env(safe-area-inset-bottom)]`)؛ `[hidden] { display: none !important }`. **Must not:** ألوان مباشرة (كلها من tokens).

#### `src/styles/tokens.css`
**Responsibility:** `@theme { ... }` بكل slots الـ tokens (قسم 12). **Contains:** ألوان (`--color-brand-50..900`، `--color-surface`، `--color-surface-muted`، `--color-ink`، `--color-ink-muted`، `--color-border`، `--color-success`، `--color-warning`، `--color-danger`، `--color-focus`)، `--font-sans`، `--text-xs..3xl`، `--radius-sm/md/lg/full`، `--shadow-sm/md`، `--breakpoint-sm: 480px`، `--breakpoint-md: 768px`، `--breakpoint-lg: 1024px`. **القيم نائبة ومعلّمة "pending design"** (الهوية البصرية مش متحددة، فمفيش ألوان أو خطوط بتتخترع هنا). كل عميل بيغيّر القيم من `theme_tokens`. **Related / Tested by:** `theme.test.ts`.


### 5.7 `src/app/` — الـ layouts والـ routes

#### `src/app/[locale]/layout.tsx`
**In plain words:** الـ layout الجذر: `<html>` واللغة والاتجاه والـ providers.
**Responsibility:** `lang`/`dir`، الخط، الـ providers، الـ theme، التقاط الـ UTM. **Must not:** `cookies()`/`headers()` (`LD-21`).
**How it works:** (1) `locale` بيتحقق منه (`hasLocale`) وإلا `notFound()`، و`setRequestLocale(locale)` عشان الصفحات تفضل static. (2) `getStoreConfig(locale)` (cached، tag `config`). لو `locale === "en"` و`modules.english === false` ← `notFound()`. (3) `<html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>`. (4) الخط عن طريق `next/font` بـ subset عربي ولاتيني و`display: "swap"` (الخط الفعلي **pending design**، المرشحين Cairo/Tajawal/IBM Plex Sans Arabic حسب الـ Discovery). (5) `<ThemeStyle tokens={config.theme_tokens} />` في `<head>`. (6) `<NextIntlClientProvider>` بـ namespaces مختارة (`common`، `errors`، `a11y`، وكل feature بتحمّل رسايلها في صفحتها). (7) `<Providers config={publicConfig}>` ثم `<UtmCapture />` ثم `{children}`. (8) رابط "تخطي للمحتوى" كأول عنصر. `generateStaticParams` ← اللغات. **`publicConfig`** = حقول `StoreConfig` اللازمة للـ client بس (`name`، `modules`، `whatsapp_number`، `payment_methods`، `free_shipping_threshold_piasters`، `return_window_days`، `analytics`، `locales`، و`cod_max_order_piasters` `BD-20`)، مفيش بيانات البائع. **Related / Tested by:** `rtl-a11y.spec.ts`.

#### `src/app/[locale]/(shop)/layout.tsx`
**In plain words:** layout المتجر: header وfooter وcart drawer.
**Responsibility:** تركيب الـ chrome حوالين صفحات المتجر. **Must not:** بيانات شخصية.
**How it works:** `Promise.all([getHome(lang), getCategories(lang)])` (cached). الترتيب: `AnnouncementBar` (من `home.announcement`) ← `Header` (categories للقائمة) ← `<main id="main">{children}</main>` ← `Footer` (`policy_pages` والبائع) ← `WhatsAppFab` ← `CartDrawer` (client، مغلق افتراضيًا). **ليه الـ drawer هنا:** بيتفتح من أي صفحة متجر بعد "أضف للسلة". **Related / Tested by:** `catalog-pdp.spec.ts`.

- `src/app/[locale]/(shop)/loading.tsx` — skeleton (شبكة منتجات رمادية بنفس أبعاد الكروت عشان ما يحصلش CLS).

#### `src/app/[locale]/(shop)/page.tsx` — P-01
**Route:** `/` **Rendering:** ISR (tags `home`، `config`، revalidate 300). **Data:** `getHome(lang)`. **Metadata:** عنوان واسم المتجر، وJSON-LD `Organization`. **Components:** `HeroBanner`، `CategoryTiles`، `HomeSections`، `TrustStrip`. تفاصيل في P-01 (قسم 9).

#### `src/app/[locale]/(shop)/c/[slug]/page.tsx` — P-02
**Route:** `/c/[slug]?...` **Rendering:** dynamic (بسبب `searchParams`)، والبيانات cached بالـ tags `catalog` و`category:{slug}`. **Data:** `getCategories` و`getCollections` (cached) لتحديد إن الـ slug تصنيف أو تشكيلة (غير موجود ← `notFound()`)، و`getProducts(params)`. **Metadata:** عنوان التصنيف؛ `noindex` لو فيه فلاتر أو `page > 1` والـ canonical للصفحة الأساسية. **Components:** `FilterSheet`، `SortSelect`، `ProductGrid`، `Pagination`. تفاصيل في P-02.

#### `src/app/[locale]/(shop)/search/page.tsx` — P-03
**Route:** `/search?q=...` **Rendering:** dynamic، `noindex`. **Data:** `getProducts({q, ...})` لو `q` ≥ 2 حرف وغير كده رسالة "اكتب كلمة للبحث". `track("Search")` client. تفاصيل في P-03.

#### `src/app/[locale]/(shop)/p/[slug]/page.tsx` — P-04
**Route:** `/p/[slug]` **Rendering:** ISR: `generateStaticParams = []` و`dynamicParams = true` و`revalidate = 600`، tag `product:{slug}`. **Data (بالتوازي):** `getProduct`، `getRelated`، `getReviewsFirstPage`، وصفحة دليل المقاسات (`getPage(size_guide_page_slug)`) لو موجودة. **Metadata:** `buildMetadata` بصورة المنتج + JSON-LD `Product` و`BreadcrumbList`. **كل حاجة شخصية جزيرة client** (`AddToCartBar`، `HeartButton`، `StockAlertForm`، `GiftToggle`). تفاصيل في P-04.

#### `src/app/[locale]/(shop)/cart/page.tsx` — P-05
**Route:** `/cart` **Rendering:** shell static، `noindex`. بيعرض `<CartContent variant="page" />` (نفس مكوّن الـ drawer، بيتصدّر من `CartDrawer.tsx`). تفاصيل في P-05.

#### `src/app/[locale]/(shop)/track/page.tsx` — P-10
**Route:** `/track?number=&t=` **Rendering:** shell static، `noindex`، و`Referrer-Policy: same-origin` من الـ proxy. بيعرض `TrackForm` (بيقرا `number` و`t` من الـ URL client-side وبيعمل `API-26`). تفاصيل في P-10.

- `src/app/[locale]/(shop)/gift/builder/page.tsx` — **P-11** `/gift/builder`. shell static، `getProducts({sort: "best_selling"})` كقائمة قطع الاختيار (لو `modules.gift_builder` مقفول ← `notFound()`)، و`GiftBuilder` client.
- `src/app/[locale]/(shop)/gift/finder/page.tsx` — **P-12** `/gift/finder`. shell static + `getHome` (للميزانيات `ready_gift_budgets_piasters`)، `GiftFinderQuiz` client (لو `modules.gift_finder` مقفول ← `notFound()`).
- `src/app/[locale]/(shop)/wishlist/page.tsx` — **P-13** `/wishlist`. shell static، `noindex`، `WishlistGrid` client (لو `modules.wishlist` مقفول ← `notFound()`).
- `src/app/[locale]/(shop)/review/[token]/page.tsx` — **P-14** `/review/[token]`. shell static، `noindex`، `ReviewForm` بيستخدم الـ token من الـ path كـ `X-Signed-Token` (والـ `Referrer-Policy` بتحمي الـ token). لو `modules.reviews` مقفول ← `notFound()`.
- `src/app/[locale]/(shop)/pages/[slug]/page.tsx` — **P-15** `/pages/[slug]`. ISR (tag `page:{slug}`، revalidate 3600)، `getPage(slug, lang)` (غير موجود ← `notFound()`)، `<RichText html={body_html} />`، metadata من `seo`.

#### `src/app/[locale]/(checkout)/layout.tsx`
**Responsibility:** تقليل التشتت: شريط علوي فيه اللوجو و"رجوع للسلة" وأيقونة واتساب، وشريط الثقة، من غير قائمة ولا footer تفصيلي. **Must not:** `CartDrawer`. **How it works:** الـ `<main>` بعرض أضيق (max 560px) على الديسكتوب. **Related / Tested by:** `checkout-cod.spec.ts`.

- `src/app/[locale]/(checkout)/loading.tsx` — skeleton للنموذج (4 كتل بنفس الأبعاد).

#### `src/app/[locale]/(checkout)/checkout/page.tsx` — P-06
**Route:** `/checkout` **Rendering:** shell static، `noindex`. بيعرض `<CheckoutForm />` و`<OrderSummaryPanel />` (client). المحافظات والمناطق بتتحمّل client-side (`API-11`/`API-12`، staleTime طويل). تفاصيل في P-06.

- `src/app/[locale]/(checkout)/payment/result/page.tsx` — **P-07** `/payment/result?number=&t=`. shell static، `noindex`. `PaymentResultView` بيقرا `number` و`t` ويعمل polling على `API-23`، **وبيتجاهل أي parameter تاني** (Paymob بيضيف `success` و`id`... ومش بنصدّقهم).
- `src/app/[locale]/(checkout)/orders/[number]/pay/page.tsx` — **P-08** `/orders/[number]/pay?t=`. shell static، `noindex`. `InstapayInstructions` + `ProofUploader`.
- `src/app/[locale]/(checkout)/orders/[number]/thanks/page.tsx` — **P-09** `/orders/[number]/thanks?t=`. shell static، `noindex`. `ThanksPanel` (ملخص من `API-23`، زر واتساب، رابط تتبع، "احفظ بياناتك" بـ `OtpDialog`)، و`track("Purchase")`.

#### `src/app/[locale]/(account)/layout.tsx`
**Responsibility:** تركيب `Header` و`AccountGate` حوالين صفحات الحساب. **Must not:** اعتباره حماية أمنية (الأمان في الـ API: `401`). **How it works:** `AccountGate` (client): تحميل ← skeleton؛ مفيش عميل ← `redirect("/account/login?next=<المسار>")` (إلا صفحة الدخول)؛ فيه عميل ← الأطفال. تبويبات الحساب (طلباتي، عناويني، ملفي) أعلى الصفحات. **Edge cases:** `next` بيتفحص إنه داخلي (يبدأ بـ `/` وغير `//`) عشان ما يبقاش open redirect.

- `src/app/[locale]/(account)/loading.tsx` — skeleton.
- `src/app/[locale]/(account)/account/login/page.tsx` — **P-17** `/account/login?next=`. shell static، `noindex`. `OtpForm`. بعد النجاح ← `router.replace(next ?? "/account/orders")`.
- `src/app/[locale]/(account)/account/orders/page.tsx` — **P-18** `/account/orders`. shell + `OrdersList` (`API-32`).
- `src/app/[locale]/(account)/account/orders/[number]/page.tsx` — **P-19** `/account/orders/[number]`. shell + `OrderDetailView` (`API-33`، و`ReturnForm` لـ `API-38`).
- `src/app/[locale]/(account)/account/addresses/page.tsx` — **P-20** `/account/addresses`. shell + `AddressList` و`AddressForm`.
- `src/app/[locale]/(account)/account/profile/page.tsx` — **P-21** `/account/profile`. shell + `ProfileForm` و`RewardsList` (`API-31` و`API-39`) وزر الخروج (`API-29`).

#### `src/app/[locale]/not-found.tsx` — P-16
**How it works:** رسالة بسيطة + بحث + روابط لأهم الأقسام (من `getCategories`) + زر واتساب. `noindex`، status `404`. تفاصيل في P-16.

#### `src/app/[locale]/error.tsx` — P-16
**How it works:** client error boundary: رسالة "حصلت مشكلة" + زر "حاول تاني" (`reset()`) + رجوع للرئيسية + واتساب. بتبعت الخطأ لـ Sentry (لو مفعّل) بـ `digest` فقط. **Edge cases:** `ApiError` بيتعرض برسالة `errors.<CODE>`.

- `src/app/global-error.tsx` — بيلتقط أخطاء الـ layout الجذر: صفحة HTML بسيطة (من غير providers) برسالة عامة وزر إعادة تحميل.

#### `src/app/sitemap.ts`
**Responsibility:** `sitemap()` بتولّد `sitemap.xml` من `getSitemapData()` (`API-04`): الرئيسية، التصنيفات (`/c/{slug}`)، التشكيلات، المنتجات (`/p/{slug}`)، الصفحات (`/pages/{slug}`) بـ `lastModified`، و`alternates.languages` لو `modules.english`. **Edge cases:** فشل الـ API ← sitemap بالرئيسية فقط (مش بيكسر الـ build). revalidate 3600.

- `src/app/robots.ts` — `robots()`: `allow: "/"`، `disallow: ["/bff/", "/internal/", "/cart", "/checkout", "/account/", "/track", "/payment/", "/orders/", "/review/", "/wishlist"]`، `sitemap: PUBLIC_SITE_URL + "/sitemap.xml"`.

#### `src/app/bff/[...path]/route.ts`
**In plain words:** الـ BFF: الوسيط الوحيد بين المتصفح وDjango.
**Responsibility:** `GET/POST/PUT/PATCH/DELETE` handlers بتتنادي على `forward`. **Must not:** منطق دومين.
**How it works:** كل handler: (1) `segments` لازم تبدأ بـ `v1` ثم باقي المسار. (2) `matchRoute(method, rest)` وإلا `404` بالشكل الموحد. (3) `assertSameOrigin(request)` للـ methods غير `GET`. (4) `return forward(request, route, params)`. `export const dynamic = "force-dynamic"` و`runtime = "nodejs"`. **الأمان:** مفيش مسار خارج الـ allowlist، ومفيش header متروك من المتصفح غير الـ allowlist، والكوكيز ما بتتسرّبش. **Edge cases:** `OPTIONS` ← `405` (مفيش CORS، نفس-الـ origin فقط). **Related / Tested by:** `bff-security.spec.ts`.

#### `src/app/internal/revalidate/route.ts`
**In plain words:** `API-54`: تجديد الكاش لما الأدمن يعدّل.
**Responsibility:** `POST` بتجدّد tags وpaths. **Must not:** تتفتح من الإنترنت (Caddy بيحجب `/internal/*`).
**Request:** header `X-Revalidate-Secret`، body `{ tags: string[], paths: string[] }` (كل واحد ≤ 50 عنصر، كل عنصر ≤ 200 حرف، regex `^[a-z0-9:_/.-]+$`).
**Processing steps:** (1) السر بـ `timingSafeEqual` مع `REVALIDATE_SECRET` وإلا `403`. (2) `zod` للـ body وإلا `400`. (3) لكل tag: `revalidateTag(tag, { expire: 0 })` ✅ (الإبطال الفوري من خدمة خارجية؛ `updateTag` مش متاحة في Route Handlers، ووسيط واحد مهجّر). (4) لكل path: `revalidatePath(path)` و`revalidatePath("/en" + path)` (لو الإنجليزي مفعّل). (5) الرد `{ revalidated: true }`.
**Response:** `200`. **Errors:** `403` (سر غلط)، `400` (جسم غلط). **Called by:** `core.tasks.revalidate_storefront` في Django. **Edge cases:** Django بيجمّع الـ tags خلال ثانيتين (debounce). **Related / Tested by:** `catalog-pdp.spec.ts`.

### 5.8 `src/components/ui/` (الـ primitives)

**قواعد عامة لكل primitive:** (1) من غير معرفة بالدومين. (2) كل لون وحجم من الـ tokens. (3) أهداف اللمس ≥ 44px. (4) `focus-visible` واضح. (5) خصائص منطقية فقط (`ms-`/`ps-`/`start-`) واختبار `logical-properties.test.ts` بيفرض ده. (6) كل نص من الـ props (مفاتيح الترجمة من المستدعي).

#### `src/components/ui/button.tsx`
**Responsibility:** `Button` و`IconButton`. **Contains:** variants (`primary`، `secondary`، `ghost`، `danger`)، sizes (`md` ارتفاع 44px، `lg` 48px)، props: `loading`، `fullWidth`، `asChild`. **How it works:** `loading` ← `aria-busy="true"`، بيعطّل الضغط، بيعرض `Spinner` بنفس العرض. `IconButton` بيفرض `aria-label`. `type="button"` افتراضيًا. **Related / Tested by:** `rtl-a11y.spec.ts`.

#### `src/components/ui/field.tsx`
**Responsibility:** `Label` و`Input` و`Textarea` و`Select` و`Checkbox` و`FieldMessage`. **How it works:** كل حقل بياخد `invalid` و`describedBy` (`aria-describedby` و`aria-invalid`). `Select` عنصر `<select>` أصلي (أكثر ثباتًا على موبايل). `Input` بيقبل `inputMode` و`autoComplete` و`dir` (الموبايل `dir="ltr"` حتى في RTL). `FieldMessage` بـ `role="alert"` عند الخطأ. **Edge cases:** `text-start` مش `text-left`.

- `src/components/ui/chip.tsx` — `Chip` (`role="radio"` داخل `radiogroup` أو `aria-pressed`؛ حالة `unavailable` بخط مشطوب و`aria-disabled`) و`Badge` (variants: `new`، `sale`، `last_piece`، `sold_out`).
- `src/components/ui/accordion.tsx` — غلاف على Radix Accordion (`type="single" collapsible`) بأسهم بتنعكس في RTL (`rtl:-scale-x-100`).
- `src/components/ui/tabs.tsx` — غلاف على Radix Tabs، تنقّل بالأسهم يتعكس في RTL.
- `src/components/ui/skeleton.tsx` — كتلة بـ `animate-pulse` (بتتعطّل مع `prefers-reduced-motion`)، بتاخد `className` للأبعاد.
- `src/components/ui/stars.tsx` — عرض النجوم: `value` (0..5، نصف نجمة) و`count`، و`aria-label` نصي.
- `src/components/ui/progress.tsx` — شريط تقدم (`role="progressbar"`، `aria-valuenow`)، بيتملى من `start`.

#### `src/components/ui/sheet.tsx`
**Responsibility:** `Sheet` (bottom/start/end) و`Dialog`. **How it works:** فوق Radix Dialog (و`vaul` للـ bottom sheet). `side="bottom"` بسحب للأسفل للإغلاق، و`side="end"` للـ cart drawer (بيطلع من الجهة اللي بتنتهي: شمال في RTL). focus trap، Escape، قفل الـ scroll، رجوع للعنصر اللي فتحه، و`aria-labelledby` إلزامي. **Edge cases:** `padding-bottom: env(safe-area-inset-bottom)`. **Related / Tested by:** `rtl-a11y.spec.ts`.

#### `src/components/ui/toast.tsx`
**Responsibility:** `ToastProvider` و`useToast()` و`Toaster`. **How it works:** `show({ type, messageKey, values })` بيعرض أقصى 3 رسايل، كل واحدة 4 ثواني (الخطأ 6)، في منطقة `aria-live="polite"` (والخطأ `assertive`)، فوق الـ sticky bar. مش بديل رسالة الخطأ بجانب الحقل.

#### `src/components/ui/price.tsx`
**Responsibility:** `Price({ piasters, compareAtPiasters?, size })`. **How it works:** `formatPrice`. السعر المشطوب بيتعرض **بس لو أكبر من السعر الحالي** (مفيش خصم مزيف) مع نص `sr-only` "السعر قبل الخصم". `piasters` سالب بيتعرض كخصم. **Related / Tested by:** `format.test.ts`.

#### `src/components/ui/states.tsx`
**Responsibility:** `Spinner` و`EmptyState` و`ErrorState`. **How it works:** `EmptyState({ titleKey, bodyKey?, action? })`. `ErrorState({ error, onRetry })`: `ApiError` ← `errors.<code>`، غير كده رسالة عامة، وزر "حاول تاني". `Spinner` بـ `role="status"`.

#### `src/components/ui/product-image.tsx`
**In plain words:** كل صور المنتجات والبانرات بتعدّي من هنا.
**Responsibility:** `ProductImage({ image, sizes, priority?, className })`. **Must not:** صورة من غير `alt`.
**How it works:** بيغلّف `next/image` (`FD-03`). `image` من نوع `Media` أو `ImageRef`. الـ aspect ratio من `width/height` لو معروفين وغير كده `1/1` (مفيش CLS). `alt` من الـ API. `priority` (preload + `fetchPriority="high"`) **بس** لأول صورة PDP وصورة الـ hero وأول صفين في الـ listing. `sizes` من المستدعي. الفيديو: `<video muted playsInline preload="metadata" poster>` من غير autoplay. **Edge cases:** فشل التحميل ← خلفية `--color-surface-muted`. **Related / Tested by:** `catalog-pdp.spec.ts`.

#### `src/components/ui/rich-text.tsx`
**Responsibility:** `RichText({ html })`. **How it works:** الـ HTML جاي **منظّف من الـ backend** (`nh3`، T-05)، فبنعرضه بـ `dangerouslySetInnerHTML` داخل `<div class="prose-ar">`. ده **المكان الوحيد** للمحتوى (ماعدا `ThemeStyle` وJSON-LD)، وقاعدة ESLint بتمنعه في أي ملف تاني. الروابط الخارجية `rel="noopener noreferrer"`، والجداول في `overflow-x-auto`.

### 5.9 `src/components/layout/`

#### `src/components/layout/Header.tsx`
**Responsibility:** اللوجو، القائمة، البحث، المفضلة، الحساب، السلة. **Must not:** `fetch` بيانات (الـ categories props من الـ layout).
**How it works:** client (فيه حالة بحث وقائمة وعدّاد). `sticky top-0` بـ `padding-top: env(safe-area-inset-top)`. البداية: زر القائمة (`MobileMenu`) ثم اللوجو؛ النهاية: بحث (أيقونة بتتحول لحقل `GET /search?q=`)، قلب المفضلة (لو `modules.wishlist`)، الحساب (`/account/orders` لو مسجّلة وإلا `/account/login`، من `useSession`)، وزر السلة بعدّاد (`useCart().itemCount`) بيفتح الـ drawer. **العدّاد بيظهر بعد الـ hydration** (مفيش قيمة من السيرفر، `LD-21`). **Related / Tested by:** `cache-safety.spec.ts`، `rtl-a11y.spec.ts`.

- `src/components/layout/Footer.tsx` — server: روابط `policy_pages` والأقسام، وبيانات البائع (`seller`: الاسم والعنوان والسجل والضريبة، متطلب قانوني)، رقم واتساب، وطرق الدفع. من غير JS.
- `src/components/layout/AnnouncementBar.tsx` — server: `home.announcement.text` لو موجود (من `API-02`)، ورابط اختياري. بيتخفي لو مفيش إعلان نشط.

#### `src/components/layout/MobileMenu.tsx`
**Responsibility:** قائمة الموبايل (Sheet من البداية). **How it works:** الأقسام (`categories` props)، "هدايا جاهزة" (لو `modules.gift_finder`)، صفحات السياسات، `LocaleSwitcher`، ورابط الحساب وواتساب. بتتقفل عند الضغط على رابط. **Edge cases:** عمق التصنيفات مستوى واحد في القائمة.

- `src/components/layout/LocaleSwitcher.tsx` — بيظهر بس لو `config.locales.length > 1`. `Link` بـ `locale` الهدف على نفس المسار، و`hreflang`، و`aria-label`.
- `src/components/layout/WhatsAppFab.tsx` — زر دائري ثابت في نهاية الشاشة فوق الـ sticky bar (`--sticky-offset`)، رابط `https://wa.me/{whatsapp_number بدون +}` مع نص مبدئي مترجم، `rel="noopener noreferrer"`.
- `src/components/layout/UtmCapture.tsx` — client بدون UI: `useEffect(() => captureUtm(), [])`.
- `src/components/layout/TrustStrip.tsx` — server: 3 نقاط ("استبدال سهل" بمدة `return_window_days` **لو متحددة**، "دفع عند الاستلام" لو `cod` مفعّل، "شحن بتتبع"). المدة ما بتتكتبش لو `return_window_days = 0` (الـ Discovery: ما نكتبش مدة قبل المراجعة القانونية).

#### `src/components/layout/Providers.tsx`
**In plain words:** كل الـ context providers بترتيب ثابت.
**Responsibility:** `QueryClientProvider` ثم `ConfigProvider` ثم `ToastProvider` ثم `CartDrawerProvider` + سكريبتات التحليلات. **Must not:** بيانات شخصية من السيرفر.
**How it works:** (1) `QueryClient` واحد لكل مستخدم (`useState`) بـ defaults: `staleTime: 30_000`، `gcTime: 5 * 60_000`، `refetchOnWindowFocus: false`، `retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2`. (2) `ConfigProvider` بيحط `publicConfig` (`useConfig()`). (3) `ToastProvider` + `Toaster`. (4) `CartDrawerProvider`: `{ open, setOpen, governorateId, setGovernorateId }` (المحافظة في الذاكرة بس، بتتشارك بين الـ drawer والـ checkout). (5) `AnalyticsScripts` (جوه الملف): `next/script` بـ `strategy="afterInteractive"` لـ Meta/TikTok/GA4/Clarity لكل ID في `config.analytics` (مش بتأخر LCP، والـ CSP report-only بتسجل). **Related / Tested by:** `checkout-cod.spec.ts`.

#### `src/components/layout/ThemeStyle.tsx`
**Responsibility:** server component بيحقن `<style id="theme-tokens">`. **How it works:** `sanitizeTokens(config.theme_tokens)` ثم `tokensToCss` ← `:root{--color-brand-500:#...;}`. **مصدر غير موثوق** (الأدمن)، فكل قيمة بتتفحص بـ regex، والقيم الغلط بتتسقط ويتسجل تحذير. **Related / Tested by:** `theme.test.ts`.


### 5.10 `src/features/catalog/`

#### `src/features/catalog/components/ProductCard.tsx`
**In plain words:** كارت المنتج في القوائم. **Props:** `product: ProductCard`، `priority?`، `sizes`. **Must not:** state أو hooks (server component).
**How it works:** `Link` لـ `/p/{slug}`. `ProductImage` للـ `primary_media`، و`hover_media` بتظهر بـ CSS على الأجهزة اللي فيها hover (`@media (hover: hover)`) ومفيش hover على الموبايل. تحتها `Badge`s (من `badges` كما هي، الـ API بيضمن إنها حقيقية)، العنوان (سطرين)، `Price` (من `price_from_piasters`، مع "ابتداءً من" لو `has_variants`)، `Stars` لو `rating_count > 0`. في نهاية الصورة: `HeartButton` (client island). `sold_out` ← الكارت بـ opacity من غير زر إضافة. **Edge cases:** مفيش صورة ← placeholder من الـ tokens. **Related / Tested by:** `catalog-pdp.spec.ts`.

- `src/features/catalog/components/ProductGrid.tsx` — server: شبكة `grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4`، أول 4 كروت `priority`. فاضي ← `EmptyState` "مفيش نتايج" + رابط "مسح الفلاتر".

#### `src/features/catalog/components/FilterSheet.tsx`
**In plain words:** الفلاتر كـ Bottom Sheet. **Props:** `facets`، `initial: FilterState`. **Must not:** `fetch` للقائمة (بيغيّر الـ URL والصفحة بتتجدد من السيرفر).
**How it works:** client. زر "تصفية" (بعدد الفلاتر النشطة) بيفتح `Sheet side="bottom"`: سعر (حقلين بالجنيه بيتحوّلوا لقروش)، لون (Chips بعيّنات)، خامة، مقاس، "متوفر فقط". حالة محلية `draft` لحد "عرض النتائج". **العدّاد الحي:** `useQuery(["filter-count", draft], () => countProducts(draft), { enabled: open, staleTime: 15_000 })` (`API-07` بـ `page_size=1`)، والزر بيقول "عرض {total} منتج". "مسح الكل" بيرجّع `draft` فاضي. التطبيق ← `useFilters().apply(draft)`. **States:** العدّاد skeleton صغير أثناء التحميل، وعند الخطأ الزر "عرض النتائج" من غير رقم. **Accessibility:** focus trap، العنوان `aria-labelledby`، والعدّاد `aria-live="polite"`. **Related / Tested by:** `catalog-pdp.spec.ts`.

- `src/features/catalog/components/SortSelect.tsx` — `<select>` أصلي بقيم `newest/price_asc/price_desc/best_selling` بيغيّر `sort` في الـ URL عن طريق `useFilters`.
- `src/features/catalog/components/Pagination.tsx` — روابط `?page=n` (مش أزرار JS) مع `rel="prev"`/`"next"` و`aria-current="page"`، وبتحافظ على باقي الـ query. على الموبايل: السابق/التالي + "صفحة X من Y".

#### `src/features/catalog/components/ProductGallery.tsx`
**In plain words:** معرض صور المنتج (أساس الثقة: الحجم الحقيقي). **Props:** `media: Media[]`، `title`. **Must not:** مكتبة carousel.
**How it works:** client. حاوية `overflow-x-auto` بـ `scroll-snap-type: x mandatory`، كل صورة `snap-start` بعرض 100%. أول صورة `priority` (LCP). نقاط المؤشر بتتحدّث بـ `IntersectionObserver`. كل صورة عليها شارة بنوعها (`scale` ← "بجانب عملة"، `on_hand` ← "على اليد"). الفيديو (`kind=video`) بـ `<video muted playsInline preload="metadata" poster>` من غير autoplay. الضغط على صورة بيفتح `Dialog` ملء الشاشة بنفس الصور. التنقّل بالأسهم على الكيبورد (`tabIndex=0`). **RTL:** `scroll-snap` بيتعامل مع الاتجاه تلقائيًا والنقاط بتتعكس. صورة وحيدة ← من غير نقاط. **Related / Tested by:** `catalog-pdp.spec.ts`، `rtl-a11y.spec.ts`.

#### `src/features/catalog/components/VariantPicker.tsx`
**Props:** `variants`، `options: {colors, sizes}`، `value`، `onChange(selection, variant | null)`. **Must not:** نداء API.
**How it works:** مجموعتين `Chip` radiogroup (لون بعيّنة `hex`، ومقاس بنص). الخيار `unavailable` لو **مفيش Variant متاح** بالخيار ده مع الاختيار التاني الحالي. الاختيار الوحيد بيتختار تلقائيًا. لما الاتنين متحددين ← `variant` المطابق، غير كده `null`. الخيار المشطوب قابل للضغط ويفتح `StockAlertForm` للـ Variant ده. منتج بدون variants ← مش بيتعرض. **Accessibility:** `role="radiogroup"` و`aria-label` لكل مجموعة، والأسهم للتنقّل. **Related / Tested by:** `catalog-pdp.spec.ts`.

#### `src/features/catalog/components/ProductSummary.tsx`
**In plain words:** كل لوحة الشراء في صفحة المنتج (حالتها مشتركة). **Props:** `product: ProductDetail`، `sizeGuideHtml?`، `reviewsSummary`. **Must not:** بيانات شخصية من السيرفر.
**How it works:** client، مالك حالة `selection`. الترتيب (قسم 11 في الـ blueprint): العنوان ← `Stars` (رابط لقسم التقييمات) ← `Price` (سعر الـ Variant المختار، أو `price_from`) ← `VariantPicker` ← `SizeGuide` ← `GiftToggle` (لو `gift_eligible` و`modules.gift_lite`) ← `TrustStrip` ← `AddToCartBar` (sticky) ← أكورديون الخامة والعناية. `track("ViewContent")` مرة عند الـ mount. **Edge cases:** منتج `sold_out` كله ← "خلصت! أبلغني". **Related / Tested by:** `catalog-pdp.spec.ts`، `cache-safety.spec.ts`.

- `src/features/catalog/components/SizeGuide.tsx` — بيعرض `html` المنظّف داخل `Accordion` "دليل المقاسات" **inline في نفس الصفحة** بـ `RichText`؛ فاضي ← مش بيتعرض.

#### `src/features/catalog/components/ReviewList.tsx`
**Props:** `slug`، `initial: ReviewsResponse`. **How it works:** client. `modules.reviews` مقفول أو `count = 0` ← "لسه مفيش تقييمات". فوق: المتوسط والنجوم و`distribution` كأشرطة، وشريط أفقي لـ `photo_gallery` (بتفتح في Dialog). القائمة: الاسم الأول والنجوم والنص والصور والتاريخ. التحميل: `useInfiniteQuery` على `getReviews(slug, {page, hasPhotos})` (`API-10`) بزر "عرض المزيد" (مش infinite scroll تلقائي)، وزر "بصور فقط". **States:** تحميل المزيد ← `Spinner` في الزر؛ خطأ ← `ErrorState` صغير بـ retry. **Related / Tested by:** `catalog-pdp.spec.ts`.

#### `src/features/catalog/hooks/useFilters.ts`
**Returns:** `{ state, apply(next), clear(), activeCount }`. **How it works:** يقرا `useSearchParams()` ويحوّلها لـ `FilterState` (`q`، `min_price`، `max_price`، `color[]`، `material[]`، `size[]`، `in_stock`، `sort`، `page`). `apply(next)` بيبني query جديدة (يشيل الفاضي ويرتّب المفاتيح عشان نفس الفلاتر = نفس الـ URL) ويرجّع `page` لـ 1 و`router.push(url, { scroll: false })`. **الـ URL هو مصدر الحقيقة الوحيد** (بيتشارك وزر الرجوع بيشتغل). قيم غلط في الـ URL بتتجاهل.

### 5.11 `src/features/cart/`

#### `src/features/cart/components/CartDrawer.tsx`
**In plain words:** الـ Cart Drawer، ومحتواه نفسه بيتعرض في صفحة السلة. **Exports:** `CartDrawer` (Sheet) و`CartContent({ variant: "drawer" | "page" })`. **Must not:** حساب أسعار (كله من `CartView`).
**How it works:** client. `useCart({ governorateId })`. الترتيب: تحذيرات (`PRICE_CHANGED`، `QUANTITY_REDUCED`، `OUT_OF_STOCK`، `COUPON_REMOVED`) ← `CartItemRow`s ← `FreeShippingBar` ← `UpsellCard` ← `CouponField` (مطوي) ← تقدير الشحن (اختيار المحافظة ← `getShippingEstimate`) ← الإجماليات ← زر "إتمام الطلب" (رابط `/checkout`، ثابت أسفل الـ drawer). **States:** تحميل ← skeleton بنفس الأبعاد؛ فاضية ← `EmptyState` + "كمّلي التسوق"؛ خطأ ← `ErrorState`. الزر معطّل لو فيه `OUT_OF_STOCK`. `track("InitiateCheckout")` عند الضغط. **Accessibility:** بعد "أضف للسلة" بيفتح ويحط focus على العنوان، والإجمالي `aria-live`. **Related / Tested by:** `checkout-cod.spec.ts`.

#### `src/features/cart/components/CartItemRow.tsx`
**Props:** `item`. **How it works:** صورة، العنوان (رابط) والـ variant، السعر، stepper (−/+) بحد أقصى `item.max_quantity` وحد أدنى 1، وزر حذف. كل ضغطة ← `setQuantity`/`remove` (**بدون optimistic update** عشان الأسعار والمخزون من السيرفر). أثناء الـ mutation الصف `aria-busy`. `max_quantity = 0` ← "غير متوفر" وزر حذف فقط. زر `+` معطّل عند الحد.

- `src/features/cart/components/FreeShippingBar.tsx` — `ProgressBar` من `shipping.remaining_for_free_piasters`: "فاضلك {amount} وشحنك مجاني"، ولما `remaining = 0` "شحنك مجاني". مخفي لو الحد `null` (النص من الترجمة).

#### `src/features/cart/components/CouponField.tsx`
**How it works:** مطوي افتراضيًا ("عندك كود خصم؟") عشان ما يخلقش بحث عن كوبونات. `Input` (`autoCapitalize="characters"`) + "تطبيق" ← `applyCoupon`. النجاح: chip فيه الكود والخصم وزر إزالة. `COUPON_INVALID`: `errors.field.<details[0].code>` (`UNKNOWN`/`EXPIRED`/`MIN_ORDER`/`USAGE_LIMIT`) بجانب الحقل. `RATE_LIMITED` ← رسالة انتظار.

- `src/features/cart/components/UpsellCard.tsx` — كارت صغير لـ `cart.upsell` (صورة، عنوان، سعر، "أضف") بيستخدم `QuickAddButton` لو بدون variants وإلا رابط للمنتج. مخفي لو `null`.

#### `src/features/cart/components/AddToCartBar.tsx`
**Exports:** `AddToCartBar` و`QuickAddButton`. **Props:** `variant: Variant | null`، `productId`، `needsSelection`، `soldOut`. **How it works:** client. `position: fixed; bottom: 0` بـ `padding-bottom: env(safe-area-inset-bottom)` وعرض كامل (منطقة الإبهام): سعر الـ variant وزر: `needsSelection` ← "اختاري المقاس" (scroll للـ picker)؛ `soldOut` ← "خلصت! أبلغني" (`StockAlertForm`)؛ غير كده "أضف للسلة" ← `add(variant.id, 1)` ثم فتح الـ drawer و`track("AddToCart")`. `OUT_OF_STOCK` ← toast وتحديث. `QuickAddButton` بنفس الـ mutation لمنتج بدون variants (`default_variant_id`). **Edge cases:** الشريط ما بيغطيش `WhatsAppFab` (offset). **Related / Tested by:** `catalog-pdp.spec.ts`، `checkout-cod.spec.ts`.

#### `src/features/cart/hooks/useCart.ts`
**Params:** `{ governorateId?, paymentMethod? }`. **Returns:** `{ cart, itemCount, isEmpty, isLoading, error, refetch }`. **How it works:** `useQuery({ queryKey: qk.cart(governorateId, paymentMethod), queryFn: () => getCart(...), staleTime: 30_000 })`. السلة قراءة فقط (`API-14`) وبترجّع سلة فاضية لو مفيش `sf_cart`. الـ query key فيه المحافظة وطريقة الدفع لأن الإجمالي بيتغير بيهم. **Related / Tested by:** `cache-safety.spec.ts`.

#### `src/features/cart/hooks/useCartMutations.ts`
**Returns:** `{ add, setQuantity, remove, applyCoupon, removeCoupon }` (`useMutation`). **How it works:** `onSuccess(cart)` ← بنكتب `CartView` الراجع في الـ cache للـ key بدون محافظة، وبنعمل `invalidateQueries(["cart"])` لباقي المفاتيح (اللي فيها محافظة/دفع). `onError` ← toast بـ `errors.<code>`؛ `OUT_OF_STOCK` ← `invalidate` + رسالة. العمليات على نفس البند بتتسلسل بـ `scope` عشان الكميات ما تتلخبطش. **Related / Tested by:** `checkout-cod.spec.ts`.

### 5.12 `src/features/checkout/`

#### `src/features/checkout/schemas.ts`
**Exports:** `normalizePhone`، `phoneSchema`، `addressSchema`، `checkoutSchema`، `CheckoutValues`.

| الحقل | القاعدة | مفتاح الرسالة |
|---|---|---|
| `customer.phone` | بعد التطبيع: `^01[0-9]{9}$` | `checkout.phone.error_invalid` |
| `customer.name` | 2..80 بعد `trim` | `checkout.name.error_required` |
| `address.governorate_id` | مطلوب، مخدومة | `checkout.address.error_governorate` |
| `address.area_id` | مطلوب | `checkout.address.error_area` |
| `address.street` | 3..255 | `checkout.address.error_street` |
| `address.landmark` | 2..150 (مطلوب) | `checkout.address.error_landmark` |
| `address.notes` | ≤ 255 اختياري | `checkout.address.error_notes` |
| `payment_method` | من الطرق المتاحة في config | `checkout.payment.error_required` |
| `notes` | ≤ 255 اختياري | `checkout.notes.error_length` |
| `accepts_marketing` | boolean، **الافتراضي `false`** | — |

**How it works:** `normalizePhone` بتحوّل الأرقام العربية-الهندية للغربية وتشيل المسافات والشرطات وتحوّل `+20`/`0020`/`20` لـ `0`. الـ backend هو القرار النهائي. **Related / Tested by:** `schemas.test.ts`.

#### `src/features/checkout/components/CheckoutForm.tsx`
**In plain words:** صفحة الـ checkout الواحدة بدون حساب إجباري. **Must not:** حساب إجمالي (من `useCart`).
**How it works:** client. `useForm<CheckoutValues>({ resolver: zodResolver(checkoutSchema), mode: "onBlur" })`، تحقق فوري بجانب الحقل. **الأقسام بالترتيب:** (1) `PhoneField` أول حقل ثم الاسم. (2) `AddressFields` (مع العناوين المحفوظة للمسجّلة: اختيار ملء النموذج أو `address_id`). (3) الشحن (قراءة من `cart.shipping`). (4) `PaymentMethodCards`. (5) رسالة الهدية لو `cart.gift?.enabled`. (6) `CouponField` مطوي. (7) الإجمالي الثابت وزر "تأكيد الطلب" (ثابت أسفل الشاشة)، تحته "بدون إنشاء حساب إجباري" وcheckbox "موافقة على رسائل التسويق" غير مفعّل افتراضيًا. السلة من `useCart({ governorateId, paymentMethod })`. السلة فاضية ← redirect لـ `/cart`. **Submit** ← `useCheckout().submit(values)`. **States:** إرسال ← الزر `loading` والحقول `readOnly`؛ خطأ عام ← ملخص `role="alert"` والتركيز على أول حقل غلط. **Accessibility:** label ظاهر و`autoComplete` مناسب (`name`، `tel-national`، `address-line1`). **Related / Tested by:** `checkout-cod.spec.ts`، `rtl-a11y.spec.ts`.

#### `src/features/checkout/components/PhoneField.tsx`
**How it works:** `type="tel"`، `inputMode="tel"`، `dir="ltr"`، `autoComplete="tel-national"`. `onChange` بيحوّل الأرقام العربية-الهندية لغربية فورًا. الرسالة: `checkout.phone.error_invalid` ("رقم الموبايل لازم يبدأ بـ 01 ويكون 11 رقم"). أول حقل في الـ checkout. **Related / Tested by:** `schemas.test.ts`.

#### `src/features/checkout/components/AddressFields.tsx`
**Props:** `form`، `prefill?`. **How it works:** (1) المحافظة: `Select` من `useQuery(qk.governorates, getGovernorates, { staleTime: 24h })`؛ `is_served = false` معطّلة بنص "غير متاحة حاليًا". (2) المنطقة: `Select` يعتمد على المحافظة (`getAreas`)، مجمّعة بـ `<optgroup label={city_name}>`. تغيير المحافظة بيصفّر المنطقة وبيحدّث `governorateId` في `useCartDrawer` (الشحن والإجمالي يتحدّثوا). (3) الشارع والعمارة، (4) علامة مميزة (مطلوبة، "قريب من...")، (5) ملاحظات (اختياري). منطقة مش في القائمة ← الاختيار الأقرب + العلامة. **Exported للـ account.**

#### `src/features/checkout/components/PaymentMethodCards.tsx`
**Props:** `value`، `onChange`، `total`. **How it works:** من `useConfig().payment_methods`. كل طريقة كارت radio بالاسم والشعار وسطر شرح (`checkout.payment.{code}.desc`). `adjustment_piasters` سالب ← "خصم X"، موجب ← "رسوم X". `cod` بيتخفي لو `cod_max_order_piasters` موجود و`total` أكبر منه (`BD-20`). الافتراضي: `cod` لو متاح وإلا أول طريقة. `PAYMENT_METHOD_DISABLED` من السيرفر ← `useCheckout` يحوّل لأول طريقة أونلاين. **Accessibility:** `role="radiogroup"`. مفيش طرق ← `ErrorState` + واتساب.

- `src/features/checkout/components/OrderSummaryPanel.tsx` — `<details>` قابل للطي: عدد القطع والإجمالي في الـ summary، وجواه البنود والخصم والشحن ورسوم الهدية وتعديل الدفع والإجمالي من نفس `useCart`.

#### `src/features/checkout/hooks/useCheckout.ts`
**Returns:** `{ submit, isSubmitting, blocked }`. **How it works:** (1) `getCheckoutKey()` (`FD-06`). (2) `placeOrder(body, key)`. (3) **نجاح:** `clearCheckoutKey()` وحسب `next_step`: `confirm_on_whatsapp` ← `push("/orders/{number}/thanks?t=" + order_token)`؛ `pay_online` ← `startPayment` ثم `window.location.assign(payment_url)`؛ `upload_transfer_proof` ← `push("/orders/{number}/pay?t=...")`. (4) **الأخطاء:**

| الكود | السلوك |
|---|---|
| `VALIDATION_FAILED` | `details[]` ← `form.setError(field)` بـ `errors.field.<code>` والتركيز على أول حقل |
| `OUT_OF_STOCK` | `invalidate(["cart"])` + toast بالقطع + رابط للسلة |
| `CART_EMPTY` | redirect لـ `/cart` |
| `SHIPPING_UNAVAILABLE` | خطأ على حقل المحافظة |
| `PAYMENT_METHOD_DISABLED` | تحويل لطريقة أونلاين + شرح (`COD_LIMIT`: "الطلب كبير، اختاري دفع مسبق") |
| `COUPON_INVALID` | `invalidate(["cart"])` + toast "الكوبون اتشال" |
| `PHONE_BLOCKED` | `blocked = true` ← لوحة "تواصلي معانا على واتساب" بدل الإتمام |
| `GIFT_UNAVAILABLE` | toast + رابط للسلة |
| `IDEMPOTENCY_CONFLICT` | مفتاح جديد وإعادة محاولة مرة واحدة |
| `RATE_LIMITED` | toast بمهلة `Retry-After` |
| `NETWORK_ERROR` | **نفس المفتاح** يفضل والزر يرجع (إعادة آمنة بدون طلب مكرر) |
| غير كده | `ErrorState` عام + واتساب |

**Edge cases:** `startPayment` فشل بعد نجاح الطلب ← redirect لـ `/payment/result?...` (بتعرض "لسه ما دفعتيش" وزر إعادة المحاولة). **Related / Tested by:** `checkout-cod.spec.ts`، `payment-return.spec.ts`.

### 5.13 `src/features/orders/`

#### `src/features/orders/hooks/useOrder.ts`
**Params:** `(number, token, { poll? })`. **How it works:** `useQuery({ queryKey: qk.order(number), queryFn: () => getOrder(number, token), enabled: !!token, retry: false, refetchInterval })`. `refetchInterval` دالة: 3000ms بس لو `poll` والحالة `awaiting_payment` والدفعة `pending` وما عدّاش 30 ثانية (10 محاولات)، وبعدها `false`. الأخطاء `SIGNATURE_INVALID`/`LINK_EXPIRED`/`NOT_FOUND` بتتحوّل لحالة UI خاصة. `staleTime: 0` للـ polling و`60_000` للـ thanks. **Related / Tested by:** `payment-return.spec.ts`.

#### `src/features/orders/components/PaymentResultView.tsx`
**In plain words:** صفحة نتيجة الدفع (P-07): النتيجة من `API-23` فقط.
**How it works:** client. بيقرا `number` و`t` **وبيتجاهل أي parameter تاني** (Paymob بيضيف `success`... ومش بنصدّقه). `useOrder(number, t, { poll: true })`. **الحالات:** (1) `confirmed` أو أبعد ← نجاح + زر "تفاصيل الطلب" + `track("Purchase")` مرة. (2) `payment.last_attempt.status = "failed"` ← "الدفع ما تمش" + "جرّبي تاني" (`startPayment`) وخيار طريقة أونلاين تانية. (3) `cancelled` ← "انتهت مهلة الطلب" + رابط للسلة. (4) لسه `awaiting_payment` بعد 30 ثانية ← "لسه بنتأكد من الدفع" + تحديث + واتساب (الـ webhook ممكن يتأخر). (5) `LINK_EXPIRED` ← رسالة + واتساب. أثناء الـ polling: `Spinner` و`aria-live`. **Edge cases:** رجعت من غير ما تدفع ← "ادفعي دلوقتي". **Related / Tested by:** `payment-return.spec.ts`.

#### `src/features/orders/components/InstapayInstructions.tsx`
**Props:** `order`. **How it works:** بيعرض `payment.instructions` فقط (الـ backend بيرجّعه بس لـ InstaPay والدفعة `pending`): الـ handle والرقم (زر "نسخ": `navigator.clipboard.writeText` مع fallback `execCommand`، وبعده toast وتغيير النص 2 ثانية)، والمبلغ بالظبط، وملاحظة المرجع، وخطوات "حوّلي من تطبيقك، خدي صورة للإيصال، ارفعيها تحت". مفيش `instructions` ← رسالة مناسبة.

#### `src/features/orders/components/ProofUploader.tsx`
**Props:** `number`، `token`، `onSubmitted()`. **How it works:** `<input type="file" accept="image/jpeg,image/png,image/webp">`، معاينة بـ `URL.createObjectURL` (+ revoke). تحقق محلي: النوع والحجم ≤ 5MB، **والـ backend هو القرار**. حقل اختياري "رقم العملية". الإرسال ← `uploadProof` (multipart). النجاح ← "وصلنا الإيصال، هنراجعه ونأكد طلبك". الأخطاء: `FILE_TOO_LARGE`، `UNSUPPORTED_FILE_TYPE`، `ORDER_NOT_PAYABLE`، `RATE_LIMITED`. رفع ← `Button loading` ("ثواني...") من غير progress bar. **Accessibility:** label ظاهر وزر بديل كبير. **Related / Tested by:** `payment-return.spec.ts`.

- `src/features/orders/components/OrderTimeline.tsx` — قائمة رأسية لـ `timeline` (حالة + وقت)، الحالية `aria-current="step"`، النص من `orders.status.<status>`، فوقها رقم التتبع ورابط الكورير. الأيقونات بلون **وشكل**.

#### `src/features/orders/components/TrackForm.tsx`
**How it works:** client. الـ URL فيه `number` و`t` ← `trackOrder` تلقائيًا. غير كده: رقم الطلب + `PhoneField` ← `trackOrder({ number, phone })`. النتيجة (`TrackView`): الحالة و`OrderTimeline` والإجمالي وطريقة الدفع وزر الدعم. `can_request_return` ← "طلب استرجاع/استبدال" ← `/account/login?next=/account/orders/{n}` (الاسترجاع محتاج دخول بـ OTP، `OQ-02`). **الأخطاء:** `NOT_FOUND` ← رسالة **عامة واحدة** ("البيانات مش مطابقة")؛ `RATE_LIMITED` ← مهلة؛ `LINK_EXPIRED` ← "اكتبي رقم الطلب والموبايل". **Related / Tested by:** `checkout-cod.spec.ts`.

#### `src/features/orders/components/ThanksPanel.tsx`
**How it works:** `useOrder(number, t)` مرة. بيعرض رقم الطلب وملخص مختصر وخطوة تالية حسب `next_step`: `confirm_on_whatsapp` ← "هنكلمك على واتساب نأكد العنوان" + زر واتساب (`wa.me/{number}?text=رقم طلبي {order}`)؛ `upload_transfer_proof` ← "ارفعي الإيصال" (P-08)؛ `none` ← "طلبك اتأكد". رابط تتبع (`/track?number=&t=`). **"احفظ بياناتك"** ← `OtpDialog` (`API-27/28`)، وبعد النجاح تتخفي اللافتة. `track("Purchase")` بـ `event_id = "purchase:{number}"`. **Edge cases:** `t` غلط/منتهي ← رسالة + واتساب (الطلب موجود وبياناته مش بتتعرض).

### 5.14 `src/features/account/`

#### `src/features/account/hooks/useSession.ts`
**Returns:** `{ customer, isLoggedIn, isLoading, logout }`. **How it works:** `useQuery({ queryKey: qk.me, queryFn: getMe, staleTime: 5 * 60_000 })`. `logout` ← `API-29` (الـ BFF بيمسح الكوكي) ثم `removeQueries` لـ `me` و`orders` و`addresses` و`rewards` و`wishlist` **من غير** ما تمس سلة الزائر. بعد الدخول: `invalidate` لـ `me` و`cart` و`wishlist` (الدمج حصل في الـ backend).

#### `src/features/account/schemas.ts`
**Exports:** `otpRequestSchema`، `otpVerifySchema` (`code`: `^[0-9]{6}$`، `account.otp.error_format`)، `addressFormSchema` (+ `is_default`)، `profileSchema` (`name` 1..80)، `returnSchema` (`type`، `reason_code`، `reason_note` ≤500، `items` ≥1 بـ `quantity ≥ 1`). **Related / Tested by:** `schemas.test.ts`.

#### `src/features/account/components/OtpForm.tsx`
**Props:** `onSuccess()`، `initialPhone?`. **How it works:** (1) الرقم: `PhoneField` ← `requestOtp` ← `{challenge_id, expires_in_seconds, resend_after_seconds}`. (2) الكود: `Input` (`inputMode="numeric"`، `autoComplete="one-time-code"`، `maxLength=6`، `dir="ltr"`، بيقبل الأرقام العربية-الهندية)، عدّاد "إعادة الإرسال بعد {n} ثانية"، وزر "غيّري الرقم". إرسال الكود ← `verifyOtp` ← `onSuccess`. **الأخطاء:** `OTP_INVALID`، `OTP_EXPIRED` (+ "إرسال كود جديد")، `OTP_LOCKED`، `RATE_LIMITED`. الكود **مش بيتخزن في أي مكان**. **Accessibility:** "بعتنا كود على واتساب" `aria-live`.

- `src/features/account/components/OtpDialog.tsx` — `Dialog` فيه `OtpForm` (من `ThanksPanel`)، `onSuccess` بيقفل ويعمل toast "اتحفظت بياناتك".

#### `src/features/account/components/AccountGate.tsx`
**How it works:** client. `useSession()`: تحميل ← skeleton؛ `!customer` ← `router.replace("/account/login?next=" + encodeURIComponent(path))`؛ وإلا `children`. `path` بيتحقق إنه داخلي. **ده راحة للمستخدم مش حماية** (الـ API بيرجّع `401`). صفحة الدخول مستثناة.

#### `src/features/account/components/OrdersList.tsx`
**How it works:** `useQuery(qk.orders(page), () => listOrders(page))` (`?page=`). كل صف: الرقم، التاريخ، الإجمالي، الحالة (`Badge` بنص ولون)، أول صورة، عدد القطع، رابط `/account/orders/{number}`. فاضي ← `EmptyState` + رابط للتسوق. `Pagination` بروابط.

#### `src/features/account/components/OrderDetailView.tsx`
**How it works:** `useQuery(qk.order(number), () => getMyOrder(number))`. بيعرض الحالة و`OrderTimeline` ورقم التتبع، البنود (snapshots)، العنوان، طريقة الدفع والإجمالي، رسالة الهدية. زر "طلب استرجاع/استبدال" لو `can_request_return` ← `ReturnForm` (Sheet). `NOT_FOUND` ← "الطلب مش موجود". **ما فيش "اشتري تاني"** في الإصدار ده: `OrderView.items` مفيهوش `variant_id` (`OQ-18`).

#### `src/features/account/components/ReturnForm.tsx`
**Props:** `order`. **How it works:** النوع (استرجاع/استبدال)، البنود (checkbox + stepper بحد كمية البند)، السبب (`Select`)، ملاحظة اختيارية. `requestReturn`. الأخطاء: `RETURN_WINDOW_CLOSED` (برسالة بالسياسة + واتساب)، `VALIDATION_FAILED` على `items.<id>.quantity` ("أكتر من المتاح للاسترجاع")، `UNAUTHENTICATED` ← login. النجاح ← "اتسجّل طلبك".

#### `src/features/account/components/AddressList.tsx`
**How it works:** `useQuery(qk.addresses, listAddresses)`. كروت العناوين (الافتراضي بعلامة) وأزرار تعديل (`AddressForm` في Sheet) وحذف (بتأكيد) وتعيين افتراضي. الحد 10 ← "إضافة" معطّل بشرح. mutations بتعمل `invalidate(["addresses"])`.

#### `src/features/account/components/AddressForm.tsx`
**How it works:** `useForm` بـ `addressFormSchema`، ويعيد استخدام `AddressFields` من checkout (استثناء معلن في 4.3). `createAddress`/`updateAddress`. أول عنوان بيبقى افتراضي تلقائيًا (من الـ backend).

#### `src/features/account/components/ProfileForm.tsx`
**How it works:** الاسم (`API-31`)، والموبايل للقراءة فقط (الهوية)، وقسم `RewardsList` لو `modules.loyalty`، وكود الإحالة بزر نسخ، وزر "تسجيل خروج". نجاح الحفظ ← toast.

- `src/features/account/components/RewardsList.tsx` — `useQuery(qk.rewards, getRewards)`: لكل كود: الكود (زر نسخ)، الوصف من `kind`/`value`/`min_order_piasters` بالترجمة ("خصم {value}% على طلب فوق {min}")، انتهاء الصلاحية، "مستخدم". `MODULE_DISABLED` ← القسم مش بيظهر.

### 5.15 `src/features/wishlist/`

#### `src/features/wishlist/hooks/useWishlist.ts`
**Returns:** `{ has(productId), toggle(productId, variantId?), items, isLoading }`. **How it works:** `useQuery(qk.wishlist, getWishlist, { staleTime: 60_000, enabled: modules.wishlist })`. `toggle` mutation مع **optimistic update** (آمن: مفيش أسعار) وتراجع عند الخطأ. الإضافة ← `addToWishlist` (الـ BFF بينشئ سلة تلقائيًا لو مفيش هوية). عدة `HeartButton` بيشاركوا query واحد. الحد 200 ← toast.

#### `src/features/wishlist/components/HeartButton.tsx`
**Props:** `productId`، `variantId?`. **How it works:** client island. `IconButton` بـ `aria-pressed` و`aria-label` ("أضيفي للمفضلة"/"شيلي من المفضلة")، قلب مملوء/فاضي. بيرجّع `null` لو `modules.wishlist` مقفول. قبل أول تحميل بيتعرض فاضي من غير وميض. **Related / Tested by:** `cache-safety.spec.ts`.

#### `src/features/wishlist/components/WishlistGrid.tsx`
**How it works:** `useWishlist().items` ← `ProductCard`s (ما فيهوش hooks فينفع من client)، وزر إزالة، والمنتج `sold_out` معاه "أبلغني". فاضي ← `EmptyState`.

#### `src/features/wishlist/components/StockAlertForm.tsx`
**Props:** `variantId`، `open`، `onOpenChange`. **How it works:** `Sheet`. المسجّلة: مفيش حقل رقم. الزائرة: `PhoneField`. checkbox **موافقة صريحة** مطلوبة ("موافقة أستقبل رسالة واتساب واحدة لما القطعة ترجع")، بدونها الزر معطّل. `subscribeStockAlert` ← "تمام، هنبلّغك". الأخطاء: `VALIDATION_FAILED` (رجعت متوفرة)، `RATE_LIMITED`.

### 5.16 `src/features/gift/`

#### `src/features/gift/hooks/useGiftSelection.ts`
**Returns:** `{ selection, options, setGift, clear, isPending }`. **How it works:** `selection` من `useCart().cart?.gift`؛ `options` من `useQuery(qk.giftOptions, getGiftOptions, { staleTime: 10 * 60_000 })`؛ `setGift` mutation على `API-21` (الرد `CartView` بيتكتب في الـ cache). `GIFT_UNAVAILABLE` ← toast.

#### `src/features/gift/components/GiftToggle.tsx`
**How it works:** checkbox "هدية؟ تغليف فاخر + كارت (+{fee})" (`options.lite_fee_piasters`). عند التفعيل ← حقل رسالة (≤200 مع عدّاد) ← `setGift({ enabled: true, message, hide_price: true })` بـ debounce 500ms. "السعر مش هيظهر للمستلم". الإلغاء ← `setGift({ enabled: false })`. بيظهر بس لو `modules.gift_lite` و`gift_eligible`.

#### `src/features/gift/components/GiftBuilder.tsx`
**Props:** `products: ProductCard[]`. **How it works:** stepper بـ 3 خطوات: (1) القطعة (منتجات بدون variants فقط تتضاف مباشرة بـ `default_variant_id`، ومنتج بـ variants ← رابط لصفحته "اختاري المقاس وارجعي" لأن `API-08` مش متاح للمتصفح، قيد معلن `OQ-18`). (2) العلبة والكارت (`options.boxes/cards` كـ radio cards بصورة وسعر و`in_stock`). (3) اسم المستلم وميعاد التسليم (من اليوم لـ +60) ورسالة الكارت. **السعر الحي:** `quoteGift` (`API-47`) بـ debounce 300ms. الإنهاء ← `addItem` ثم `setGift({...})` ثم فتح الـ drawer. كل خطوة بتتحقق قبل التالي.

#### `src/features/gift/components/GiftFinderQuiz.tsx`
**Props:** `budgetsPiasters`. **How it works:** 3 أسئلة بخطوة لكل سؤال (لمين `gift_recipient`، الميزانية chips من `budgetsPiasters` أو حقل، المناسبة `gift_occasion`) وشريط تقدم. بعد الثالث ← `findGift` (`API-48`) ← حتى 3 اقتراحات (`ProductCard`) + رابط "ابني علبتك بنفسك". فاضي ← "جرّبي ميزانية أعلى". **Accessibility:** كل سؤال `fieldset` بـ `legend`.

### 5.17 `src/features/reviews/`

#### `src/features/reviews/components/ReviewForm.tsx`
**Props:** `token`. **How it works:** `prepareReview(token)` (`API-44`). البنود بـ `already_reviewed` معطّلة بـ "اتقيّمت". لكل بند: `StarInput` (مطلوب) + نص (≤1000 بعدّاد) + `PhotoPicker`. `submitReview` (`API-45` multipart). النجاح ← "شكرًا، هنراجع تقييمك قبل النشر". **الأخطاء:** `ALREADY_REVIEWED`، `FILE_TOO_LARGE`، `UNSUPPORTED_FILE_TYPE`، `SIGNATURE_INVALID`/`LINK_EXPIRED` ("الرابط انتهى" + واتساب)، `MODULE_DISABLED`.

#### `src/features/reviews/components/PhotoPicker.tsx`
**Props:** `files`، `onChange`، `max = 4`. **How it works:** `<input type="file" multiple accept="image/jpeg,image/png,image/webp">`، تحقق محلي (النوع، ≤5MB، العدد)، معاينة بـ `URL.createObjectURL` (+ revoke عند الإزالة/الـ unmount)، وزر إزالة بـ `aria-label`. الـ backend بيفحص المحتوى فعليًا.

- `src/features/reviews/components/StarInput.tsx` — `role="radiogroup"` بـ 5 `role="radio"`، الأسهم تغيّر القيمة (واتجاهها بيتعكس في RTL)، `aria-label` "تقييمك من 5"، وحجم كل نجمة ≥ 44px.

### 5.18 `src/features/home/`

- `src/features/home/components/HeroBanner.tsx` — server: بانر واحد (مش slider): `ProductImage` بـ `priority` (LCP)، عنوان وعنوان فرعي وزر CTA. `hero = null` ← مش بيتعرض.
- `src/features/home/components/CategoryTiles.tsx` — server: حد أقصى 6 بلاطات (صورة وعنوان) روابط `/c/{slug}`، عمودين على الموبايل.
- `src/features/home/components/HomeSections.tsx` — server: بيرسم الأقسام المفعّلة من `HomeView`: "هدايا جاهزة" (chips ميزانية ← `/gift/finder?budget=`، لو `modules.gift_finder`)، "الأكثر مبيعًا" (`ProductGrid`)، "آراء العميلات" (الاسم الأول والنجوم والنص وصور التقييم).

### 5.19 الاختبارات

#### `tests/e2e/fixtures.ts`
**Responsibility:** بيشغّل `seed --demo` على Django (settings `test`، Fake adapters)، ويوفّر `page` بـ locale `ar-EG` وviewport موبايل ومحاكاة 4G بطيئة (CDP)، وhelpers: `addFirstProductToCart()`، `fillCheckout(overrides)`، `signedToken(order)`. **Related / Tested by:** كل `tests/e2e/*`.

**اختبارات الوحدات (`tests/unit/`):**
- `tests/unit/format.test.ts` — `formatPrice` (قروش ← "450 ج.م"، كسور، سالب)، `formatDate` بتوقيت القاهرة، `formatPhone`، أرقام غربية.
- `tests/unit/schemas.test.ts` — `normalizePhone` (كل الصيغ والأرقام الهندية)، `checkoutSchema` (كل قاعدة)، `otpVerifySchema`.
- `tests/unit/bff-allowlist.test.ts` — الـ 40 مدخل: كل `API-nn` فيها `operationId` في `openapi.json`، وكل `operationId` إما في الـ allowlist أو في قائمة الاستثناء المعلنة (`API-01..06، 08، 09، 49..53`)، ومفيش مسار غير معروف بيعدّي.
- `tests/unit/origin.test.ts` — `assertSameOrigin` (Origin صح/غلط/غايب مع `Sec-Fetch-Site`) و`Content-Type`.
- `tests/unit/theme.test.ts` — قيم سليمة بتعدّي، وحالات الحقن (`url(`، `;`، `}`، `</style>`، `expression(`) بتتسقط.
- `tests/unit/logical-properties.test.ts` — بيمسح `src/**/*.{ts,tsx,css}` ويفشل لو لقى `ml-`/`mr-`/`pl-`/`pr-`/`left-`/`right-`/`text-left`/`text-right`/`rounded-l`/`rounded-r`/`border-l`/`border-r` (خارج استثناءات معلنة).
- `tests/unit/errors.test.ts` — كل كود من الـ 26 + `NETWORK_ERROR` له مفتاح في `ar.json` و`en.json`، و`parseErrorBody` لأشكال غير متوقعة.

**اختبارات E2E (`tests/e2e/`):**
- `tests/e2e/catalog-pdp.spec.ts` — Listing بفلاتر وعدّاد حي، صفحة منتج (الجاليري، اختيار Variant، دليل المقاسات inline)، SEO (`JSON-LD`، canonical)، وتجديد الصفحة بعد تعديل منتج (`API-54`).
- `tests/e2e/checkout-cod.spec.ts` — رحلة COD كاملة على موبايل: أضف ← drawer ← checkout ← `thanks` ← واتساب (Fake)، وأخطاء `OUT_OF_STOCK` و`PHONE_BLOCKED`، وإعادة الضغط ما تعملش طلب مكرر.
- `tests/e2e/payment-return.spec.ts` — الرجوع من Fake Paymob: نجاح، فشل، "لسه بيتأكد" بعد 30 ثانية، وتجاهل `success` في الـ URL، وInstaPay (رفع إيصال).
- `tests/e2e/cache-safety.spec.ts` — **`LD-21`**: صفحة منتج بكوكي سلة وجلسة ← الـ HTML المصدري مفيهوش بيانات سلة أو عميل، وعدّاد السلة بيظهر بعد الـ hydration.
- `tests/e2e/bff-security.spec.ts` — `/bff` بـ `Origin` غلط ← 403، مسار خارج الـ allowlist ← 404، الكوكيز `HttpOnly`، `session_token` و`cart_token` مش في أي رد، headers الأمان، و`/internal/*` مش متاح بدون سر.
- `tests/e2e/rtl-a11y.spec.ts` — `dir="rtl"`، الأسهم المنعكسة، `axe` (مفيش مشاكل حرجة) على الرئيسية والـ listing والمنتج والـ checkout، أهداف اللمس ≥ 44px، والـ focus trap في الـ Sheets.


---

## 6. الـ Routing واستراتيجية الـ Rendering

### 6.1 كل المسارات

`R` = Static/ISR، `D` = dynamic (بسبب `searchParams`)، `S` = shell static والبيانات من الـ client. الـ tags والـ revalidate مصدرهم قسم 8.

| المسار | الصفحة | المجموعة | Rendering | Tags (Next cache) | Revalidate | `noindex` |
|---|---|---|---|---|---|---|
| `/` | P-01 | `(shop)` | R | `home`، `config`، `catalog` | 300 | لا |
| `/c/[slug]` | P-02 | `(shop)` | D (البيانات مخزّنة) | `catalog`، `category:{slug}`/`collection:{slug}` | 120 | لو فلاتر أو `page > 1` |
| `/search` | P-03 | `(shop)` | D | `catalog` | 120 | نعم |
| `/p/[slug]` | P-04 | `(shop)` | R (ISR عند أول طلب) | `product:{slug}`، `config` | 600 | لا |
| `/cart` | P-05 | `(shop)` | S | — | — | نعم |
| `/track` | P-10 | `(shop)` | S | — | — | نعم |
| `/gift/builder` | P-11 | `(shop)` | R | `catalog`، `config` | 120 | لا |
| `/gift/finder` | P-12 | `(shop)` | R | `home`، `config` | 300 | لا |
| `/wishlist` | P-13 | `(shop)` | S | — | — | نعم |
| `/review/[token]` | P-14 | `(shop)` | S | — | — | نعم |
| `/pages/[slug]` | P-15 | `(shop)` | R | `page:{slug}`، `config` | 3600 | لا |
| `/checkout` | P-06 | `(checkout)` | S | — | — | نعم |
| `/payment/result` | P-07 | `(checkout)` | S | — | — | نعم |
| `/orders/[number]/pay` | P-08 | `(checkout)` | S | — | — | نعم |
| `/orders/[number]/thanks` | P-09 | `(checkout)` | S | — | — | نعم |
| `/account/login` | P-17 | `(account)` | S | — | — | نعم |
| `/account/orders` | P-18 | `(account)` | S | — | — | نعم |
| `/account/orders/[number]` | P-19 | `(account)` | S | — | — | نعم |
| `/account/addresses` | P-20 | `(account)` | S | — | — | نعم |
| `/account/profile` | P-21 | `(account)` | S | — | — | نعم |
| أي مسار غلط | P-16 | — | R | — | — | نعم |
| `/sitemap.xml`، `/robots.txt` | — | — | R | `catalog` | 3600 | — |
| `/bff/v1/*` | BFF | — | dynamic (route handler) | — | — | — |
| `/internal/revalidate` | API-54 | — | dynamic (route handler) | — | — | — |

**الـ locale:** كل مسار (ما عدا `bff` و`internal` و`sitemap` و`robots`) تحت `[locale]`. العربي من غير prefix، والإنجليزي `/en/...` (لو `modules.english`، غير كده `404`، `FD-04`).

### 6.2 قواعد الـ routing

1. **صفحة بيانات عامة ومخزّنة** ← static/ISR، **ما بتقراش `cookies()` ولا `headers()`** (`LD-21`).
2. **الصفحات الشخصية** (`cart`، `checkout`، `account`، `track`...) ← shell static، والبيانات من الـ client عن طريق `/bff/v1`. ده بيخليها سريعة وبيمنع أي تسرّب.
3. **صفحات الـ listing** dynamic لأن `searchParams` بتحددها، لكن **البيانات** (`getProducts`) مخزّنة في Next Data Cache بالـ tags (مفتاح الكاش = URL الـ API الكامل بعد ترتيب الـ query).
4. **الروابط** كلها عن طريق `Link` من `i18n/navigation`.
5. **التحويلات:** `/en/*` لما الإنجليزي مقفول ← `404` (مش redirect)، ومسار قديم `/product/{slug}` مش موجود (مفيش legacy).
6. **`generateStaticParams`:** `[locale]` فقط. المنتجات والتصنيفات بتتولّد وقت الطلب الأول (ISR) عشان الـ build ما يعتمدش على الـ API.

---

## 7. إدارة الحالة (State management)

### 7.1 أنواع الحالة وأين تعيش

| النوع | الأداة | أمثلة | القاعدة |
|---|---|---|---|
| **بيانات عامة من السيرفر** | Server Components + Next Data Cache | الكتالوج، الصفحات، الإعدادات | بتتجاب في `app/` وبتتمرر props. ما بتتخزنش في client state |
| **بيانات شخصية/تفاعلية من السيرفر** | TanStack Query | السلة، المفضلة، الجلسة، الطلب (polling)، العناوين | الـ cache هو المصدر، وكل mutation بتحدّثه |
| **حالة الفلاتر والصفحة والترتيب** | الـ URL (`searchParams`) | `?sort=&color=&page=` | مصدر الحقيقة الوحيد (يتشارك وزر الرجوع بيشتغل) |
| **حالة النماذج** | `react-hook-form` | الـ checkout، العنوان، التقييم | مش بتتحط في Query أو context |
| **حالة الواجهة المحلية** | `useState` جوه المكوّن | فتح فلتر/accordion، خطوة في builder | قريبة من المكوّن |
| **حالة مشتركة بين أكتر من مكوّن** | React Context (3 فقط) | `ConfigContext` (`useConfig`)، `CartDrawerContext` (فتح الـ drawer والمحافظة المختارة)، `ToastContext` | مفيش context رابع من غير قرار (`FD-08`) |
| **حالة تفضل بعد الـ refresh** | كوكيز بس (`sf_session`، `sf_cart`، `sf_utm`) + `sessionStorage["checkout_idem"]` | الجلسة، السلة، مصدر الزيارة، مفتاح الـ idempotency | **مفيش `localStorage`**، ومفيش بيانات شخصية في storage يقرأها JS |

**ليه مفيش Redux/Zustand؟** (`FD-08`) مفيش global client state يستاهل: البيانات الشخصية كلها server-state (Query)، والباقي URL أو محلي. إضافة store معناها حالة مكررة بتنفصل عن السيرفر.

### 7.2 مصفوفة الإبطال (إيه بيتحدّث لما إيه يحصل)

| الحدث | مفاتيح Query اللي بتتحدّث | الطريقة |
|---|---|---|
| إضافة/تعديل/حذف بند، كوبون، هدية | `["cart", ...]` | الرد `CartView` بيتكتب في المفتاح الأساسي + `invalidate` للباقي |
| تغيير المحافظة أو طريقة الدفع | `qk.cart(gov, method)` | query جديدة (المفتاح فيه القيم) |
| نجاح `API-22` | `["cart"]` (بقت فاضية) | `invalidate` |
| دخول OTP ناجح | `["me"]`، `["cart"]`، `["wishlist"]` | `invalidate` (الدمج حصل في الـ backend) |
| تسجيل خروج | `["me"]`، `["orders"]`، `["addresses"]`، `["rewards"]`، `["wishlist"]` | `removeQueries` (من غير سلة الزائر) |
| إضافة/إزالة مفضلة | `["wishlist"]` | optimistic ثم تأكيد |
| عنوان اتغير | `["addresses"]` | `invalidate` |
| طلب استرجاع | `["orders"]`، `qk.order(number)` | `invalidate` |
| `OUT_OF_STOCK` من أي مكان | `["cart"]` | `invalidate` فورًا |
| تعديل الأدمن لمنتج/صفحة | Next Data Cache (مش Query) | `API-54` ← `revalidateTag(tag, { expire: 0 })` |

---

## 8. جلب البيانات والـ caching

### 8.1 قواعد الـ Server fetch (`lib/api/server`)

| القاعدة | التطبيق |
|---|---|
| الـ fetch الوحيد | `serverGet` (`fetcher.ts`) |
| بدون بيانات شخصية | ما بيقراش `cookies()`/`headers()`، وما بيبعتش `X-Session-Token`/`X-Cart-Token` |
| الـ tags والـ revalidate | كل دالة بتحدد بتاعها (قسم 8.2)، والـ default 300 ثانية كشبكة أمان |
| الـ timeout | 10 ثواني، وإعادة محاولة واحدة لفشل الشبكة |
| dedupe داخل الـ render | `React.cache` على `getStoreConfig`/`getHome`/`getCategories` |
| الخطأ | `ApiError`. `NOT_FOUND` ← `notFound()`، وغيره ← `error.tsx` |
| الوصول للـ API | `API_INTERNAL_URL` + `X-Internal-Secret` (شبكة Docker الخاصة) |

### 8.2 الـ cache tags (عقد مع Django، قسم 8.4 في الـ overview)

| الـ tag | الدوال اللي بتستخدمه | بيتجدد لما |
|---|---|---|
| `config` | `getStoreConfig` وكل صفحة بتعرض هوية/modules | `StoreSettings` اتحفظ |
| `home` | `getHome` | بانر/قسم/best sellers اتغيّر |
| `catalog` | `getCategories`، `getCollections`، `getProducts`، `getSitemapData` | تصنيف/تشكيلة/أي منتج اتغيّر |
| `category:{slug}` / `collection:{slug}` | `getProducts` بفلتر التصنيف/التشكيلة | منتج اتضاف/اتشال/اتعدّل فيه |
| `product:{slug}` | `getProduct`، `getRelated`، `getReviewsFirstPage` | المنتج أو variant أو سعر أو صورة أو تقييم أو مخزون عدّى الصفر |
| `page:{slug}` | `getPage` | الصفحة اتعدّلت |

**التجديد:** Django ← `POST /internal/revalidate {tags, paths}` (`API-54`) ← `revalidateTag(tag, { expire: 0 })` و`revalidatePath`. الـ `expire: 0` عشان العميلة تشوف التعديل فورًا (مش stale-while-revalidate).

### 8.3 قواعد الـ Browser fetch (`lib/api/browser`)

| القاعدة | التطبيق |
|---|---|
| المسار الوحيد | `/bff/v1/*` (`api` من `client.ts`) |
| الكوكيز | `credentials: "same-origin"` والـ BFF بيحوّلها لـ headers |
| الأخطاء | `ApiError` موحد (`parseErrorBody`)، والشبكة ← `NETWORK_ERROR` |
| الـ retry | الـ GET: مرتين (Query `retry`) لغير `4xx`. الـ mutation: **مفيش retry تلقائي** إلا `API-22` بنفس الـ `Idempotency-Key` (يدويًا من `useCheckout`) |
| الـ timeout | 20 ثانية (60 للـ multipart) في الـ BFF |
| الـ token | `X-Signed-Token` بيتبعت يدويًا لـ endpoints الـ Signed |

### 8.4 إعدادات TanStack Query لكل بيانات

| المفتاح | `staleTime` | polling | ملاحظة |
|---|---|---|---|
| `cart` | 30 ثانية | — | الـ mutation بتكتب الرد مباشرة |
| `me` | 5 دقايق | — | |
| `wishlist` | 60 ثانية | — | optimistic |
| `order` (thanks) | 60 ثانية | — | |
| `order` (payment result) | 0 | 3 ثواني حتى 30 ثانية | يقف عند حالة نهائية |
| `governorates` / `areas` | 24 ساعة | — | بيانات شبه ثابتة |
| `giftOptions` | 10 دقايق | — | |
| `filter-count` | 15 ثانية | — | مفعّل لما الـ sheet مفتوح |
| `orders` / `addresses` / `rewards` | 30 ثانية | — | |

### 8.5 الـ cache safety (`LD-21`)

1. صفحة عامة مخزّنة **ما بتقراش كوكيز** (اختبار `cache-safety.spec.ts` بيتحقق من الـ HTML المصدري).
2. أي عنصر شخصي (عدّاد السلة، القلب، حالة الحساب، الـ drawer) جزيرة client بتتحمّل بعد الـ hydration.
3. `/bff/*` ردوده `Cache-Control: no-store`.
4. كل `fetch` شخصي في الـ client ما بيمرّش على Data Cache (ده عن طريق المتصفح، مش `next.fetch`).


---

## 9. دليل بناء كل صفحة (Page build guides)

كل صفحة: **الغرض ← الـ rendering والبيانات ← ترتيب الأقسام ← الحالات ← الأفعال ← الـ SEO والـ a11y.** ترتيب الأقسام من `blueprint.md` قسم 11 وـ`UX Discovery` قسم 7.3. المكونات في قسم 5.

### P-01 — الرئيسية `/`
**الغرض:** توصّل العميلة (غالبًا من ريلز) لمنتج في أقل من 10 ثواني. **Rendering/البيانات:** ISR، `getHome(lang)`. **الأقسام بالترتيب:** `AnnouncementBar` (من الـ layout) ← `Header` ← `HeroBanner` (بانر واحد) ← `CategoryTiles` (حد أقصى 6) ← هدايا جاهزة بالميزانية ← الأكثر مبيعًا (`ProductGrid`) ← آراء العميلات ← `TrustStrip` ← `Footer`. **الحالات:** قسم من غير بيانات (`HomeSections`) بيتخفي؛ مفيش منتجات ← رسالة + واتساب. **الأفعال:** فتح قسم/منتج، بحث، واتساب. **SEO/a11y:** `h1` واحد (عنوان الـ hero)، JSON-LD `Organization`، صورة الـ hero `priority`.

### P-02 — تصنيف/تشكيلة `/c/[slug]`
**الغرض:** تضييق الاختيارات لحاجة مناسبة. **البيانات:** `getProducts({category|collection, filters, sort, page})`. **الأقسام:** عنوان + عدد المنتجات ← شريط (تصفية + ترتيب) ← `ProductGrid` (عمودين على الموبايل) ← `Pagination`. **الحالات:** فاضي ← "مفيش نتايج" + مسح الفلاتر؛ خطأ ← `error.tsx`. **الأفعال:** الفلاتر (`FilterSheet` بعدّاد حي)، الترتيب (`SortSelect`)، قلب، "أضف سريع" لمنتج بدون variants. الفلاتر بتتحفظ في الـ URL فبتفضل بعد الرجوع من المنتج. **SEO:** `noindex` + canonical للأساسي لو فلاتر/`page > 1`، `rel prev/next`.

### P-03 — البحث `/search?q=`
**الغرض:** نتايج البحث. **البيانات:** `getProducts({q, ...})` لو `q ≥ 2` حرف. **الأقسام:** نتيجة "نتايج «{q}»" ← الفلاتر والترتيب ← `ProductGrid` ← `Pagination`. **الحالات:** `q` فاضي/قصير ← "اكتب كلمة للبحث"؛ فاضي ← اقتراحات (أقسام + واتساب). **SEO:** `noindex`. `track("Search")`.

### P-04 — المنتج `/p/[slug]`
**الغرض:** صفحة القرار، وكسب الثقة (الحجم والخامة). **البيانات (بالتوازي):** `getProduct`، `getRelated`، `getReviewsFirstPage`، صفحة دليل المقاسات. **الأقسام بالترتيب:** `ProductGallery` (5–8 صور + فيديو، In-scale) ← (داخل `ProductSummary`) الاسم والتقييم والسعر ← `VariantPicker` ← `SizeGuide` inline ← `GiftToggle` ← `TrustStrip` ← `AddToCartBar` (ثابت أسفل الشاشة) ← أكورديون الخامة والعناية ← "كمّل الإطلالة" (`related`) ← `ReviewList`. **الحالات:** `sold_out` ← "خلصت! أبلغني"؛ variant خلصان ← مشطوب بـ "أبلغني"؛ مفيش تقييمات ← رسالة. **الأفعال:** اختيار variant، تفعيل الهدية، "أضف للسلة" (يفتح الـ drawer)، قلب، "أبلغني". **SEO:** JSON-LD `Product` (`offers` و`aggregateRating`) و`BreadcrumbList`، `h1` اسم المنتج، صورة OG. **LD-21:** كل العناصر الشخصية islands.

### P-05 — السلة `/cart`
**الغرض:** مراجعة سريعة قبل الدفع. **المحتوى:** `CartContent variant="page"` (نفس الـ drawer). **الأقسام:** تحذيرات ← البنود ← شريط الشحن المجاني ← اقتراح واحد ← كود الخصم (مطوي) ← تقدير الشحن (المحافظة) ← الإجمالي ← "إتمام الطلب". **الحالات:** تحميل (skeleton)، فاضية، خطأ. **الأفعال:** كمية/حذف/كوبون/محافظة/متابعة. **SEO:** `noindex`.

### P-06 — إتمام الطلب `/checkout`
**الغرض:** أقل احتكاك لإتمام الطلب (صفحة واحدة، Guest). **الأقسام بالترتيب:** ملخص طلب قابل للطي ← الموبايل (أول حقل) ← الاسم ← العنوان (محافظة ← منطقة ← شارع ← علامة مميزة) ← الشحن (تكلفة ومدة) ← طرق الدفع (كروت بشرح سطر) ← رسالة الهدية (لو مفعّلة) ← كوبون (مطوي) ← الإجمالي الثابت وزر "تأكيد الطلب". **الحالات:** تحقق فوري بجانب الحقل بعد أول blur؛ إرسال (الزر loading والحقول readOnly)؛ أخطاء السيرفر (جدول `useCheckout`)؛ `PHONE_BLOCKED` ← لوحة واتساب. **الأفعال:** إدخال البيانات، اختيار الدفع، تأكيد. **السلوك بعد النجاح:** حسب `next_step` (COD ← `thanks`، أونلاين ← Paymob، InstaPay ← `pay`). **SEO:** `noindex`. `track("InitiateCheckout")`.

### P-07 — نتيجة الدفع `/payment/result?number=&t=`
**الغرض:** تأكيد نتيجة الدفع الأونلاين. **المنطق:** polling على `API-23` (3 ثواني حتى 30)، **وتجاهل أي parameter غير `number` و`t`**. **الحالات:** نجاح؛ فشل (`last_attempt.failed` ← "جرّبي تاني" وطريقة تانية)؛ `cancelled`؛ لسه بيتأكد بعد 30 ثانية (تحديث + واتساب)؛ `LINK_EXPIRED`. **الأفعال:** تفاصيل الطلب، إعادة المحاولة، تحديث، واتساب.

### P-08 — دفع InstaPay `/orders/[number]/pay?t=`
**الأقسام:** ملخص المبلغ ← `InstapayInstructions` (الـ handle والرقم بزر نسخ، المبلغ بالظبط) ← `ProofUploader` ← حالة الإرسال. **الحالات:** قبل الرفع، جاري الرفع، تم الإرسال، أخطاء الملف، `ORDER_NOT_PAYABLE`. **الأفعال:** نسخ، اختيار صورة، رقم عملية، إرسال.

### P-09 — تأكيد الطلب `/orders/[number]/thanks?t=`
**الأقسام:** "طلبك وصلنا" + الرقم ← ملخص ← الخطوة التالية حسب `next_step` (واتساب لتأكيد العنوان، أو رفع الإيصال) ← رابط التتبع ← "احفظ بياناتك" (`OtpDialog`). **الحالات:** `t` منتهي ← رسالة + واتساب. `track("Purchase")`.

### P-10 — تتبع الطلب `/track`
**الأقسام:** النموذج (رقم + موبايل) أو نتيجة من الرابط (`number` + `t`) ← `OrderTimeline` ← الإجمالي ← "طلب استرجاع" (لو `can_request_return`، يودّي لتسجيل الدخول) ← واتساب. **الحالات:** رد `404` عام واحد؛ `RATE_LIMITED`؛ `LINK_EXPIRED`.

### P-11 — Gift Builder `/gift/builder`
**الأقسام:** شريط الخطوات ← (1) القطعة ← (2) العلبة والكارت ← (3) المستلم والميعاد والرسالة ← ملخص السعر الحي ← "أضف للسلة". **قيد:** منتجات بـ variants بتودّي لصفحتها (`OQ-18`). **الحالات:** `GIFT_UNAVAILABLE`، `OUT_OF_STOCK`. لو `modules.gift_builder` مقفول ← `404`.

### P-12 — Gift Finder `/gift/finder`
**الأقسام:** 3 أسئلة (لمين؟ الميزانية؟ المناسبة؟) بخطوة لكل سؤال ← 3 اقتراحات ← "ابني علبتك". **الحالات:** مفيش نتيجة ← "جرّبي ميزانية أعلى".

### P-13 — المفضلة `/wishlist`
**الأقسام:** `WishlistGrid`. **الحالات:** فاضية، `sold_out` ← "أبلغني". **الأفعال:** إزالة، إضافة للسلة، تنبيه.

### P-14 — التقييم `/review/[token]`
**الأقسام:** بنود الطلب ← نجوم ← نص ← صور (≤4) ← إرسال. **الحالات:** "اتقيّمت"، نجاح "هيتراجع قبل النشر"، `LINK_EXPIRED`. `Referrer-Policy` بتحمي الـ token.

### P-15 — صفحة محتوى `/pages/[slug]`
**الأقسام:** العنوان ← `RichText` ← واتساب. **SEO:** metadata من `seo`. **الحالات:** غير موجودة/غير منشورة ← `404`.

### P-16 — غير موجودة/خطأ
**الأقسام:** رسالة ← بحث ← روابط الأقسام ← واتساب. `noindex`، status `404` أو زر "حاول تاني" للخطأ.

### P-17 — دخول OTP `/account/login`
**الأقسام:** الرقم ← الكود (عدّاد إعادة الإرسال). **الأفعال:** طلب كود، تأكيد. **بعد النجاح:** `router.replace(next ?? "/account/orders")` (`next` داخلي فقط).

### P-18 — طلباتي `/account/orders`
**الأقسام:** `OrdersList` + `Pagination`. فاضية ← "لسه مفيش طلبات".

### P-19 — تفاصيل طلب `/account/orders/[number]`
**الأقسام:** الحالة والـ timeline ← البنود ← العنوان والدفع ← "طلب استرجاع" (`ReturnForm`). غير موجود ← "الطلب مش موجود".

### P-20 — العناوين `/account/addresses`
**الأقسام:** `AddressList` ← "إضافة عنوان" (`AddressForm` في Sheet). الحد 10.

### P-21 — الملف والمكافآت `/account/profile`
**الأقسام:** الاسم ← الموبايل (قراءة) ← `RewardsList` (لو `modules.loyalty`) ← كود الإحالة ← "تسجيل خروج".

### 9.1 تغطية الصفحات
| الفحص | النتيجة |
|---|---|
| الصفحات المغطاة | 21 (P-01..P-21) بدليل بناء لكل واحدة |
| كل صفحة ليها ملف `page.tsx` وقسم في الفصل 5 | ✅ |
| كل صفحة ليها حالات (تحميل/فاضي/خطأ) | ✅ |


---

## 10. النماذج والتحقق (Forms & validation)

### 10.1 النمط الموحد
`react-hook-form` + `zod` (`zodResolver`) في كل نموذج. المخطط (`schemas.ts`) هو مصدر النوع والتحقق. **التحقق:** `mode: "onBlur"` (بعد أول خروج من الحقل)، وبعدها `reValidateMode: "onChange"`. رسائل الأخطاء مفاتيح ترجمة (مش نص). **الـ backend هو القرار النهائي:** أي خطأ `VALIDATION_FAILED` بيتحوّل لخطأ حقل.

### 10.2 النماذج في المشروع
| النموذج | الصفحة | المخطط | الإرسال |
|---|---|---|---|
| الـ checkout | P-06 | `checkoutSchema` | `placeOrder` (`API-22`) |
| OTP (رقم ثم كود) | P-17، P-09 | `otpRequestSchema`، `otpVerifySchema` | `API-27`، `API-28` |
| العنوان | P-20 | `addressFormSchema` | `API-35`، `API-36` |
| الملف الشخصي | P-21 | `profileSchema` | `API-31` |
| الاسترجاع | P-19 | `returnSchema` | `API-38` |
| التقييم | P-14 | (محلي في `ReviewForm`: نجوم 1..5، نص ≤1000، صور ≤4) | `API-45` |
| كود الخصم | P-05، P-06 | حقل واحد (≤32) | `API-18` |
| التتبع | P-10 | رقم + موبايل | `API-26` |
| تنبيه الرجوع | P-04، P-13 | رقم (للزائرة) + موافقة `true` | `API-43` |
| الهدية | P-04، P-06، P-11 | رسالة ≤200، تاريخ، أسماء | `API-21` |

### 10.3 ربط أخطاء السيرفر بالحقول
`ApiError.details[]` ← `form.setError(detail.field, { message: t(fieldMessageKey(detail.code)) })`. المسار المنقّط بيطابق أسماء حقول النموذج (`customer.phone`، `address.landmark`، `items.12.quantity`). خطأ مش مربوط بحقل ← ملخص `role="alert"` أعلى النموذج. أول حقل غلط بياخد focus.

### 10.4 قواعد التجربة
1. **حقل واحد لكل سؤال، وlabel ظاهر دايمًا** (مش placeholder بس).
2. **`inputMode` و`autoComplete` مناسبين** (`tel`، `numeric`، `one-time-code`، `name`، `address-line1`).
3. **الأرقام العربية-الهندية بتتحوّل لغربية وقت الكتابة** (الموبايل والكود).
4. **أخطاء بجانب الحقل بكلام مفهوم** ("رقم الموبايل لازم يبدأ بـ 01 ويكون 11 رقم")، مش أكواد.
5. **زر الإرسال ما بيتعطّلش بسبب أخطاء** (بيتعطّل بس أثناء الإرسال)، عشان ما نخبيش السبب.
6. **مفيش مسح للبيانات عند الخطأ**، والنموذج بيحافظ على اللي اتكتب.
7. **الحقول `readOnly` أثناء الإرسال** (مش `disabled`، عشان قارئات الشاشة).

---

## 11. الأخطاء والحالات (Errors & states)

### 11.1 معاملة كل كود في الـ UI
| الكود | الشكل |
|---|---|
| `VALIDATION_FAILED` | inline بجانب الحقل |
| `OUT_OF_STOCK` | toast + تحديث السلة + رابط |
| `COUPON_INVALID` | inline في حقل الكوبون |
| `SHIPPING_UNAVAILABLE` | inline على المحافظة |
| `PAYMENT_METHOD_DISABLED` | تحويل تلقائي + شرح |
| `PHONE_BLOCKED` | لوحة بدل الإتمام + واتساب |
| `GIFT_UNAVAILABLE` | toast + رابط للسلة |
| `OTP_INVALID` / `OTP_EXPIRED` / `OTP_LOCKED` | inline في خطوة الكود |
| `RATE_LIMITED` | toast بمهلة `Retry-After` |
| `UNAUTHENTICATED` | redirect لـ `/account/login?next=` |
| `NOT_FOUND` | صفحة "مش موجود" (أو رسالة عامة في التتبع) |
| `SIGNATURE_INVALID` / `LINK_EXPIRED` | صفحة "الرابط انتهى" + واتساب |
| `ORDER_NOT_PAYABLE` | رسالة في صفحة الدفع |
| `FILE_TOO_LARGE` / `UNSUPPORTED_FILE_TYPE` | inline في الرفع |
| `RETURN_WINDOW_CLOSED` | رسالة بالسياسة + واتساب |
| `ALREADY_REVIEWED` | البند يتعلّم "اتقيّمت" |
| `UPSTREAM_UNAVAILABLE` | رسالة "خدمة الدفع مش متاحة، جرّبي بعد شوية" + بديل |
| `NETWORK_ERROR` | toast "النت ضعيف" + إعادة محاولة (نفس الـ idempotency key) |
| `INTERNAL_ERROR` / غير معروف | `ErrorState` عام + واتساب |
| `FORBIDDEN` / `MODULE_DISABLED` | الميزة بتتخفي أو `404` |

### 11.2 الأنماط
- **تحميل:** skeleton بنفس أبعاد المحتوى (مفيش CLS)، و`Spinner` صغير للأزرار والـ polling. مفيش spinner ملء الشاشة.
- **فاضي:** `EmptyState` بعنوان وجملة وإجراء واحد (دايمًا فيه خطوة تالية).
- **خطأ:** `ErrorState` بزر "حاول تاني" وواتساب. الرسالة من `errors.<CODE>`.
- **حدود الأخطاء:** `error.tsx` لكل مجموعة، و`global-error.tsx` للـ layout الجذر. أخطاء الـ client بتتبعت لـ Sentry بـ `digest` وبدون بيانات شخصية.
- **offline/شبكة ضعيفة:** `NETWORK_ERROR` وإعادة يدوية، ومفيش offline cache في الإصدار ده.

---

## 12. الـ Design system والـ tokens

### 12.1 الـ tokens (`src/styles/tokens.css`)
**الهوية البصرية غير محددة**، فالقيم **نائبة (pending design)** والـ slots هي العقد. أي لون أو خط يتحط لاحقًا عن طريق الـ tokens بس.

| المجموعة | الأسماء | الاستخدام |
|---|---|---|
| ألوان العلامة | `--color-brand-50..900` | الأزرار الرئيسية، الروابط، التمييز |
| أسطح | `--color-surface`، `--color-surface-muted` | الخلفيات والكروت |
| نص | `--color-ink`، `--color-ink-muted` | النص الأساسي والثانوي |
| حدود | `--color-border` | الفواصل وحدود الحقول |
| حالات | `--color-success`، `--color-warning`، `--color-danger` | رسائل وشارات |
| تركيز | `--color-focus` | حلقة `focus-visible` |
| خط | `--font-sans` | عربي + لاتيني (الخط الفعلي pending) |
| أحجام النص | `--text-xs`..`--text-3xl` | سلم نصوص (الأساس 16px على الموبايل) |
| زوايا | `--radius-sm/md/lg/full` | |
| ظلال | `--shadow-sm/md` | |
| نقاط الكسر | `--breakpoint-sm: 480px`، `md: 768px`، `lg: 1024px` | موبايل أولًا |

**قواعد:** (1) تباين ألوان النص ≥ 4.5:1 (3:1 للنص الكبير)، يتفحص مع كل تغيير tokens. (2) مفيش لون في أي مكوّن من غير token. (3) مفيش dark mode في الإصدار ده (غير مطلوب في الـ Discovery).

### 12.2 تخصيص كل عميل
`StoreConfig.theme_tokens` ← `sanitizeTokens` ← `<style id="theme-tokens">:root{...}</style>`. **القيم من الأدمن (غير موثوقة)** فبتتفحص بـ allowlist للأسماء وregex للقيم (قسم 5.5)، ومحدش يقدر يحقن CSS. الخطوط المتاحة قائمة ثابتة (مش رابط خارجي).

### 12.3 مكتبة المكونات (`components/ui`)
14 ملف: `button`، `field`، `chip`، `sheet`، `accordion`، `tabs`، `skeleton`، `toast`، `price`، `stars`، `states`، `progress`، `product-image`، `rich-text`. كلها بدون دومين، وبأهداف لمس ≥ 44px، و`focus-visible`، وخصائص منطقية.

### 12.4 المسافات والتخطيط
شبكة المنتجات عمودين على الموبايل (480+: 3، 1024+: 4). عرض المحتوى الأقصى 1200px، وعرض الـ checkout 560px. الـ sticky bar (إضافة للسلة) بـ `padding-bottom: env(safe-area-inset-bottom)`.

---

## 13. الـ i18n والـ RTL

| الموضوع | القاعدة |
|---|---|
| اللغات | `ar` (افتراضي، من غير prefix)، `en` (اختياري `/en`، لو `modules.english`) |
| الاتجاه | `<html dir="rtl">` للعربي، و`ltr` للإنجليزي (من `[locale]/layout`) |
| الرسايل | `messages/{locale}.json`، مفتاح لكل نص، ICU للتعدد، **مفيش concatenation** |
| الأخطاء | `errors.<CODE>` و`errors.field.<CODE>` (`LD-13`) |
| الأرقام | غربية (0-9) في الكل: `ar-EG-u-nu-latn` (`LD-19`، `OQ-07`) |
| العملة | "ج.م" بعد الرقم (عربي)، من القروش (`/100` للعرض فقط) |
| التواريخ | ميلادي بتوقيت `Africa/Cairo` |
| الـ CSS | **خصائص منطقية فقط**: `ms-`/`me-`/`ps-`/`pe-`/`start-`/`end-`/`text-start`/`border-s`/`rounded-s`، والـ test `logical-properties.test.ts` بيفرض ده |
| الأيقونات الاتجاهية | (رجوع/تالي/أسهم الـ accordion) `rtl:-scale-x-100` |
| النص المختلط | الموبايل والإيميل `dir="ltr"`، ونص المستخدم (رسالة الهدية، التقييم) `dir="auto"` |
| الخط | عربي واضح بأوزان متعددة + fallback (الخط الفعلي pending design)، `display: swap` |
| الـ scroll-snap والـ carousels | بتتعامل مع الاتجاه تلقائيًا، والنقاط بتتعكس |
| الأسهم على الكيبورد | في الـ radiogroups والـ tabs بتتعكس في RTL |
| الـ fallback | مفتاح ناقص في `en` ← العربي |
| تبديل اللغة | `LocaleSwitcher` بيحافظ على المسار، `hreflang` في الـ head (لو الإنجليزي مفعّل) |

**الاختبار:** `rtl-a11y.spec.ts` (الاتجاه والأسهم وaxe)، و`tests/unit/errors.test.ts` (اكتمال مفاتيح الأخطاء).


---

## 14. الأداء (Performance)

الهدف: موبايل متوسط على 4G ضعيفة (`UX Discovery` قسم 7.6). **الحدود (Lighthouse CI، افتراضات تتظبط بعد أول قياس):**

| المقياس | الحد |
|---|---|
| LCP | ≤ 2.5 ثانية (PDP والرئيسية) |
| TBT | ≤ 200ms |
| CLS | ≤ 0.1 |
| JS الأولي (gzip) للـ PDP | ≤ 170KB |
| وزن صفحة الـ listing (بدون صور) | ≤ 300KB |

**كيف بنحقّقها:**
1. **Server Components افتراضيًا:** الـ client JS للـ islands بس (السلة، الـ variants، القلب، الفلاتر، النماذج).
2. **LCP:** أول صورة PDP وصورة الـ hero `priority` (preload + `fetchPriority="high"`)، والباقي `lazy`. الأبعاد محجوزة (مفيش CLS).
3. **الصور:** `next/image` (WebP، `deviceSizes` محددة، `minimumCacheTTL` 30 يوم، `sizes` مظبوط لكل مكوّن)، وCloudflare بيكاشي الـ output. الـ optimizer على VPS صغير: volume للـ cache (infra doc).
4. **الخطوط:** خط عربي واحد بوزنين أو تلاتة، `display: swap`، subset، preload للوزن الأساسي.
5. **بدون مكتبات تقيلة:** الـ gallery بـ CSS scroll-snap، ومفيش carousel/animation library.
6. **السكريبتات الخارجية** (Pixels) `afterInteractive` وبعد التفاعل.
7. **الـ ISR:** الصفحات العامة من cache (TTFB منخفض)، والتجديد عن طريق الـ tags.
8. **الـ streaming:** `loading.tsx` لكل مجموعة (skeleton بنفس الأبعاد).
9. **القياس:** Lighthouse CI على PDP والـ listing والـ checkout (preset موبايل)، وPlaywright بمحاكاة 4G بطيئة، وجهاز حقيقي قبل الإطلاق.

---

## 15. الأمان (Security)

| # | الخطر | الـ control | المكان |
|---|---|---|---|
| FS-01 | CSRF على `/bff` | فحص `Origin` (أو `Sec-Fetch-Site`) + `Content-Type: application/json`، وكوكيز `SameSite=Lax` | `lib/bff/origin.ts` |
| FS-02 | وصول لـ endpoint خارج المسموح | allowlist (deny by default) | `lib/bff/allowlist.ts` |
| FS-03 | سرقة الجلسة/السلة بـ XSS | الكوكيز `HttpOnly`، و`session_token`/`cart_token` ما بيوصلوش للـ JS أبدًا | `lib/bff/forward.ts`، `cookies.ts` |
| FS-04 | XSS في المحتوى | React بيعمل escape؛ الـ HTML الوحيد (`RichText`) منظّف من الـ backend (`nh3`)، وقاعدة ESLint بتمنع `dangerouslySetInnerHTML` خارج الملفات المعلنة | `rich-text.tsx` |
| FS-05 | حقن CSS من `theme_tokens` | allowlist للأسماء وregex للقيم | `lib/theme.ts` |
| FS-06 | تسرّب signed token عبر `Referer` | `Referrer-Policy: same-origin` من الـ proxy، و`noindex` على صفحات الـ token | `src/proxy.ts` |
| FS-07 | open redirect عبر `next` | بيتفحص إنه مسار داخلي (`/` وغير `//`) | `AccountGate`، `OtpForm` |
| FS-08 | تسرّب أسرار | مفيش `NEXT_PUBLIC_*`، الأسرار في `serverEnv()` (`server-only`)، و`publicConfig` فيه حقول عامة بس | `env.ts`، `[locale]/layout.tsx` |
| FS-09 | Clickjacking | `X-Frame-Options: DENY` | `proxy.ts` |
| FS-10 | تحميل سكريبت خارجي ضار | CSP (report-only أولًا ثم enforce)، وسكريبتات Pixels من IDs في الـ config بس | `proxy.ts` (`OQ-17`) |
| FS-11 | رفع ملفات ضارة | فحص محلي للراحة، **والـ backend هو القرار** (بالمحتوى) | `ProofUploader`، `PhotoPicker` |
| FS-12 | `/internal/revalidate` مفتوح | سر `timingSafeEqual` + Caddy بيحجبه من برّه + `zod` للجسم | `app/internal/revalidate/route.ts` |
| FS-13 | تخزين بيانات شخصية في المتصفح | مفيش `localStorage`، والـ `sessionStorage` للـ idempotency key فقط (قاعدة ESLint) | `idempotency.ts` |
| FS-14 | اعتماديات | Dependabot + `pnpm audit` في الـ CI، وبداية على آخر patch أمني لـ Next | CI |
| FS-15 | تتبع بدون موافقة | الـ Pixels من الـ config، والـ CAPI بيحترم `accepts_marketing`؛ لافتة موافقة cookies قرار مفتوح (`OQ-17`) | `analytics.ts` |

---

## 16. الـ Accessibility

| الموضوع | القاعدة | الفحص |
|---|---|---|
| اللغة والاتجاه | `lang` و`dir` صح على `<html>` | `rtl-a11y.spec.ts` |
| لوحة المفاتيح | كل التفاعل بالكيبورد، وترتيب focus منطقي، و`focus-visible` واضح | يدوي + axe |
| قارئات الشاشة | landmarks (`header`/`main`/`footer`)، `aria-label` للأزرار الأيقونية، `aria-live` للإجماليات والأخطاء والـ polling | axe |
| النماذج | label ظاهر، `aria-describedby`/`aria-invalid`، ملخص الأخطاء `role="alert"` | `checkout-cod.spec.ts` |
| أهداف اللمس | ≥ 44px | `rtl-a11y.spec.ts` |
| التباين | ≥ 4.5:1 | عند تغيير الـ tokens |
| اللون وحده | ما بيدلّش على حالة (دايمًا نص أو أيقونة) | مراجعة |
| الحركة | `prefers-reduced-motion` بتعطّل الـ transitions | `globals.css` |
| الـ Sheets/Dialogs | focus trap، Escape، رجوع للعنصر، `aria-labelledby` | `rtl-a11y.spec.ts` |
| الصور | `alt` من الـ API (مطلوب)، وزخرفية `alt=""` | axe |
| تخطي المحتوى | رابط "تخطي للمحتوى" أول عنصر | يدوي |
| الـ skeleton | `aria-busy` على الحاوية | — |

---

## 17. البناء والبيئة والنشر (جانب الـ frontend)

### 17.1 متغيرات البيئة (`.env.example`)
| المتغير | النوع | الغرض |
|---|---|---|
| `API_INTERNAL_URL` | runtime | عنوان Django الداخلي (`http://api:8000`) |
| `INTERNAL_API_SECRET` | runtime، سر | السر المشترك لـ `X-Internal-Secret` |
| `REVALIDATE_SECRET` | runtime، سر | حماية `/internal/revalidate` |
| `PUBLIC_SITE_URL` | runtime | الـ canonical والـ Origin المسموح |
| `MEDIA_PUBLIC_BASE_URL` | runtime | أساس روابط الصور العامة |
| `STOREFRONT_SENTRY_DSN` | runtime، اختياري | تتبع الأخطاء |
| `MEDIA_HOSTNAME` | **build arg** | `images.remotePatterns` (`FD-03`) |

### 17.2 خطوات البناء
`pnpm install --frozen-lockfile` ← `pnpm gen:api` + `git diff --exit-code` (الـ types متزامنة) ← `pnpm lint` ← `pnpm typecheck` ← `pnpm test` ← `next build` (بـ `MEDIA_HOSTNAME`) ← Playwright E2E ← Lighthouse CI ← build الـ image (standalone) ورفعه لـ GHCR. **image لكل عميل** من نفس الـ commit (الاستثناء الوحيد من `LD-11`)، والتفاصيل في `infrastructure-deployment.md`.

### 17.3 التشغيل
`next start` (standalone) على بورت 3000 خلف Caddy. الـ storefront مش بيحتاج DB ولا Redis. لو `API_INTERNAL_URL` مش متاح: صفحات الـ ISR المخزّنة بتفضل بتتقدم (stale)، والصفحات الشخصية بتعرض `ErrorState`. فحص الـ uptime على `/` (الرئيسية).

---

## 18. Feature walkthroughs (الـ frontend)

### FW-01 — تصفّح وفلترة
P-02 ← `getProducts` (cached، tags) ← `ProductGrid` ← "تصفية" ← `FilterSheet` (draft + `countProducts` حي) ← "عرض النتائج" ← `useFilters.apply` ← URL جديد ← السيرفر يرسم الصفحة (data cached).

### FW-02 — صفحة المنتج وإضافة للسلة
P-04 (ISR، من غير كوكيز) ← `ProductSummary` يتحمّل ← اختيار variant ← "أضف للسلة" ← `useCartMutations.add` ← `/bff/v1/cart/items` ← BFF: Origin + `ensureCart` (لو مفيش `sf_cart` ← `API-13`) + headers ← Django ← رد `CartView` + `X-Cart-Token` ← BFF يحدّث الكوكي ← الـ cache يتحدّث ← الـ drawer يفتح.

### FW-03 — Checkout COD
P-06 ← `useCart(gov, method)` ← تعبئة النموذج (تحقق فوري) ← "تأكيد" ← `getCheckoutKey` ← `placeOrder` ← `201 {order, order_token, next_step: confirm_on_whatsapp}` ← `clearCheckoutKey` ← `/orders/{n}/thanks?t=` ← `ThanksPanel`.

### FW-04 — دفع أونلاين
`next_step = pay_online` ← `startPayment` ← `payment_url` ← Paymob ← رجوع `/payment/result?number&t` ← polling `API-23` (3 ثواني حتى 30) ← نجاح/فشل/لسه بيتأكد.

### FW-05 — InstaPay
`next_step = upload_transfer_proof` ← P-08 ← نسخ الـ handle ← تحويل ← `ProofUploader` ← `API-25` ← "وصلنا الإيصال".

### FW-06 — دخول OTP وحفظ البيانات
`OtpDialog` من `ThanksPanel` ← `requestOtp` ← كود ← `verifyOtp` ← BFF يحط `sf_session` ويشيل `session_token` ← `invalidate(me, cart, wishlist)`.

### FW-07 — المفضلة وتنبيه الرجوع
`HeartButton` ← `useWishlist.toggle` (optimistic) ← `API-41` (BFF ينشئ سلة لو مفيش هوية). Variant خلصان ← `StockAlertForm` ← موافقة ← `API-43`.

### FW-08 — تتبع طلب
رابط واتساب `/track?number&t` ← `TrackForm` تلقائيًا ← `API-26` ← `OrderTimeline`. أو رقم + موبايل. فشل ← رد عام.

### FW-09 — تقييم بالصور
رابط `/review/{token}` ← `prepareReview` ← نجوم + نص + صور ← `submitReview` (multipart) ← "هيتراجع قبل النشر".

### FW-10 — الاسترجاع
P-19 ← "طلب استرجاع" ← `ReturnForm` ← `API-38` ← `requested`. من التتبع: يودّي للدخول أولًا (`OQ-02`).

### FW-11 — الهدية (Lite وBuilder)
`GiftToggle` ← `API-21` (الرسالة بـ debounce) ← الإجمالي فيه `gift.fee_piasters`. Builder: 3 خطوات + `quoteGift` حي ← `addItem` + `setGift`.

### FW-12 — تجديد الكاش بعد تعديل الأدمن
الأدمن يعدّل منتج ← Django `catalog.changed` ← `API-54` ← `revalidateTag("product:slug", { expire: 0 })` ← الزيارة التالية ترسم الصفحة الجديدة.

### FW-13 — تبديل اللغة
`LocaleSwitcher` ← `/en/...` (لو مفعّل) ← `[locale]/layout` يحمّل `en.json` ويحط `dir="ltr"`.

**تغطية:** كل ميزة MVP والـ modules ليها walkthrough (كتالوج، سلة، checkout، دفع أونلاين، InstaPay، حساب، مفضلة، تتبع، تقييم، استرجاع، هدايا، revalidate، لغات).


---

## 19. الاختبار والنمو والقرارات والأسئلة المفتوحة والـ quality gate

### 19.1 استراتيجية الاختبار (الـ frontend)
| المستوى | الأداة | بيغطي | الملفات |
|---|---|---|---|
| Unit | Vitest | الأسعار والتواريخ، المخططات، الـ allowlist، `assertSameOrigin`، تنظيف الـ theme، منع خصائص يمين/شمال، ربط الأكواد بمفاتيح الترجمة | `tests/unit/*` (7) |
| E2E موبايل + 4G بطيئة | Playwright | رحلة الشراء، الكتالوج، الرجوع من الدفع، `LD-21`، أمان الـ BFF | `tests/e2e/*` (6 + fixtures) |
| Accessibility وRTL | axe + Playwright | الاتجاه، الـ focus trap، الأهداف ≥ 44px | `rtl-a11y.spec.ts` |
| الأداء | Lighthouse CI | LCP وTBT وCLS وحجم الـ JS | `lighthouserc.json` |
| العقد | `openapi-typescript` + `check:api` | الـ types متزامنة مع الـ backend | CI |

**نبدأ منين:** (1) `bff-allowlist.test` و`origin.test` (الأمان، رخيصين)، (2) `cache-safety.spec` (`LD-21`)، (3) `checkout-cod.spec` (أهم رحلة)، (4) `logical-properties.test` (بيمنع تراكم دين RTL).

### 19.2 إزاي الـ frontend بيكبر
| عايز... | تعدّل إيه |
|---|---|
| صفحة جديدة | `app/[locale]/<group>/...` + مواصفة في 5.7 وقسم في 9 + سطر في جدول 6.1 |
| endpoint جديد للمتصفح | سطر في `allowlist.ts` + دالة في `lib/api/browser` + مفتاح في `keys.ts` (والـ test بيفشل لو الـ ID مش مسموح أو مش في قائمة الاستثناء) |
| لغة جديدة | قيمة في `routing.ts` + ملف `messages/<lang>.json` + `dir` لو RTL + حقل `title_<lang>` في الـ backend |
| ميزة اختيارية (module) | علم في `StoreConfig.modules` + مكوّن بيتخفي لو مقفول + `notFound()` للصفحة |
| تغيير هوية عميل | `theme_tokens` من الأدمن، من غير كود |
| طريقة دفع جديدة | قيمة في `payment_method` + وصف في `checkout.payment.<code>.desc` (الـ UI بياخد القائمة من `API-01`) |
| عميل بصور على دومين تاني | `MEDIA_HOSTNAME` build arg جديد (`FD-03`) |

### 19.3 القرارات (FD) وليه
| # | القرار | ليه |
|---|---|---|
| FD-01 | الـ Server Components العامة ما بتقراش كوكيز ولا بتبعت headers شخصية | `LD-21`: الصفحة المخزّنة ما تتسرّبش بياناتها بين عميلات |
| FD-02 | المتصفح بيكلم `/bff/v1` فقط | `LD-06` و`LD-12`: مفيش credentials ambient على Django |
| FD-03 | `images.remotePatterns` من build arg `MEDIA_HOSTNAME`، وimage للـ storefront لكل عميل | `remotePatterns` بتتحمّل وقت الـ build ⚠️، و`hostname: "**"` بيفتح السيرفر كـ image proxy. البديل اللي اتفكر فيه: variants مجهزة مسبقًا عند الرفع ورابط `srcset` من الـ API (أكتر تعقيدًا في الـ backend) |
| FD-04 | `localePrefix: as-needed`، و`/en` بيتقفل بـ `modules.english` | العربي من غير prefix (URLs أنضف للـ SEO) |
| FD-05 | حالة الفلاتر في الـ URL | يتشارك وزر الرجوع بيشتغل ومفيش state مكرر |
| FD-06 | `Idempotency-Key` في `sessionStorage` | يفضل بعد الـ refresh داخل التبويب ومفيش بيانات شخصية |
| FD-07 | `theme_tokens` بتتنظف (allowlist وregex) قبل الحقن | مدخل من الأدمن، منع حقن CSS |
| FD-08 | مفيش Redux/Zustand، و3 contexts فقط | كل البيانات الشخصية server-state في Query |
| FD-09 | معاملة الأخطاء بالـ `code` وجدول واحد (قسم 11.1) | `LD-13`: الرسايل في الترجمة |
| FD-10 | التجديد بـ `revalidateTag(tag, { expire: 0 })` | ✅ الشكل الصحيح في Next 16 للإبطال الفوري من خدمة خارجية |

### 19.4 أسئلة مفتوحة (إضافة لـ 16 في الـ overview)
| # | السؤال | ليه مهم | مين يقرر |
|---|---|---|---|
| OQ-17 | شدّة الـ CSP (report-only ← enforce) وهل لازم لافتة موافقة cookies/تتبع قبل تحميل الـ Pixels؟ | قانوني وتشغيلي، وبيأثر على الـ Pixels | أنت مع مختص |
| OQ-18 | "اشتري تاني" ومنتجات الـ variants في Gift Builder: محتاجين `variant_id` و`product_slug` في `OrderView.items`، ووصول المتصفح لتفاصيل منتج | الإصدار ده من غيرهم (الـ builder للمنتجات بدون variants، ومفيش reorder) | أنت |
| OQ-19 | الهوية البصرية (الألوان والخط): الـ tokens نائبة | بيحدد `tokens.css` والخط وتباين الألوان | أنت مع المصمم |

**تحقق مطلوب وقت التنفيذ (⚠️):** أسماء خيارات `next-intl` (`localePrefix`)، وهل `images.remotePatterns` بتتحمّل وقت الـ build فعلًا (لو لأ، الـ build arg بيتشال)، ودعم Radix لـ RTL، وسلوك `fetch` caching الافتراضي في Next 16 (بنحدد `next.revalidate` صراحةً).

### 19.5 الـ Blueprint deltas من الوثيقة دي
| # | اللي الـ overview/backend قاله | التعديل | الأثر |
|---|---|---|---|
| BD-20 | `StoreConfig` من غير حد COD | إضافة `cod_max_order_piasters: int\|null` (عمود موجود في T-04) عشان الـ UI يخفي الدفع عند الاستلام للطلبات الكبيرة بدل خطأ في الآخر | **اتطبق** على قسم 6.1 في الـ overview و`API-01` في الـ backend |
| (ملاحظة) `LD-11` | مفيش build لكل عميل | استثناء واحد: `MEDIA_HOSTNAME` build arg للـ storefront (`FD-03`) | اتسجّل في `LD-11` في الـ overview |
| (ملاحظة) BFF | — | `API-07` اتضاف لقائمة الـ BFF (عدّاد الفلاتر الحي) | لا تغيير في العقد (الـ endpoint عام وموجود) |

### 19.6 الـ Quality gate
| الفحص | النتيجة |
|---|---|
| **Count: الملفات** | 178 ملف في الشجرة (قسم 4.1)، و178 مواصفة في قسم 5 (121 كاملة و57 مختصرة). فحص آلي: مفيش ملف من الـ manifest من غير مواصفة (0 ناقص) |
| **Count: الصفحات** | 21 دليل بناء (P-01..P-21) في قسم 9، وكل صفحة ليها `page.tsx` في الشجرة وصف في جدول 6.1 |
| **Count: الـ endpoints** | الـ BFF بيعرّض 40 endpoint (`API-07`، `API-10..12`، `API-13..48`)، والباقي server-only أو webhooks أو `API-54` على Next |
| **Count: الـ walkthroughs** | 13 (FW-01..FW-13) بتغطي كل ميزات الـ MVP والـ modules |
| **Count: القرارات** | 10 قرار (FD-01..FD-10) و3 أسئلة مفتوحة (OQ-17..19) و1 delta (BD-20) |
| **Orphan** | كل مكوّن بيستخدمه صفحة أو مكوّن تاني، وكل دالة API ليها مستدعي، وكل endpoint في الـ allowlist ليه دالة |
| **Import rules** | قواعد 4.3 بتتفحص بـ ESLint (`server-only`، ممنوع `dangerouslySetInnerHTML` و`localStorage`) |
| **Contract check** | أسماء الـ endpoints والـ enums والأخطاء من الـ overview. الفروق مكتوبة كـ BD/FD |
| **Reading test** | تقدر تجاوب "إيه اللي بيحصل لما العميلة تدوس أضف للسلة" من FW-02 وقسم 5.4 |
| **Coding test** | أي ملف يتكتب من مواصفته من غير سؤال، ماعدا ⚠️ (أسماء خيارات `next-intl` وسلوك `remotePatterns`) |
| **Verified facts** | ✅ `revalidateTag(tag, { expire: 0 })` في Next 16، `proxy.ts`، `NEXT_PUBLIC_*` وقت الـ build. ⚠️ `next-intl` مع Next 16، وRadix RTL |
