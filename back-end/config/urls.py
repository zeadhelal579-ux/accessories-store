# Public ingress, private API, staff site and liveness.
from django.conf import settings
from django.contrib import admin
from django.core.files.storage import default_storage
from django.http import FileResponse, Http404, JsonResponse
from django.urls import path, re_path
from django_otp.admin import OTPAdminSite

from store.admin import report
from store.api import api
from store.providers import webhook

if settings.STAFF_OTP:
    admin.site.__class__ = OTPAdminSite


def media(request, key):
    if not default_storage.exists(key):
        raise Http404
    return FileResponse(default_storage.open(key))


urlpatterns = [
    path("admin/reports/", admin.site.admin_view(report)),
    path("admin/", admin.site.urls),
    path("api/v1/<path:path>", api),
    path("webhooks/<slug:provider>", webhook),
    path("health", lambda r: JsonResponse({"ok": True})),
    re_path(r"^media/(?P<key>(?:reviews|catalog)/[\w.-]+)$", media),
]
