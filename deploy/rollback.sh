#!/usr/bin/env bash
# Puts a shop back on the version it ran before the last deploy/update.sh: the previous build (.next-prev) and the
# previous code (the commit in .next-prev-commit), its exact dependencies, then a restart. The database is not
# touched — restore it from a backup only if the old version can't work with it (deploy/README.md, «Відкат»).
# Run by deploy/update.sh when the updated shop doesn't answer, or by hand: deploy/rollback.sh.
# Needs: git, pnpm. Settings: APP_DIR, RESTART (as in update.sh).
set -euo pipefail

APP_DIR="${APP_DIR:-/srv/shop}"
RESTART="${RESTART:-sudo systemctl restart shop}"

cd "$APP_DIR"
if [ ! -d .next-prev ] || [ ! -f .next-prev-commit ]; then
  echo "Nothing to roll back to: no .next-prev / .next-prev-commit (only the last update can be undone)."
  exit 1
fi
PREV="$(cat .next-prev-commit)"

echo "1/3 Code back to $(git describe --tags --exact-match "$PREV" 2>/dev/null || echo "$PREV")"
git checkout --quiet "$PREV"
pnpm install --frozen-lockfile

echo "2/3 The previous build back"
rm -rf .next-failed
if [ -d .next ]; then mv .next .next-failed; fi
mv .next-prev .next
rm -f .next-prev-commit

echo "3/3 Restart"
bash -c "$RESTART"
echo "Rolled back. The failed build is kept in .next-failed for a look; delete it when done."
