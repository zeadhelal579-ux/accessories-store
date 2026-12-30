# Idempotent, fictional demo catalog. Never replenish existing inventory.
from django.core.management.base import BaseCommand
from django.db import transaction

from store import models as m


class Command(BaseCommand):
    @transaction.atomic
    def handle(self, **kwargs):
        m.StoreSettings.objects.get_or_create(pk=1)
        from .bootstrap import provision_roles

        provision_roles()
        cats = []
        for slug, name in zip(
            ["necklaces", "earrings", "rings", "bracelets"],
            ["سلاسل", "أقراط", "خواتم", "أساور"],
        ):
            cats.append(
                m.Category.objects.get_or_create(
                    slug=slug, defaults={"name": name, "en": slug.title()}
                )[0]
            )
        rows = [
            ("سلسلة شمس", "Sun Pendant", 0, 690),
            ("أقراط هالة", "Halo Hoops", 1, 490),
            ("خاتم موج", "Wave Ring", 2, 390),
            ("إسورة لؤلؤة", "Pearl Chain", 3, 560),
            ("عقد لُجين", "Lujain Pearls", 0, 850),
            ("أقراط ندى", "Dew Drops", 1, 450),
            ("خاتم زمرد", "Emerald Ring", 2, 590),
            ("إسورة نور", "Noor Cuff", 3, 620),
            ("سلسلة هلال", "Crescent Pendant", 0, 540),
        ]
        for i, (name, en, cat, price) in enumerate(rows):
            pearl = i in [3, 4, 5]
            collection = m.Collection.objects.get_or_create(
                slug="pearl" if pearl else "gold",
                defaults={
                    "name": "لؤلؤ" if pearl else "ذهبي",
                    "en": "Pearl" if pearl else "Golden",
                },
            )[0]
            p, _ = m.Product.objects.get_or_create(
                slug=en.lower().replace(" ", "-"),
                defaults=dict(
                    category=cats[cat],
                    collection=collection,
                    name=name,
                    en=en,
                    image=f"/{i}.webp",
                    material="316L",
                    description="ستانلس ستيل مطلي بالذهب، بتشطيب لامع. احفظي القطعة في علبتها بعيدًا عن العطور والرطوبة.",
                    description_en="Gold-plated stainless steel with a polished finish. Store in its box away from perfume and moisture.",
                    featured=i < 4,
                    published=True,
                ),
            )
            for j, size in enumerate(
                [["40 cm", "45 cm"], ["2 cm"], ["6", "7", "8"], ["17 cm", "19 cm"]][cat]
            ):
                m.Variant.objects.get_or_create(
                    sku=f"LM-{i}-{j}",
                    defaults=dict(product=p, price=price * 100, size=size, stock=15),
                )
        for n, en, price, capacity in [
            ("علبة ساتان", "Satin box", 6500, 3),
            ("صندوق مخملي", "Velvet box", 9500, 8),
        ]:
            m.Gift.objects.get_or_create(
                name=n, defaults=dict(en=en, price=price, capacity=capacity)
            )
        m.Card.objects.get_or_create(
            name="كل سنة وإنتِ طيبة", defaults={"en": "Happy birthday", "price": 1500}
        )
        m.Card.objects.get_or_create(
            name="بكل حب", defaults={"en": "With love", "price": 1000}
        )
        m.Coupon.objects.get_or_create(code="LUMA10")
        ar = "القاهرة|الجيزة|الإسكندرية|القليوبية|الشرقية|الدقهلية|البحيرة|الغربية|المنوفية|كفر الشيخ|دمياط|بورسعيد|الإسماعيلية|السويس|الفيوم|بني سويف|المنيا|أسيوط|سوهاج|قنا|الأقصر|أسوان|البحر الأحمر|مطروح|الوادي الجديد|شمال سيناء|جنوب سيناء"
        en = "Cairo|Giza|Alexandria|Qalyubia|Sharqia|Dakahlia|Beheira|Gharbia|Monufia|Kafr El Sheikh|Damietta|Port Said|Ismailia|Suez|Fayoum|Beni Suef|Minya|Asyut|Sohag|Qena|Luxor|Aswan|Red Sea|Matrouh|New Valley|North Sinai|South Sinai"
        for i, (a, b) in enumerate(zip(ar.split("|"), en.split("|"))):
            gov, _ = m.Governorate.objects.get_or_create(
                name=a,
                defaults=dict(
                    en=b,
                    fee=5000 if i < 2 else 7000 if i < 14 else 9500,
                    days=2 if i < 2 else 4,
                ),
            )
            areas = [
                [
                    ("مدينة نصر", "Nasr City"),
                    ("المعادي", "Maadi"),
                    ("التجمع الخامس", "New Cairo"),
                ],
                [("الدقي", "Dokki"), ("الشيخ زايد", "Sheikh Zayed")],
                [("سموحة", "Smouha")],
            ]
            for n, e in (areas[i] if i < 3 else []) + [
                (
                    "أخرى — اكتبي المنطقة في العنوان",
                    "Other — include district in address",
                )
            ]:
                m.Area.objects.get_or_create(
                    governorate=gov, name=n, defaults=dict(en=e)
                )
        for slug, n, e, b, t in [
            (
                "shipping",
                "الشحن والتوصيل",
                "Shipping",
                "بنوصّل لكل محافظات مصر خلال يومين إلى أربعة أيام عمل من تأكيد الطلب. تكلفة الشحن بتظهر قبل تأكيد الطلب.",
                "Delivery across Egypt takes 2–4 business days after confirmation. Shipping is shown before checkout.",
            ),
            (
                "returns",
                "الاستبدال والاسترجاع",
                "Returns",
                "من حسابك، اختاري الطلب خلال ١٤ يوم من الاستلام وسجّلي سبب الاسترجاع أو الاستبدال. احتفظي بالقطعة والتغليف الأصلي.",
                "Open your order within 14 days of delivery to request a return or exchange. Keep the original packaging.",
            ),
            (
                "privacy",
                "الخصوصية",
                "Privacy",
                "بنستخدم بياناتك لتجهيز الطلب وتوصيله. رسائل العروض اختيارية وتقدري تلغيها من حسابك.",
                "We use your details to fulfill orders. You can opt out of offers from your profile.",
            ),
            (
                "size",
                "دليل المقاسات",
                "Size guide",
                "قيسي القطر الداخلي لخاتم مناسب. مقاس 6 يساوي 16.5 مم، و7 يساوي 17.3 مم، و8 يساوي 18.1 مم. أطوال السلاسل والأساور بالسنتيمتر.",
                "Measure the inside diameter of a ring. Size 6 is 16.5 mm, 7 is 17.3 mm and 8 is 18.1 mm. Chain lengths are in cm.",
            ),
        ]:
            m.Page.objects.get_or_create(
                slug=slug, defaults=dict(name=n, en=e, body=b, body_en=t)
            )
