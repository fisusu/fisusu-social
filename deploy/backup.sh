#!/usr/bin/env bash
# Nightly backup: the database, the bot's memory, the sign-ups file, and the WhatsApp pairing.
# Keeps 14 days locally and, if GCS_BACKUP_BUCKET is set, copies to a bucket too.
#   Add to cron on the VM (crontab -e as fisusu):   15 2 * * *  /opt/fisusu/fisusu-social/deploy/backup.sh
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"
OUT="${BACKUP_DIR:-/var/backups/fisusu}"; STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$OUT"; umask 077

docker compose --env-file .env exec -T db pg_dump -U fisusu fisusu | gzip > "$OUT/db-$STAMP.sql.gz"
for vol in bot_data web_data waha_sessions; do
  docker run --rm -v "fisusu_${vol}:/v:ro" -v "$OUT:/out" alpine tar czf "/out/${vol}-$STAMP.tgz" -C /v .
done
find "$OUT" -type f -mtime +14 -delete

if [ -n "${GCS_BACKUP_BUCKET:-}" ]; then
  gcloud storage cp "$OUT"/*-"$STAMP".* "gs://${GCS_BACKUP_BUCKET}/$STAMP/"
fi
echo "Backup $STAMP written to $OUT"
