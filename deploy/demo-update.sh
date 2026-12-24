#!/usr/bin/env bash
# Installs or updates the public read-only demo (/srv/demo, deploy/demo.service) to a commit the live shop on this VPS
# already has. Run as root, never at the same time as deploy/update.sh (both use /srv/shop/.next-build).
#   code from /srv/shop's git → exact dependencies → the build compiled on GitHub (deploy/fetch-build.sh) with the live
#   address changed to the demo's → the data pages rendered from the made-up database → swap → restart → check.
# The demo's user is the least trusted one here: what runs as root or as the shop comes from /srv/shop's git, never from
# /srv/demo; the code there is unpacked and changed as the demo user; its settings (demo.env) belong to root.
# Before the first run: the source data in /srv/demo/data/live-copy (shop.db, public/media, review-photos: the live shop
# WITHOUT its people and orders) and /srv/demo/demo.env (DEMO_URL, DEMO_PORT=3001, DEMO_DIST=.next, DEMO_HEAP, names).
# Usage: deploy/demo-update.sh <commit>
set -euo pipefail

SHA="$(sudo -u shop git -C /srv/shop rev-parse "${1:?Usage: deploy/demo-update.sh <commit>}")"
APP=/srv/demo
id demo > /dev/null 2>&1 || useradd --system --home-dir "$APP" --shell /usr/sbin/nologin demo
[ -f "$APP/demo.env" ] && [ -f "$APP/data/live-copy/shop.db" ] || { echo "No $APP/demo.env or data/live-copy"; exit 1; }
# Sticky: the demo's user works in the folder but can't replace root's demo.env
chown root:demo "$APP" && chmod 1775 "$APP"
[ ! -L "$APP/demo.env" ] || { echo "$APP/demo.env is a link"; exit 1; }
chown root:root "$APP/demo.env" && chmod 644 "$APP/demo.env"
set -a; . "$APP/demo.env"; set +a
KIT="$(mktemp -d)"
trap 'rm -rf -- "$KIT"' EXIT
chmod 755 "$KIT"
for f in fetch-build.sh demo.service demo-refill.service demo-refill.timer; do
  sudo -u shop git -C /srv/shop show "$SHA:deploy/$f" > "$KIT/$f"
done
LIVE_URL="${LIVE_URL:?LIVE_URL in demo.env: the address the GitHub build was made for}"
as_demo() { (cd "$APP" && nice -n 15 sudo -u demo env HOME="$APP" DEMO_URL="$DEMO_URL" DEMO_PORT="$DEMO_PORT" \
  DEMO_HEAP=1800 SITE_NAME="$SITE_NAME" COMPANY_NAME="$COMPANY_NAME" CLIENT="$CLIENT" CI=1 "$@"); }

echo "1/5 Code ${SHA:0:8}"
# Files deleted in the repository go too: the source folders are laid down afresh
as_demo rm -rf src scripts clients patches
sudo -u shop git -C /srv/shop archive "$SHA" | sudo -u demo tar -x --no-same-permissions -C "$APP"

echo "2/5 Dependencies"
as_demo pnpm install --frozen-lockfile
as_demo node scripts/theme-link.mjs

echo "3/5 The build from GitHub"
sudo -u shop env APP_DIR=/srv/shop bash "$KIT/fetch-build.sh" "$SHA"
rm -rf "$APP/.next-build"
mv /srv/shop/.next-build "$APP/.next-build"
chown -R demo:demo "$APP/.next-build"
as_demo env LIVE_URL="$LIVE_URL" bash -c '
  find .next-build/node_modules -maxdepth 2 -type l 2> /dev/null | while IFS= read -r l; do
    t="$(readlink "$l")"
    case "$t" in /srv/shop/*) ln -sfn "/srv/demo/${t#/srv/shop/}" "$l" ;; esac
  done
  { grep -rlZF "$LIVE_URL" .next-build || true; } | xargs -0 -r sed -i "s#$LIVE_URL#$DEMO_URL#g"
'

echo "4/5 Data and pages"
# Always filled again: the new code may need new columns (fill runs the migrations)
systemctl stop demo demo-refill.timer 2> /dev/null || true
as_demo env DEMO_DIST=.next node scripts/demo-shop.mjs fill --from data/live-copy
as_demo env DEMO_DIST=.next-build node scripts/demo-shop.mjs pages

echo "5/5 Swap and restart"
install -m 644 "$KIT"/demo.service "$KIT"/demo-refill.{service,timer} /etc/systemd/system/
systemctl daemon-reload
rm -rf "$APP/.next"
mv "$APP/.next-build" "$APP/.next"
systemctl enable --now demo demo-refill.timer
for _ in $(seq 1 40); do
  if curl -s --max-time 10 "http://127.0.0.1:$DEMO_PORT/admin/login" | grep shop-guest-login > /dev/null; then
    echo "The demo runs on $DEMO_URL (${SHA:0:8})"
    exit 0
  fi
  sleep 3
done
echo "!! The demo doesn't answer: journalctl -u demo"
systemctl stop demo
exit 1
