# Provision a TOTP device locally in an interactive operator terminal.
import sys

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django_otp.plugins.otp_totp.models import TOTPDevice


class Command(BaseCommand):
    def add_arguments(self, parser):
        parser.add_argument("username")

    def handle(self, username, **kwargs):
        if not sys.stdout.isatty():
            raise CommandError("Interactive terminal required")
        user = get_user_model().objects.get(username=username, is_staff=True)
        device = TOTPDevice(user=user, name="Authenticator")
        self.stdout.write(
            "Enter this private setup key in your authenticator. Do not share it."
        )
        import base64

        self.stdout.write(base64.b32encode(device.bin_key).decode())
        device.confirmed = False
        device.save()
        if not device.verify_token(input("Code: ")):
            device.delete()
            raise CommandError("Invalid code")
        device.confirmed = True
        device.save()
