# LUMA | أدوات التشغيل

Node 24 وnpm وuv وPython 3.13 وBash

تعالج front-end/app/[[...path]]/page.tsx واجهة المتجر. تمر الطلبات عبر وسيط Next.js إلى /api/v1 في back-end/config/urls.py ثم store/api.py وservices.py.

## ملفات التثبيت والقفل

### [back-end/Dockerfile](../back-end/Dockerfile)

### [back-end/requirements.txt](../back-end/requirements.txt)

| الحزمة | الإصدار أو القيد | الاستخدام |
|---|---|---|
| `amqp` | 5.4.2 | رسائل طوابير العمل وتنسيق المهام |
| `anyio` | 4.16.0 | تشغيل العمليات غير المتزامنة وربطها بالخادم |
| `asgiref` | 3.14.0 | تشغيل العمليات غير المتزامنة وربطها بالخادم |
| `attrs` | 26.1.0 | أنواع Python والبيانات الوصفية للحقول |
| `billiard` | 4.3.2 | الطوابير ومهام الخلفية |
| `boto3` | 1.45.8 | تخزين الكائنات |
| `botocore` | 1.45.8 | تخزين الكائنات |
| `celery` | 5.7.0 | الطوابير ومهام الخلفية |
| `certifi` | 2026.11.20 | شهادات الثقة لاتصالات TLS |
| `click` | 8.5.1 | أوامر الطرفية والإكمال وعرض المحارف |
| `click-didyoumean` | 0.3.1 | أوامر الطرفية والإكمال وعرض المحارف |
| `click-plugins` | 1.1.1.2 | أوامر الطرفية والإكمال وعرض المحارف |
| `click-repl` | 0.4.1 | أوامر الطرفية والإكمال وعرض المحارف |
| `django` | 6.1.4 | تشغيل خدمة HTTP |
| `django-axes` | 9.1.1 | تشغيل خدمة HTTP |
| `django-otp` | 1.8.1 | تشغيل خدمة HTTP |
| `django-storages` | 1.14.6 | تخزين الكائنات |
| `djangorestframework` | 3.18.3 | تشغيل خدمة HTTP |
| `drf-spectacular` | 0.30.0 | عقود API وتوثيقها |
| `gunicorn` | 27.0.1 | تشغيل خدمة HTTP |
| `h11` | 0.16.0 | بروتوكولات HTTP وبناء عناوين الطلبات |
| `httpcore` | 1.0.9 | بروتوكولات HTTP وبناء عناوين الطلبات |
| `httpx` | 0.29.0 | نقل الطلبات وحالة البيانات |
| `idna` | 3.22 | بروتوكولات HTTP وبناء عناوين الطلبات |
| `inflection` | 0.6.1 | تحويل أسماء الحقول بين صيغ التسمية |
| `jmespath` | 1.1.0 | استعلامات JSON |
| `jsonschema` | 4.26.0 | التحقق من المدخلات |
| `jsonschema-specifications` | 2025.9.1 | التحقق من المدخلات |
| `kombu` | 5.7.0 | الطوابير ومهام الخلفية |
| `packaging` | 26.3 | معالجة قيود إصدارات Python |
| `phonenumbers` | 9.0.46 | تحليل أرقام الهاتف وتنسيقها |
| `pillow` | 13.0.0 | معالجة الصور |
| `prompt-toolkit` | 3.0.53 | أوامر الطرفية والإكمال وعرض المحارف |
| `psycopg` | 3.3.11 | تخزين وربط قاعدة البيانات |
| `psycopg-binary` | 3.3.11 | تخزين وربط قاعدة البيانات |
| `python-dateutil` | 2.9.0.post0 | التواريخ والمنطقة الزمنية |
| `pyyaml` | 6.0.5 | قراءة إعدادات YAML |
| `redis` | 8.2.1 | الطوابير ومهام الخلفية |
| `referencing` | 0.37.0 | مراجع مخططات JSON وبنى البيانات الثابتة |
| `rpds-py` | 2026.12.2 | مراجع مخططات JSON وبنى البيانات الثابتة |
| `ruff` | 0.17.8 | تحليل وتنسيق المصدر |
| `s3transfer` | 0.19.5 | تخزين الكائنات |
| `six` | 1.17.0 | توافق إصدارات Python |
| `sqlparse` | 0.6.1 | تحليل عبارات SQL |
| `typing-extensions` | 4.16.0 | أنواع Python والبيانات الوصفية للحقول |
| `tzlocal` | 5.4.5 | التواريخ والمنطقة الزمنية |
| `uritemplate` | 4.2.0 | بروتوكولات HTTP وبناء عناوين الطلبات |
| `urllib3` | 2.8.1 | بروتوكولات HTTP وبناء عناوين الطلبات |
| `vine` | 5.1.0 | رسائل طوابير العمل وتنسيق المهام |
| `wcwidth` | 0.9.6 | أوامر الطرفية والإكمال وعرض المحارف |
| `whitenoise` | 6.12.0 | تقديم الملفات الثابتة |

