#!/usr/bin/env bash
# Updates a shop on its VPS to a released version: backup → fetch the tag → install exact dependencies → apply the
# database migrations → build → restart. Stops at the first error (the running shop keeps working until the
# restart). Usage: deploy/update.sh v1.4.0. Needs: git, pnpm, deploy/backup.sh; the service from
# deploy/shop.service (systemd) or deploy/ecosystem.config.cjs (pm2) — set RESTART accordingly.
set -euo pipefail

TAG="${1:?Usage: deploy/update.sh <tag, e.g. v1.4.0>}"
APP_DIR="${APP_DIR:-/srv/shop}"
RESTART="${RESTART:-sudo systemctl restart shop}"

cd "$APP_DIR"

echo "1/6 Backup"
APP_DIR="$APP_DIR" "$APP_DIR/deploy/backup.sh"

echo "2/6 Code $TAG"
git fetch --tags --quiet
git checkout --quiet "$TAG"

echo "3/6 Dependencies"
pnpm install --frozen-lockfile

echo "4/6 Database migrations"
pnpm migrate

echo "5/6 Build (for CLIENT from .env: its modules and own components, scripts/theme-link.mjs)"
pnpm build

echo "6/6 Restart"
bash -c "$RESTART"

echo "Updated to $TAG"
