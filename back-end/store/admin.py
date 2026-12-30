# Staff permissions, guarded order transitions and owner reports.
import os

import httpx
from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.db.models import Avg, Count, Q, Sum
from django.http import FileResponse, Http404, HttpResponse
from django.template.response import TemplateResponse
from django.urls import path
from django.utils.html import format_html
from rest_framework.exceptions import APIException

from . import models as m
from .services import transition

admin.site.site_header = "إدارة المتجر"
admin.site.site_title = "Store"
admin.site.index_template = "admin/dashboard.html"


class VariantInline(admin.TabularInline):
    model = m.Variant
    extra = 1


@admin.register(m.Product)
class Products(admin.ModelAdmin):
    list_display = ["name", "category", "featured", "published"]
    list_filter = ["published", "category", "collection"]
    search_fields = ["name", "en", "slug"]
    inlines = [VariantInline]


@admin.register(m.Variant)
class Inventory(admin.ModelAdmin):
    list_display = ["sku", "product", "price", "stock", "active"]
    search_fields = ["sku", "product__name"]
    list_filter = ["active"]


def action(target):
    @admin.action(description=target, permissions=["change"])
    def apply(self, request, queryset):
        for order in queryset:
            try:
                transition(order.pk, target)
                self.log_change(request, order, target)
            except APIException:
                self.message_user(
                    request, f"{order.number} — لا يمكن تنفيذ الإجراء", messages.ERROR
                )

    apply.__name__ = "to_" + target
    return apply


@admin.register(m.Order)
class Orders(admin.ModelAdmin):
    list_display = [
        "number",
        "name",
        "customer",
        "total",
        "method",
        "status",
        "paid",
        "attention",
        "created",
    ]
    list_filter = ["status", "attention", "method", "paid", "courier"]
    search_fields = ["number", "customer__phone"]
    actions = [
        action(x)
        for x in [
            "confirmed",
            "preparing",
            "shipped",
            "delivered",
            "cancelled",
            "returned",
        ]
    ]
    readonly_fields = [
        f.name
        for f in m.Order._meta.fields
        if f.name not in ["id", "attention", "tracking", "courier", "proof", "awb"]
    ] + ["receipt"]
    exclude = ["proof", "awb"]
    readonly_fields.append("waybill")

    def waybill(self, obj):
        if obj.awb or (
            obj.tracking and obj.courier == "Bosta" and os.getenv("BOSTA_AWB_URL")
        ):
            return format_html('<a href="/admin/store/order/{}/awb/">AWB</a>', obj.pk)
        return "—"

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def receipt(self, obj):
        return (
            format_html(
                '<a href="/admin/store/order/{}/proof/">عرض الإيصال</a>', obj.pk
            )
            if obj.proof
            else "—"
        )

    def get_urls(self):
        return [
            path("<int:pk>/awb/", self.admin_site.admin_view(self.awb)),
            path("<int:pk>/proof/", self.admin_site.admin_view(self.proof)),
        ] + super().get_urls()

    def awb(self, request, pk):
        if not self.has_view_permission(request):
            raise PermissionDenied
        obj = self.get_object(request, pk)
        if not obj:
            raise Http404
        if (
            not obj.awb
            and obj.courier == "Bosta"
            and obj.tracking
            and os.getenv("BOSTA_AWB_URL")
        ):
            from urllib.parse import quote

            from django.core.files.base import ContentFile

            try:
                url = os.environ["BOSTA_AWB_URL"].replace(
                    "{tracking}", quote(obj.tracking, safe="")
                )
                response = httpx.get(
                    url, headers={"Authorization": os.environ["BOSTA_KEY"]}, timeout=10
                )
                response.raise_for_status()
                if not response.content.startswith(b"%PDF-"):
                    raise Http404
                obj.awb.save(
                    obj.number + ".pdf", ContentFile(response.content), save=False
                )
                obj.save(update_fields=["awb"])
            except httpx.HTTPError:
                return HttpResponse("Carrier unavailable", status=502)
        if not obj.awb:
            raise Http404
        return FileResponse(
            obj.awb.open(), as_attachment=True, filename=obj.number + ".pdf"
        )

    def proof(self, request, pk):
        if not self.has_view_permission(request):
            raise PermissionDenied
        obj = self.get_object(request, pk)
        if not obj or not obj.proof:
            raise Http404
        return FileResponse(obj.proof.open(), content_type="image/webp")


@admin.register(m.Event)
class Events(admin.ModelAdmin):
    list_display = ["key", "state", "created"]
    readonly_fields = ["key", "payload"]
    list_filter = ["state"]

    def has_add_permission(self, request):
        return False


@admin.register(m.Review)
class Reviews(admin.ModelAdmin):
    list_display = ["product", "rating", "approved"]
    list_filter = ["approved"]
    readonly_fields = ["product", "order", "rating", "text", "photo"]


for model in [
    m.Category,
    m.Collection,
    m.Page,
    m.StoreSettings,
    m.Governorate,
    m.Area,
    m.Card,
    m.Gift,
    m.BlockedPhone,
    m.Coupon,
    m.Customer,
    m.ReturnRequest,
]:
    admin.site.register(model)


def report(request):
    if not request.user.is_superuser:
        raise PermissionDenied
    orders = m.Order.objects.all()
    rows = orders.values("address__governorate", "courier").annotate(
        count=Count("id"),
        returns=Count("id", filter=Q(status="returned")),
        delivered=Count("id", filter=Q(status="delivered")),
    )
    for row in rows:
        row["rate"] = round(
            100 * row["returns"] / max(1, row["delivered"] + row["returns"]), 1
        )
    cod = orders.filter(method="cod")
    return TemplateResponse(
        request,
        "admin/report.html",
        {
            **admin.site.each_context(request),
            "rows": rows,
            "confirmation": round(
                100
                * cod.exclude(status__in=["awaiting_confirmation", "cancelled"]).count()
                / max(1, cod.count()),
                1,
            ),
            **orders.filter(status="delivered").aggregate(
                revenue=Sum("total"), average=Avg("total")
            ),
        },
    )
