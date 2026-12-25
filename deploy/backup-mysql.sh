#!/usr/bin/env bash
set -euo pipefail

# Daily MySQL logical backup for the Docker Compose deployment (deploy/compose.aws.yml).
# Example cron (02:00 daily):
#   0 2 * * * /path/to/AdSpBooking/deploy/backup-mysql.sh >> /var/log/adspbooking-backup.log 2>&1

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$REPO_ROOT/.env.aws}"
COMPOSE_FILE="$REPO_ROOT/deploy/compose.aws.yml"

if [ ! -f "$ENV_FILE" ]; then
  echo "Missing env file: $ENV_FILE" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

BACKUP_DIR="${BACKUP_DIR:-/srv/adspbooking/backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="$BACKUP_DIR/${MYSQL_DATABASE}_${TIMESTAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"

echo "[$(date -Iseconds)] Starting MySQL backup -> $BACKUP_FILE"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T mysql \
  sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump --single-transaction --quick --routines --triggers --databases "$MYSQL_DATABASE" -uroot' \
  | gzip -9 > "$BACKUP_FILE"

gzip -t "$BACKUP_FILE"
FILESIZE="$(du -h "$BACKUP_FILE" | awk '{print $1}')"
echo "[$(date -Iseconds)] Backup verified OK ($FILESIZE): $BACKUP_FILE"

find "$BACKUP_DIR" -type f -name "${MYSQL_DATABASE}_*.sql.gz" -mtime "+${BACKUP_RETENTION_DAYS}" -delete
echo "[$(date -Iseconds)] Pruned backups older than ${BACKUP_RETENTION_DAYS} days."
