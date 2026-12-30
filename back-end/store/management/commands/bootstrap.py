from django.contrib.auth.models import Group, Permission

# Empty production store, never install demo orders or sample policies.
from django.core.management.base import BaseCommand

from store.models import StoreSettings


class Command(BaseCommand):
    def handle(self, **kwargs):
        provision_roles()
        StoreSettings.objects.get_or_create(pk=1, defaults={"cod": False})


def provision_roles():
    for group, names in [
        ("Operator", "order returnrequest blockedphone variant customer"),
        ("Content", "product variant collection category review page gift card"),
    ]:
        role, _ = Group.objects.get_or_create(name=group)
        role.permissions.add(
            *Permission.objects.filter(
                content_type__app_label="store",
                content_type__model__in=names.split(),
            ).exclude(codename__startswith="delete")
        )
