# Persistent catalog, customer records and fulfillment ledger.
import secrets

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models as m
from django.utils import timezone


def number():
    return "LM" + secrets.token_hex(5).upper()


def modules():
    return {
        k: True
        for k in "english gifts finder wishlist reviews rewards alerts collections bundles".split()
    }


class StoreSettings(m.Model):
    name = m.CharField(max_length=60, default="LUMA")
    hero = m.ImageField(upload_to="catalog/", blank=True)
    headline = m.CharField(max_length=60, default="لمسة تشبهك")
    headline_en = m.CharField(max_length=60, default="A touch of you")
    subtitle = m.CharField(
        max_length=160, default="قطع ناعمة بتفاصيل ذهبية، لكل يوم ولكل مناسبة."
    )
    subtitle_en = m.CharField(
        max_length=160,
        default="Golden details for everyday moments and special occasions.",
    )
    accent = m.CharField(max_length=7, default="#512f25")
    free_shipping = m.PositiveIntegerField(default=120000)
    cod_limit = m.PositiveIntegerField(default=1000000)
    cod = m.BooleanField(default=True)
    instapay_handle = m.CharField(max_length=100, blank=True)
    modules = m.JSONField(default=modules)
    whatsapp = m.CharField(blank=True, max_length=16)

    def save(self, *a, **kw):
        self.pk = 1
        super().save(*a, **kw)


class Named(m.Model):
    name = m.CharField(max_length=100)
    en = m.CharField(max_length=100)

    def __str__(self):
        return self.name

    class Meta:
        abstract = True


class Category(Named):
    slug = m.SlugField(unique=True)


class Collection(Named):
    slug = m.SlugField(unique=True)
    starts = m.DateTimeField(default=timezone.now)
    ends = m.DateTimeField(null=True, blank=True)


class Page(Named):
    slug = m.SlugField(unique=True)
    body = m.TextField()
    body_en = m.TextField()


class Product(Named):
    slug = m.SlugField(unique=True)
    category = m.ForeignKey(Category, on_delete=m.PROTECT)
    collection = m.ForeignKey(Collection, on_delete=m.SET_NULL, null=True, blank=True)
    description = m.TextField()
    description_en = m.TextField()
    material = m.CharField(max_length=80)
    image = m.CharField(max_length=250, blank=True)
    photo = m.ImageField(upload_to="catalog/", blank=True)
    published = m.BooleanField(default=False, db_index=True)
    featured = m.BooleanField(default=False)
    gallery = m.JSONField(default=list, blank=True)
    components = m.ManyToManyField("Variant", blank=True, related_name="bundles")


class Variant(m.Model):
    product = m.ForeignKey(Product, related_name="variants", on_delete=m.PROTECT)
    sku = m.CharField(max_length=60, unique=True)
    size = m.CharField(max_length=40)
    color = m.CharField(max_length=40, default="Gold")
    price = m.PositiveIntegerField(validators=[MinValueValidator(1)])
    stock = m.PositiveIntegerField()
    active = m.BooleanField(default=True)

    def __str__(self):
        return self.sku


class Governorate(Named):
    fee = m.PositiveIntegerField()
    days = m.PositiveSmallIntegerField(default=3)


class Area(Named):
    governorate = m.ForeignKey(Governorate, on_delete=m.CASCADE, related_name="areas")
    courier_id = m.CharField(max_length=60, blank=True)


class Card(Named):
    price = m.PositiveIntegerField(default=0)
    stock = m.PositiveIntegerField(blank=True, null=True)


class Gift(Named):
    stock = m.PositiveIntegerField(blank=True, null=True)
    price = m.PositiveIntegerField()
    capacity = m.PositiveSmallIntegerField(default=5)


class Customer(m.Model):
    phone = m.CharField(max_length=16, unique=True)
    name = m.CharField(max_length=80, blank=True)
    marketing = m.BooleanField(default=False)

    def __str__(self):
        return self.phone


class BlockedPhone(m.Model):
    phone = m.CharField(max_length=16, unique=True)
    reason = m.CharField(max_length=120)


