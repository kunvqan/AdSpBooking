#!/usr/bin/env bash
set -euo pipefail

# Restore a .sql.gz backup created by deploy/backup-mysql.sh.
# By default restores into a temporary verification database (<MYSQL_DATABASE>_restore_test)
# so recovery can be tested safely without overwriting live data.
#
# Usage:
#   ./deploy/restore-mysql.sh /srv/adspbooking/backups/adspbooking_YYYYMMDD_HHMMSS.sql.gz [target_db]

if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup.sql.gz> [target_database]" >&2
  exit 1
fi

BACKUP_FILE="$1"
if [ ! -f "$BACKUP_FILE" ]; then
  echo "Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi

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

TARGET_DB="${2:-${MYSQL_DATABASE}_restore_test}"

echo "[$(date -Iseconds)] Verifying archive integrity: $BACKUP_FILE"
gzip -t "$BACKUP_FILE"

echo "[$(date -Iseconds)] Preparing target database: $TARGET_DB"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T mysql \
  sh -c "MYSQL_PWD=\"\$MYSQL_ROOT_PASSWORD\" mysql -uroot -e \"CREATE DATABASE IF NOT EXISTS \\\`${TARGET_DB}\\\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;\""

echo "[$(date -Iseconds)] Restoring into $TARGET_DB..."
gunzip -c "$BACKUP_FILE" \
  | sed -E "s/^USE \`${MYSQL_DATABASE}\`;/USE \`${TARGET_DB}\`;/; s/^CREATE DATABASE .* \`${MYSQL_DATABASE}\`.*//" \
  | docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T mysql \
    sh -c "MYSQL_PWD=\"\$MYSQL_ROOT_PASSWORD\" mysql -uroot \"${TARGET_DB}\""

echo "[$(date -Iseconds)] Verification counts in $TARGET_DB:"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T mysql \
  sh -c "MYSQL_PWD=\"\$MYSQL_ROOT_PASSWORD\" mysql -uroot \"${TARGET_DB}\" -e \"SELECT COUNT(*) AS tables_count FROM information_schema.tables WHERE table_schema='${TARGET_DB}'; SELECT (SELECT COUNT(*) FROM tai_khoan) AS accounts, (SELECT COUNT(*) FROM cum_san) AS venues, (SELECT COUNT(*) FROM don_dat) AS bookings;\""

echo "[$(date -Iseconds)] Restore verification completed for $TARGET_DB."
