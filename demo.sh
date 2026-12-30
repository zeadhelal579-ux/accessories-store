#!/usr/bin/env bash
# Local development only. Keep the demo off public interfaces.
set -euo pipefail
cd "$(dirname "$0")"
if [[ "${STORE_ENV:-local}" != local || -n "${PGHOST:-}" || -n "${REDIS_URL:-}" || -n "${API_ORIGIN:-}" || -n "${SITE_URL:-}" ]]; then
 echo 'Open a clean shell. This launcher uses a separate local SQLite database.' >&2
 exit 1
fi
for name in ${!PAYMOB_@} ${!WHATSAPP_@} ${!BOSTA_@} ${!R2_@} ${!META_@} ${!TIKTOK_@} GA4_ID CLARITY_ID; do unset "$name"; done
export NEXT_TELEMETRY_DISABLED=1
if [[ ! -x back-end/.venv/bin/python ]]; then
  uv venv --python 3.13 back-end/.venv
fi
uv pip install --python back-end/.venv/bin/python -r back-end/requirements.txt
(
 cd back-end
 .venv/bin/python manage.py migrate --noinput
 .venv/bin/python manage.py seed
)
if [[ "${1:-}" == admin ]]; then
 cd back-end
 exec .venv/bin/python manage.py createsuperuser
fi
export NEXT_PUBLIC_LOCAL_PREVIEW="http://127.0.0.1:9323/account/orders"
(cd front-end && npm ci --prefer-offline --no-audit && npm run build)
(cd front-deploy && npm ci --prefer-offline --no-audit && npm run build)
back-end/.venv/bin/python back-end/manage.py runserver 127.0.0.1:8100 --noreload &
backend=$!
cleanup_store_demo() {
  if [[ -n ${preview_server:-} ]]; then
    kill "$preview_server" 2>/dev/null || true
    wait "$preview_server" 2>/dev/null || true
  fi
  if [[ -n ${storefront:-} ]]; then
    kill "$storefront" 2>/dev/null || true
    wait "$storefront" 2>/dev/null || true
  fi
  kill "$backend" 2>/dev/null || true
  wait "$backend" 2>/dev/null || true
}
trap cleanup_store_demo EXIT
trap 'exit 130' INT TERM
# The storefront requests Django data during the first server render.
for attempt in {1..90}; do
  kill -0 "$backend" 2>/dev/null || { echo 'Django stopped before startup' >&2; exit 1; }
  if back-end/.venv/bin/python -c 'from urllib.request import urlopen; urlopen("http://127.0.0.1:8100/health", timeout=1)' 2>/dev/null; then
    break
  fi
  if (( attempt == 90 )); then echo 'Django health check timed out' >&2; exit 1; fi
  sleep 0.5
done
front-end/node_modules/.bin/next start front-end --hostname 127.0.0.1 --port 3000 &
storefront=$!
front-deploy/node_modules/.bin/next start front-deploy --hostname 127.0.0.1 --port 9323 &
preview_server=$!
wait -n "$backend" "$storefront" "$preview_server"
