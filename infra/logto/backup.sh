#!/usr/bin/env bash
# Sauvegarde chiffrée des deux bases et des documents. Restauration : voir restore.sh.
set -euo pipefail
cd "$(dirname "$0")"
set -a; . ./.env; set +a
: "${BACKUP_PASSPHRASE:?Ajoutez BACKUP_PASSPHRASE dans .env}"
out="${BACKUP_DIR:-./backups}"; mkdir -p "$out"; stamp=$(date +%F-%H%M)
enc() { openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_PASSPHRASE -out "$out/$1-$stamp.enc"; }
docker compose exec -T logto-db pg_dump -U "$LOGTO_DB_USER" -Fc "$LOGTO_DB_NAME" | enc logto
docker compose exec -T app-db pg_dump -U gnakryid -Fc gnakryid | enc app
tar -C ../../services/gnakryid -cz storage | enc storage
find "$out" -name '*.enc' -mtime +30 -delete
