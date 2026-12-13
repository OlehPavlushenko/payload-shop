#!/usr/bin/env bash
# Updates a shop on its VPS to a released version without leaving it broken:
#   backup → fetch the tag → install exact dependencies → build into .next-build (the running shop keeps its .next;
#   compiled on GitHub Actions when deploy/fetch-build.sh finds that build, then only the data pages render here;
#   on SQLite the pages render from a copy of the database with the new migrations, so new code never meets old columns)
#   → apply the database migrations → swap .next-build in (the old build stays as .next-prev) → restart → check that
#   the shop answers (the resized pictures move into the new build; scripts/warm.mjs then renders the pages and
#   encodes the pictures in the background). A failed build or migration puts the previous code back and leaves the running shop as it
#   was; a shop that doesn't answer after the restart is rolled back by deploy/rollback.sh.
# Usage: deploy/update.sh v1.4.0. Needs: git, pnpm, curl, deploy/backup.sh, deploy/rollback.sh; the service from
# deploy/shop.service (systemd) or deploy/ecosystem.config.cjs (pm2) — set RESTART accordingly. HEALTH_URL is the
# address checked after the restart (default http://127.0.0.1:3000/).
set -euo pipefail

TAG="${1:?Usage: deploy/update.sh <tag, e.g. v1.4.0>}"
APP_DIR="${APP_DIR:-/srv/shop}"
RESTART="${RESTART:-sudo systemctl restart shop}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:3000/}"

cd "$APP_DIR"
PREV="$(git rev-parse HEAD)"
PREV_NAME="$(git describe --tags --exact-match 2>/dev/null || echo "$PREV")"

# Back to the code we had (the running shop never stopped): used when the build or a migration fails
put_code_back() {
  echo "!! $1 — returning the code to $PREV_NAME; the shop keeps running the old version"
  git checkout --quiet "$PREV"
  pnpm install --frozen-lockfile
  rm -rf .next-build
}

echo "1/7 Backup"
BACKUP_LINE="$(APP_DIR="$APP_DIR" "$APP_DIR/deploy/backup.sh" | tail -n1)"
echo "$BACKUP_LINE"

echo "2/7 Code $TAG (was $PREV_NAME)"
git fetch --tags --quiet
git checkout --quiet "$TAG"

echo "3/7 Dependencies"
pnpm install --frozen-lockfile

echo "4/7 Build into .next-build (CLIENT from .env: its modules and own components, scripts/theme-link.mjs)"
rm -rf .next-build
# Compiled on GitHub (deploy/fetch-build.sh) → only the pages from the shop's data are rendered here; else all of it
if "$APP_DIR/deploy/fetch-build.sh" "$(git rev-parse HEAD)"; then
  BUILD_MODE=(--experimental-build-mode=generate)
else
  BUILD_MODE=()
fi
# The build renders pages from the database, and the new code may already read new columns: on SQLite it renders
# from a copy with the new migrations applied (the live database changes only in step 5, after a good build)
DB_URL="$(grep -E '^DATABASE_URL=' .env 2>/dev/null | tail -n1 | cut -d= -f2- | tr -d '"'"'"'"' || true)"
BUILD_DB=()
COPY=""
if [[ "$DB_URL" == file:* ]]; then
  COPY="$APP_DIR/.build-db.sqlite"
  rm -f "$COPY" "$COPY-shm" "$COPY-wal"
  node -e 'new (require("node:sqlite").DatabaseSync)(process.argv[1], { readOnly: true }).exec("VACUUM INTO \x27" + process.argv[2] + "\x27")' \
    "${DB_URL#file:}" "$COPY"
  if ! DATABASE_URL="file:$COPY" JOBS_OFF=1 pnpm migrate > /tmp/shop-build-db.log 2>&1; then
    rm -f "$COPY" "$COPY-shm" "$COPY-wal"
    put_code_back "The new migrations failed on a copy of the database (log: /tmp/shop-build-db.log)"
    exit 1
  fi
  BUILD_DB=(env DATABASE_URL="file:$COPY" JOBS_OFF=1)
fi
if ! "${BUILD_DB[@]}" env NEXT_DIST_DIR=.next-build pnpm build "${BUILD_MODE[@]}"; then
  [ -n "$COPY" ] && rm -f "$COPY" "$COPY-shm" "$COPY-wal"
  put_code_back "The build failed"
  exit 1
fi
[ -n "$COPY" ] && rm -f "$COPY" "$COPY-shm" "$COPY-wal"

echo "5/7 Database migrations"
if ! pnpm migrate; then
  put_code_back "A migration failed"
  echo "   If the database was changed half-way, restore it from the backup above (deploy/README.md, «Відкат»)."
  exit 1
fi

echo "6/7 Swap the build in and restart"
rm -rf .next-prev
if [ -d .next ]; then mv .next .next-prev; fi
mv .next-build .next
echo "$PREV" > .next-prev-commit
# Keep the optimizer's resized pictures (hard links, no extra space): a new build would re-encode every one
if [ -d .next-prev/cache/images ]; then mkdir -p .next/cache && cp -al .next-prev/cache/images .next/cache/; fi
if [ "$RESTART" = ":" ]; then
  # Restart left to the caller (this VPS: the shop user has no sudo). Nothing more here: until the restart the OLD
  # process serves the new files (errors) and writes its old renders into .next/server/route-cache, so a health check
  # or warm-up now would test and cache the old code. The caller, as root, right away:
  #   systemctl stop shop && rm -rf $APP_DIR/.next/server/route-cache && systemctl start shop, then the health check
  #   and node scripts/warm.mjs (deploy/README.md)
  echo "Swapped to $TAG — restart the shop now (stop, rm -rf .next/server/route-cache, start), then warm it up"
  exit 0
fi
# Pages the old process cached must not outlive it (Next 16 keeps runtime renders in .next/server/route-cache)
rm -rf .next/server/route-cache
bash -c "$RESTART"

echo "7/7 Check that the shop answers ($HEALTH_URL)"
for i in $(seq 1 30); do
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$HEALTH_URL" || true)"
  if [ "$code" = "200" ]; then
    echo "Updated to $TAG"
    # Render the pages and encode the pictures now, not on the first buyers' visits (log: /tmp/shop-warm.log)
    nohup node scripts/warm.mjs "${HEALTH_URL%/}" > /tmp/shop-warm.log 2>&1 &
    exit 0
  fi
  sleep 3
done

echo "!! The shop doesn't answer after the update (last answer: ${code:-none}) — rolling back"
APP_DIR="$APP_DIR" RESTART="$RESTART" "$APP_DIR/deploy/rollback.sh"
echo "   The database is already migrated to $TAG. Usually the old version works with it; if not, restore the"
echo "   backup above (deploy/README.md, «Відкат»)."
exit 1