class Address(m.Model):
    customer = m.ForeignKey(Customer, on_delete=m.CASCADE)
    data = m.JSONField()


class Coupon(m.Model):
    referrer = m.ForeignKey(
        Customer, null=True, blank=True, on_delete=m.CASCADE, related_name="referrals"
    )
    code = m.CharField(max_length=32, unique=True)
    percent = m.PositiveSmallIntegerField(
        default=10, validators=[MaxValueValidator(100)]
    )
    minimum = m.PositiveIntegerField(default=0)
    remaining = m.PositiveIntegerField(default=100)
    ends = m.DateTimeField(blank=True, null=True)
    owner = m.ForeignKey(Customer, null=True, blank=True, on_delete=m.CASCADE)


class Cart(m.Model):
    updated = m.DateTimeField(auto_now=True)
    items = m.JSONField(default=dict, blank=True)
    coupon = m.CharField(max_length=32, blank=True)
    gift = m.ForeignKey(Gift, null=True, on_delete=m.SET_NULL)
    card = m.ForeignKey(Card, null=True, on_delete=m.SET_NULL)
    message = m.CharField(max_length=250, blank=True)
    customer = m.ForeignKey(Customer, null=True, on_delete=m.SET_NULL)
    recovered = m.BooleanField(default=False)


class Order(m.Model):
    number = m.CharField(max_length=16, default=number, unique=True)
    key = m.UUIDField(unique=True)
    fingerprint = m.CharField(max_length=64)
    cart = m.ForeignKey(Cart, on_delete=m.PROTECT)
    customer = m.ForeignKey(Customer, on_delete=m.PROTECT)
    name = m.CharField(max_length=80)
    address = m.JSONField()
    items = m.JSONField()
    reserved = m.JSONField()
    totals = m.JSONField()
    total = m.PositiveIntegerField()
    coupon = m.ForeignKey(Coupon, on_delete=m.PROTECT, null=True)
    gift = m.JSONField(default=dict)
    notes = m.CharField(max_length=255, blank=True)
    method = m.CharField(max_length=32)
    status = m.CharField(max_length=32, db_index=True)
    analytics_consent = m.BooleanField(default=False)
    paid = m.BooleanField(default=False)
    awb = m.FileField(upload_to="awb/", blank=True)
    attention = m.BooleanField(default=False)
    timeline = m.JSONField(default=list)
    created = m.DateTimeField(auto_now_add=True)
    tracking = m.CharField(max_length=80, blank=True)
    courier = m.CharField(max_length=60, default="manual")
    proof = m.FileField(upload_to="proofs/", blank=True)
    reference = m.CharField(max_length=64, blank=True)

    def __str__(self):
        return self.number


class ReturnRequest(m.Model):
    order = m.OneToOneField(Order, on_delete=m.PROTECT)
    reason = m.CharField(max_length=250)
    exchange = m.BooleanField(default=False)
    state = m.CharField(
        max_length=20,
        default="open",
        choices=[(x, x) for x in ["open", "approved", "rejected", "completed"]],
    )


class Wishlist(m.Model):
    customer = m.ForeignKey(Customer, on_delete=m.CASCADE)
    product = m.ForeignKey(Product, on_delete=m.CASCADE)

    class Meta:
        unique_together = ("customer", "product")


class Alert(m.Model):
    customer = m.ForeignKey(Customer, on_delete=m.CASCADE)
    variant = m.ForeignKey(Variant, on_delete=m.CASCADE)

    class Meta:
        unique_together = ("customer", "variant")


class Review(m.Model):
    order = m.ForeignKey(Order, on_delete=m.PROTECT)
    product = m.ForeignKey(Product, on_delete=m.CASCADE)
    rating = m.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    text = m.CharField(max_length=800)
    photo = m.ImageField(upload_to="reviews/", blank=True)
    approved = m.BooleanField(default=False)

    class Meta:
        unique_together = ("order", "product")


class Event(m.Model):
    key = m.CharField(max_length=180, unique=True)
    created = m.DateTimeField(auto_now_add=True)
    payload = m.JSONField(default=dict)
    state = m.CharField(max_length=16, default="pending")
