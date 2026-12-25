#!/usr/bin/env bash
# Installs or updates another client's shop beside the main one on the same VPS (deploy/neighbour@.service) to a pushed
# commit. Run as root, not at the same time as deploy/update.sh. The main shop is only read (its git and GitHub token).
#   code from /srv/shop's git → exact dependencies → the build compiled on GitHub (artifact next-<client>-<commit>, never
#   compiled here: one core) → the pages rendered from a migrated copy of the database → stop → backup → migrations →
#   swap → start → check; a shop that doesn't answer gets its previous build and database back.
# Before the first run: /srv/<client>/shop.env (CLIENT, PORT, DATABASE_URL=file:/srv/<client>/data/shop.db, FILES_DIR,
# NEXT_PUBLIC_SERVER_URL, PAYLOAD_SECRET…) and /srv/<client>/data (shop.db, public/media). See deploy/README.md.
# Usage: deploy/neighbour-update.sh <client> <commit>
set -euo pipefail

NAME="${1:?Usage: deploy/neighbour-update.sh <client> <commit>}"
[[ "$NAME" =~ ^[a-z][a-z0-9-]*$ ]] && [ "$NAME" != shop ] && [ "$NAME" != demo ] || { echo "Bad name: $NAME"; exit 1; }
SHA="$(sudo -u shop git -C /srv/shop rev-parse --verify "${2:?Usage: deploy/neighbour-update.sh <client> <commit>}^{commit}")"
APP="/srv/$NAME"
BACKUPS="/srv/$NAME-backups"
[ -f "$APP/shop.env" ] && [ -f "$APP/data/shop.db" ] || { echo "No $APP/shop.env or $APP/data/shop.db"; exit 1; }
id "$NAME" > /dev/null 2>&1 || useradd --system --home-dir "$APP" --shell /usr/sbin/nologin "$NAME"
# Sticky: the shop's user works in the folder but can't replace root's settings
chown "root:$NAME" "$APP" && chmod 1775 "$APP"
[ ! -L "$APP/shop.env" ] || { echo "$APP/shop.env is a link"; exit 1; }
chown "root:$NAME" "$APP/shop.env" && chmod 640 "$APP/shop.env"
chown -R "$NAME:$NAME" "$APP/data" && chmod 700 "$APP/data"
install -d -o "$NAME" -g "$NAME" -m 700 "$BACKUPS"
KIT="$(mktemp -d)"
trap 'rm -rf -- "$KIT"' EXIT
chmod 755 "$KIT"
install -d -o shop "$KIT/build"
sudo -u shop git -C /srv/shop show "$SHA:deploy/fetch-build.sh" > "$KIT/fetch-build.sh"
sudo -u shop git -C /srv/shop show "$SHA:deploy/neighbour@.service" > "$KIT/neighbour@.service"
PORT="$(sed -n 's/^PORT=//p' "$APP/shop.env" | tail -n1)"
[ -n "$PORT" ] || { echo "No PORT in shop.env"; exit 1; }

# Runs as the shop's user with its settings; the later assignments win over shop.env
as_shop() {
  sudo -u "$NAME" nice -n 15 env HOME="$APP" CI=1 bash -c \
    'set -euo pipefail; cd "$1"; set -a; . ./shop.env; set +a; shift; exec env "$@"' _ "$APP" "$@"
}

echo "1/6 Code ${SHA:0:8}"
as_shop rm -rf src scripts clients patches deploy
sudo -u shop git -C /srv/shop archive "$SHA" | sudo -u "$NAME" tar -x --no-same-permissions -C "$APP"

echo "2/6 Dependencies"
as_shop pnpm install --frozen-lockfile
as_shop node scripts/theme-link.mjs

echo "3/6 The build from GitHub"
sudo -u shop env APP_DIR=/srv/shop BUILD_CLIENT="$NAME" OUT_DIR="$KIT/build" PKG_DIR="$APP" bash "$KIT/fetch-build.sh" "$SHA"
rm -rf "$APP/.next-build"
mv "$KIT/build/.next-build" "$APP/.next-build"
chown -R "$NAME:$NAME" "$APP/.next-build"

echo "4/6 Pages from a migrated copy of the database"
COPY="$APP/data/build.db"
rm -f "$COPY" "$COPY-shm" "$COPY-wal"
as_shop sqlite3 "$APP/data/shop.db" ".backup '$COPY'"
as_shop DATABASE_URL="file:$COPY" JOBS_OFF=1 pnpm migrate
as_shop DATABASE_URL="file:$COPY" JOBS_OFF=1 NEXT_DIST_DIR=.next-build \
  NODE_OPTIONS="--no-deprecation --max-old-space-size=1800" node node_modules/next/dist/bin/next build --experimental-build-mode=generate
rm -f "$COPY" "$COPY-shm" "$COPY-wal"

echo "5/6 Backup, migrations, swap"
install -m 644 "$KIT/neighbour@.service" /etc/systemd/system/
systemctl daemon-reload
systemctl stop "neighbour@$NAME" 2> /dev/null || true
BACKUP="$(as_shop APP_DIR="$APP/data" DB_FILE="$APP/data/shop.db" BACKUP_DIR="$BACKUPS" bash deploy/backup.sh | sed -n 's/^Backup: //p')"
put_back() {
  echo "!! $1"
  systemctl stop "neighbour@$NAME" || true
  rm -f "$APP/data/shop.db-shm" "$APP/data/shop.db-wal"
  install -o "$NAME" -g "$NAME" -m 600 "$BACKUP/shop.db" "$APP/data/shop.db"
  if [ -d "$APP/.next-prev" ]; then
    rm -rf "$APP/.next" && mv "$APP/.next-prev" "$APP/.next"
    systemctl start "neighbour@$NAME"
    echo "   The previous build and database are back; the code folder is already ${SHA:0:8}: run the update again"
  fi
  exit 1
}
rm -rf "$APP/.next-prev"
if [ -d "$APP/.next" ]; then mv "$APP/.next" "$APP/.next-prev"; fi
mv "$APP/.next-build" "$APP/.next"
as_shop JOBS_OFF=1 pnpm migrate || put_back "A migration failed"
systemctl enable --now "neighbour@$NAME"

echo "6/6 Check"
for _ in $(seq 1 40); do
  if [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://127.0.0.1:$PORT/" || true)" = 200 ]; then
    echo "$NAME runs on 127.0.0.1:$PORT (${SHA:0:8})"
    exit 0
  fi
  sleep 3
done
put_back "The shop doesn't answer: journalctl -u neighbour@$NAME"
