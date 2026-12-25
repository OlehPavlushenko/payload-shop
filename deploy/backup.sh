#!/usr/bin/env bash
# Nightly backup of a shop on its VPS: a consistent copy of the SQLite database (sqlite3 .backup works while the
# shop is running) and tars of the uploads (public/media, review-photos), into $BACKUP_DIR/<date>/. The copy is made
# in <date>.partial, checked (the database opens and is whole, the archives read to the end) and only then named.
# Kept: the newest copy of each of the last $KEEP days that have one, plus the newest $KEEP_LAST of any day — several
# updates in one evening must not push the earlier days out. Only folders named like a date are ever deleted.
# Run from cron (see deploy/README.md) or by hand; used by deploy/update.sh before every update.
# Needs: sqlite3, tar. Settings: APP_DIR (the shop folder), BACKUP_DIR, KEEP (days), KEEP_LAST (copies), DB_FILE (the
# database itself, for a shop without .env: deploy/neighbour@.service keeps its settings in shop.env).
# Test: tests/int/backup.int.spec.ts.
set -euo pipefail
# Buyers' names, phones and orders: only the shop's own user may read the copies
umask 077

APP_DIR="${APP_DIR:-/srv/shop}"
BACKUP_DIR="${BACKUP_DIR:-/srv/backups}"
KEEP="${KEEP:-14}"
KEEP_LAST="${KEEP_LAST:-5}"

# The database file from .env (DATABASE_URL=file:./payload-shop.db or an absolute path)
db_path="${DB_FILE:-}"
if [ -z "$db_path" ]; then
  db_url="$(grep -E '^DATABASE_URL=' "$APP_DIR/.env" | head -n1 | cut -d= -f2- | tr -d '"')"
  db_path="${db_url#file:}"
fi
case "$db_path" in
  /*) ;;
  *) db_path="$APP_DIR/${db_path#./}" ;;
esac

stamp="$(date +%Y-%m-%d_%H%M%S)"
target="$BACKUP_DIR/$stamp"
work="$target.partial"
mkdir -p "$work"
# A copy that failed half-way must not look like a good one
trap 'rm -rf -- "$work"' EXIT

sqlite3 "$db_path" ".backup '$work/shop.db'"
check="$(sqlite3 "$work/shop.db" 'PRAGMA quick_check;')"
if [ "$check" != "ok" ]; then
  echo "!! Backup failed: the copied database is damaged: $check" >&2
  exit 1
fi
if [ -d "$APP_DIR/public/media" ]; then
  tar -czf "$work/media.tar.gz" -C "$APP_DIR/public" media
  tar -tzf "$work/media.tar.gz" > /dev/null
fi
# Buyers' review photos (collections/ReviewPhotos: staticDir review-photos, outside public/)
if [ -d "$APP_DIR/review-photos" ]; then
  tar -czf "$work/review-photos.tar.gz" -C "$APP_DIR" review-photos
  tar -tzf "$work/review-photos.tar.gz" > /dev/null
fi
mv "$work" "$target"

# Newest first; a copy stays while it is among the newest $KEEP_LAST or is the newest of one of the last $KEEP days
n=0
days=0
last_day=""
while IFS= read -r name; do
  n=$((n + 1))
  day="${name%%_*}"
  first_of_day=0
  if [ "$day" != "$last_day" ]; then
    first_of_day=1
    days=$((days + 1))
    last_day="$day"
  fi
  if [ "$n" -le "$KEEP_LAST" ] || { [ "$first_of_day" = 1 ] && [ "$days" -le "$KEEP" ]; }; then
    continue
  fi
  rm -rf -- "${BACKUP_DIR:?}/$name"
done < <(
  find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -exec basename {} \; |
    { grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{6}$' || true; } | sort -r
)

# The last line of the output: update.sh shows it
echo "Backup: $target"
