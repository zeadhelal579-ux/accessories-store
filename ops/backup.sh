#!/usr/bin/env bash
# Run from the project machine, then copy the restricted archive offsite.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
backup_dir="${BACKUP_DIR:?provide a protected directory outside the project}/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$backup_dir"
docker compose exec -T db pg_dump -U store -Fc store > "$backup_dir/store.dump"
docker compose exec -T db pg_restore --list < "$backup_dir/store.dump" >/dev/null
docker compose exec -T backend tar -czf - -C /app/media . > "$backup_dir/media.tar.gz"
(cd "$backup_dir" && sha256sum store.dump media.tar.gz >SHA256SUMS)
