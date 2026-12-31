#!/usr/bin/env bash
# Test de restauration dans une base jetable : ./restore.sh backups/app-AAAA-MM-JJ-HHMM.enc
set -euo pipefail
cd "$(dirname "$0")"
file=$(realpath "$1")
set -a; . ./.env; set +a
docker compose exec -T app-db sh -c 'dropdb -U gnakryid --if-exists restore_test && createdb -U gnakryid restore_test'
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSPHRASE -in "$file" | docker compose exec -T app-db pg_restore -U gnakryid -d restore_test --no-owner
docker compose exec -T app-db psql -U gnakryid -d restore_test -c "SELECT count(*) AS tables FROM information_schema.tables WHERE table_schema='public'"
