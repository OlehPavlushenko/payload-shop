#!/usr/bin/env bash
# Nightly backup of a shop on its VPS: a consistent copy of the SQLite database (sqlite3 .backup works while the
# shop is running) and tars of the uploads (public/media, review-photos), into $BACKUP_DIR/<date>/; keeps the last 14.
# Run from cron (see deploy/README.md) or by hand; used by deploy/update.sh before every update.
# Needs: sqlite3, tar. Settings: APP_DIR (the shop folder), BACKUP_DIR, KEEP.
set -euo pipefail

APP_DIR="${APP_DIR:-/srv/shop}"
BACKUP_DIR="${BACKUP_DIR:-/srv/backups}"
KEEP="${KEEP:-14}"

# The database file from .env (DATABASE_URL=file:./payload-shop.db or an absolute path)
db_url="$(grep -E '^DATABASE_URL=' "$APP_DIR/.env" | head -n1 | cut -d= -f2- | tr -d '"')"
db_path="${db_url#file:}"
case "$db_path" in
  /*) ;;
  *) db_path="$APP_DIR/${db_path#./}" ;;
esac

stamp="$(date +%Y-%m-%d_%H%M%S)"
target="$BACKUP_DIR/$stamp"
mkdir -p "$target"

sqlite3 "$db_path" ".backup '$target/shop.db'"
if [ -d "$APP_DIR/public/media" ]; then
  tar -czf "$target/media.tar.gz" -C "$APP_DIR/public" media
fi
# Buyers' review photos (collections/ReviewPhotos: staticDir review-photos, outside public/)
if [ -d "$APP_DIR/review-photos" ]; then
  tar -czf "$target/review-photos.tar.gz" -C "$APP_DIR" review-photos
fi
echo "Backup: $target"

# Keep the newest $KEEP backups
mapfile -t old < <(find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d | sort -r | tail -n +"$((KEEP + 1))")
for dir in "${old[@]}"; do
  rm -rf -- "$dir"
done
