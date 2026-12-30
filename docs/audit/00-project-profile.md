# ملف المشروع ونطاق المراجعة

المشروع متجر مصري أحادي العميل في كل نشر. مستندات Resource هي المرجع. مجلدات التنفيذ بدأت فارغة. لا يوجد مستودع Git في المسار، وgit status --porcelain رجع برسالة عدم وجود مستودع. اعتمدت المقارنة على ملفات التنفيذ والنتائج المسجلة. أُجريت الاختبارات على بيانات وهمية محلية. لا يوجد تواصل مع مشترين أو دفع فعلي.

- Next.js وReact وTypeScript وTailwind للعرض، وخط عربي وصور محلية. Django REST Framework وDjango ORM وقاعدة PostgreSQL مع SQLite للعرض المحلي. Celery وValkey للعمل غير المتزامن. جلسات Django وOTP للعملاء وTOTP للموظفين في الإنتاج.
- طرق الدفع المشروطة بالإعدادات تشمل الدفع عند الاستلام والتحويل اليدوي وPaymob. الشحن اليدوي وBosta. واتساب للقوالب. تخزين محلي أو R2. لا أجهزة ولا ذكاء اصطناعي ولا قنوات بث مباشر.
- أوامر التثبيت والتشغيل في README.md. اختبارات Django في back-end/store/tests.py وPlaywright وaxe في tests. لا عقد OpenAPI مولد أو Postman.
- المتصفح يتصل بـ /api/ والخادم يمرر الطلب إلى /api/v1/ بسر داخلي. النقاط التالية نسبية إلى المسار الداخلي. إدارة Django منفصلة على /admin/ والتقارير للمالك على /admin/reports/.

| صلاحية | الطريقة | المسارات |
|---|---|---|
| عام عبر الوسيط | GET | store/config، home، pages/{slug}، sitemap-data، categories، collections، products، products/{slug}، products/{slug}/related، products/{slug}/reviews |
| عام عبر الوسيط | GET | geo/governorates، geo/governorates/{id}/areas، gift/options |
| عام عبر الوسيط | POST | gift/finder، gift/quote، auth/otp/request، auth/otp/verify، auth/logout |
| جلسة اختيارية | GET | auth/me |
| جلسة السلة | GET وPOST وDELETE | cart |
| جلسة السلة | POST | cart/items، checkout مع Idempotency-Key |
| جلسة السلة | PATCH وDELETE | cart/items/{variant_id} |
| جلسة السلة | POST وDELETE | cart/coupon |
| جلسة السلة | PUT | cart/gift |
| جلسة السلة | GET | cart/shipping-estimate |
| رقم الطلب والموبايل | GET وPOST | orders/track، الواجهة تستخدم POST |
| جلسة الطلب أو صاحبه | GET | orders/{number} |
| جلسة الطلب أو صاحبه | POST | orders/{number}/payment/start، orders/{number}/transfer-proof |
| حساب | PATCH | me |
| حساب | GET | me/orders، me/orders/{number}، me/rewards، me/addresses، wishlist |
| حساب | POST | me/orders/{number}/return، me/addresses، wishlist، stock-alerts |
| حساب | PATCH وDELETE | me/addresses/{id} |
| حساب | DELETE | wishlist/{product_id} |
| رابط تقييم موقع | GET وPOST على الترتيب | reviews/prepare، reviews |
| خارج API | POST | /webhooks/paymob و/webhooks/whatsapp بالتوقيع و/webhooks/bosta بسر. /internal/revalidate بسر داخلي |
| خارج API | GET | /webhooks/whatsapp للتحقق و/health للفحص و/media للصور العامة فقط |

الصفحات العامة هي / و/c/{slug} و/search و/p/{slug} و/cart و/checkout و/track و/gift/builder و/gift/finder و/wishlist و/pages/{slug} و/account/login وصفحة عدم العثور. بيانات /orders/{number}/thanks و/orders/{number}/pay و/payment/result محمية بالجلسة. /review/{token} للتقييم. /account/orders و/account/orders/{number} و/account/profile و/account/addresses تتطلب تسجيل الدخول. يتم تشغيل الشاشات عبر مسار Next ديناميكي ولا يوجد تطبيق موبايل منفصل.
