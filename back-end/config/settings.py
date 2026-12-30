# Single-store runtime settings.
import os
import secrets
from pathlib import Path

env = os.getenv
BASE_DIR = Path(__file__).resolve().parent.parent
DEBUG = env("STORE_ENV", "local") == "local"
if DEBUG and not env("SECRET_KEY"):
    key = BASE_DIR / ".env.local-key"
    if not key.exists():
        key.write_text(secrets.token_urlsafe(64))
    key.chmod(0o600)
    SECRET_KEY = key.read_text()
else:
    SECRET_KEY = os.environ["SECRET_KEY"]
INTERNAL_SECRET = env("INTERNAL_SECRET", "local-only" if DEBUG else "")
if not DEBUG and (
    len(INTERNAL_SECRET) < 32 or len(SECRET_KEY) < 50 or not env("REDIS_URL")
):
    raise RuntimeError("Set long unique secrets and REDIS_URL")
if not INTERNAL_SECRET:
    raise RuntimeError("Missing INTERNAL_SECRET")
ALLOWED_HOSTS = env("ALLOWED_HOSTS", "127.0.0.1,localhost,testserver").split(",")
LANGUAGE_CODE = "ar"
TIME_ZONE = "Africa/Cairo"
USE_TZ = True
ROOT_URLCONF = "config.urls"
INSTALLED_APPS = [
    "django.contrib." + a
    for a in ("admin", "auth", "contenttypes", "sessions", "messages", "staticfiles")
] + ["django_otp", "django_otp.plugins.otp_totp", "axes", "rest_framework", "store"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django_otp.middleware.OTPMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "axes.middleware.AxesMiddleware",
]
AUTHENTICATION_BACKENDS = [
    "axes.backends.AxesStandaloneBackend",
    "django.contrib.auth.backends.ModelBackend",
]
AXES_FAILURE_LIMIT = 6
AXES_COOLOFF_TIME = 1
AXES_LOCKOUT_PARAMETERS = ["username", "ip_address"]
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation." + n + "Validator",
        **({"OPTIONS": {"min_length": 12}} if n == "MinimumLength" else {}),
    }
    for n in [
        "MinimumLength",
        "UserAttributeSimilarity",
        "CommonPassword",
        "NumericPassword",
    ]
]
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env("PGDATABASE", "store"),
        "HOST": env("PGHOST"),
        "PORT": env("PGPORT", "5432"),
        "USER": env("PGUSER", "store"),
        "PASSWORD": env("PGPASSWORD", ""),
    }
    if env("PGHOST") or not DEBUG
    else {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "demo.sqlite3",
        "OPTIONS": {"transaction_mode": "IMMEDIATE"},
    }
}
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_ROOT = BASE_DIR / "media"
MEDIA_URL = "/media/"
DATA_UPLOAD_MAX_MEMORY_SIZE = 6 * 1024 * 1024
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_NAME = "sf_session"
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = not DEBUG
SECURE_HSTS_SECONDS = 0 if DEBUG else 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = SECURE_HSTS_PRELOAD = not DEBUG
REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_AUTHENTICATION_CLASSES": [],
}
CELERY_BROKER_URL = env("REDIS_URL", "redis://localhost:6379/0")
if env("REDIS_URL"):
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": CELERY_BROKER_URL,
        }
    }
CELERY_BEAT_SCHEDULE = {"maintenance": {"task": "store.tasks.maintain", "schedule": 60}}
if env("R2_BUCKET"):
    STORAGES = {
        "default": {
            "BACKEND": "storages.backends.s3.S3Storage",
            "OPTIONS": {
                "endpoint_url": os.environ["R2_ENDPOINT"],
                "bucket_name": env("R2_BUCKET"),
                "file_overwrite": False,
            },
        },
        "staticfiles": {
            "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"
        },
    }
STAFF_OTP = not DEBUG or env("STAFF_OTP") == "1"