### [compose.yaml](../compose.yaml)

### [front-end/Dockerfile](../front-end/Dockerfile)

### [front-end/package-lock.json](../front-end/package-lock.json)

### [front-end/package.json](../front-end/package.json)

| الحزمة | الإصدار أو القيد | الاستخدام |
|---|---|---|
| `next` | 16.4.6 | توجيه الصفحات وبناء تطبيق الويب |
| `react` | 19.3.1 | عرض المكوّنات |
| `react-dom` | 19.3.1 | عرض المكوّنات |
| `lucide-react` | ^1.31.0 | خطوط وأيقونات |
| `@fontsource/ibm-plex-sans-arabic` | 5 | خطوط وأيقونات |
| `tailwindcss` | 4 | أنماط الواجهة |
| `@tailwindcss/postcss` | 4.3.5 | أنماط الواجهة |
| `@types/react` | 19 | تعريفات TypeScript |
| `@types/react-dom` | 19 | تعريفات TypeScript |
| `@types/node` | 24 | تعريفات TypeScript |
| `typescript` | 5 | ترجمة وبناء الواجهة |
| `prettier` | 3 | تحليل وتنسيق المصدر |

## إعداد البيئة

`ALLOWED_HOSTS` · `API_ORIGIN` · `AWS_ACCESS_KEY_ID` · `AWS_SECRET_ACCESS_KEY` · `BILLING_EMAIL` · `BOSTA_AWB_URL` · `BOSTA_KEY` · `BOSTA_SECRET` · `BOSTA_STATES` · `BOSTA_URL` · `CLARITY_ID` · `DOMAIN` · `GA4_ID` · `GRAPH_VERSION` · `INTERNAL_SECRET` · `MEDIA_HOSTNAME` · `META_CAPI_ACCESS_TOKEN` · `META_PIXEL` · `NODE_ENV` · `PAYMOB_APPLE_PAY` · `PAYMOB_CARD` · `PAYMOB_GOOGLE_PAY` · `PAYMOB_HMAC` · `PAYMOB_INSTALLMENT` · `PAYMOB_PUBLIC` · `PAYMOB_SECRET` · `PAYMOB_WALLET` · `PGDATABASE` · `PGHOST` · `PGPASSWORD` · `PGPORT` · `PGUSER` · `POSTGRES_PASSWORD` · `R2_BUCKET` · `R2_ENDPOINT` · `REDIS_URL` · `SECRET_KEY` · `SITE_URL` · `STAFF_OTP` · `STORE_ENV` · `STORE_TEST_URL` · `TIKTOK_EVENTS_ACCESS_TOKEN` · `TIKTOK_PIXEL` · `WA_SECRET` · `WA_VERIFY` · `WHATSAPP_SENDER` · `WHATSAPP_TOKEN`

يفتح Django على 8100 والواجهة على 3000. استخدم بيئة محلية خالية من مفاتيح المزودين. الأمر يطبق الترحيلات ويجهّز بيانات المتجر التجريبي في SQLite.

## الفحص من جذر المشروع

```bash
(cd back-end && .venv/bin/python manage.py test) && npm --prefix front-end run check
```

العرض المستقل يستعمل Other، بدون تثبيت أو أمر بناء. مجلد الناتج `public` وملف التوجيه `vercel.json`. حركة التنقل داخل الصفحة تعتمد على الجزء بعد #.
