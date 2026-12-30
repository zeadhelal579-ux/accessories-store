# Apply a non-secret, versioned brand profile without changing payment credentials.
import json
import re
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from store.models import StoreSettings, modules


class Command(BaseCommand):
    def add_arguments(self, parser):
        parser.add_argument("profile")

    @transaction.atomic
    def handle(self, profile, **kwargs):
        data = json.loads(Path(profile).read_text())
        allowed = {
            "name",
            "accent",
            "headline",
            "headline_en",
            "subtitle",
            "subtitle_en",
            "free_shipping",
            "cod_limit",
            "modules",
        }
        if set(data) - allowed or not re.fullmatch(
            "#[a-fA-F0-9]{6}", data.get("accent", "")
        ):
            raise CommandError("Invalid profile")
        flags = data.get("modules", {})
        if set(flags) - set(modules()) or not all(
            type(x) is bool for x in flags.values()
        ):
            raise CommandError("Invalid module flags")
        store, _ = StoreSettings.objects.get_or_create(pk=1, defaults={"cod": False})
        data["modules"] = {**store.modules, **flags}
        for name, value in data.items():
            setattr(store, name, value)
        store.full_clean()
        store.save()
