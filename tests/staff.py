# Run only against the disposable Compose database with the django shell.
import secrets
from django.contrib.auth import get_user_model
from django.db import transaction
from django.test import Client
from django_otp.oath import totp
from django_otp.plugins.otp_totp.models import TOTPDevice
from django.conf import settings

assert settings.STAFF_OTP and 'localhost' in settings.ALLOWED_HOSTS
with transaction.atomic():
    name = 'local-audit-' + secrets.token_hex(6)
    password = secrets.token_urlsafe(32)
    user = get_user_model().objects.create_superuser(name, password=password)
    device = TOTPDevice.objects.create(user=user, name='audit')
    client = Client(HTTP_HOST='localhost')
    form = dict(username=name, password=password, next='/admin/')
    first = client.post('/admin/login/',form,secure=True)
    assert first.status_code == 200 and b'name="otp_token"' in first.content
    assert client.get('/admin/',secure=True).status_code==302
    form.update(otp_device=device.persistent_id,otp_token=str(totp(device.bin_key)).zfill(6))
    second=client.post('/admin/login/',form,secure=True)
    assert second.status_code==302
    for path in ['/admin/','/admin/store/order/','/admin/reports/']:
        assert client.get(path,secure=True).status_code==200,path
    transaction.set_rollback(True)
print('Isolated staff login, TOTP and dashboard checks passed')
