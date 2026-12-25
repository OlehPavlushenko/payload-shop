#!/usr/bin/env bash
# Downloads the build GitHub Actions compiled for a commit (.github/workflows/build.yml → artifact «next-<commit>»)
# and unpacks it as .next-build, so the server only renders the data pages (pnpm build
# --experimental-build-mode=generate, ~1 min) instead of compiling everything (15–20 min on a 1-core VPS).
# Waits for a run that is still going (BUILD_WAIT_MIN, default 25). Exit 0 = .next-build is ready for «generate»;
# exit 1 = no usable build (no token, the run failed, another client, links don't resolve) → the caller builds here.
# Usage: deploy/fetch-build.sh <commit sha>. Used by deploy/update.sh.
# For another client's shop on the same server (deploy/neighbour-update.sh): BUILD_CLIENT=<client> takes the artifact
# «next-<client>-<commit>», OUT_DIR = where .next-build goes, PKG_DIR = the folder whose node_modules it will use.
# Needs: a token file (GITHUB_TOKEN_FILE, default /etc/shop/github-token, readable by the shop user): a fine-grained
# GitHub token for this repository only, permission «Actions: Read-only». Also curl, python3, tar; CLIENT from .env.
set -euo pipefail

SHA="${1:?Usage: deploy/fetch-build.sh <commit sha>}"
APP_DIR="${APP_DIR:-/srv/shop}"
TOKEN_FILE="${GITHUB_TOKEN_FILE:-/etc/shop/github-token}"
WAIT_MIN="${BUILD_WAIT_MIN:-25}"

say() { echo "   [GitHub build] $*"; }

if [ ! -r "$TOKEN_FILE" ]; then
  say "no token in $TOKEN_FILE — building here"
  exit 1
fi

cd "$APP_DIR"
REPO="$(git remote get-url origin | sed -E 's#^(git@github\.com:|ssh://git@github\.com/|https://github\.com/)##; s#\.git$##')"
CLIENT="$(grep -E '^CLIENT=' .env 2>/dev/null | tail -n1 | cut -d= -f2- | tr -d '"'"'"' ')"
CLIENT="${BUILD_CLIENT:-${CLIENT:-bioharmony}}"
NAME="next-${BUILD_CLIENT:+$BUILD_CLIENT-}$SHA"
OUT_DIR="${OUT_DIR:-$APP_DIR}"
PKG_DIR="${PKG_DIR:-$APP_DIR}"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# The token goes to curl from a file (-H @file), never on the command line where `ps` would show it
(
  umask 077
  printf 'Authorization: Bearer %s\nAccept: application/vnd.github+json\nX-GitHub-Api-Version: 2022-11-28\n' \
    "$(tr -d '[:space:]' < "$TOKEN_FILE")" > "$TMP/headers"
)
api() { curl -fsS --max-time 60 -H @"$TMP/headers" "https://api.github.com/repos/$REPO/$1"; }

# The artifact of this commit; while the workflow run is still going, wait for it
URL=""
deadline=$(( $(date +%s) + WAIT_MIN * 60 ))
while :; do
  URL="$(api "actions/artifacts?name=$NAME&per_page=5" | python3 -c '
import json, sys
a = [x for x in json.load(sys.stdin).get("artifacts", []) if not x.get("expired")]
print(a[0]["archive_download_url"] if a else "")')" || { say "GitHub API did not answer"; exit 1; }
  [ -n "$URL" ] && break
  STATE="$(api "actions/runs?head_sha=$SHA&per_page=20" | python3 -c '
import json, sys
runs = [r for r in json.load(sys.stdin).get("workflow_runs", []) if r.get("path", "").endswith("/build.yml")]
if not runs: print("none")
elif any(r["status"] != "completed" for r in runs): print("running")
else: print("done:" + ",".join(r.get("conclusion") or "?" for r in runs))')" || STATE="unknown"
  case "$STATE" in
    running|none) ;;
    *) say "no build for ${SHA:0:8} ($STATE) — building here"; exit 1 ;;
  esac
  if [ "$(date +%s)" -ge "$deadline" ]; then say "waited ${WAIT_MIN} min ($STATE) — building here"; exit 1; fi
  say "run for ${SHA:0:8}: $STATE, waiting…"
  sleep 30
done

say "downloading $NAME"
# The download answers with a redirect to storage; curl drops the Authorization header on the other host
curl -fsSL --max-time 600 -H @"$TMP/headers" -o "$TMP/a.zip" "$URL"
python3 -m zipfile -e "$TMP/a.zip" "$TMP/"
cd "$OUT_DIR"
rm -rf .next-build
tar -xzf "$TMP/next-build.tar.gz" -C "$OUT_DIR"

if [ "$(cat .next-build/BUILD_COMMIT 2>/dev/null)" != "$SHA" ]; then
  say "the archive is for another commit — building here"; rm -rf .next-build; exit 1
fi
if [ "$(cat .next-build/BUILD_CLIENT 2>/dev/null)" != "$CLIENT" ]; then
  say "the archive was built for client «$(cat .next-build/BUILD_CLIENT)», this shop is «$CLIENT» — building here"
  rm -rf .next-build; exit 1
fi

# Turbopack links server-only packages as .next-build/node_modules/<pkg>-<hash> → the build machine's
# node_modules/.pnpm/…: point them at ours (same lockfile + pnpm version = the same .pnpm folder names)
broken=0
while IFS= read -r link; do
  target="$(readlink "$link")"
  rest="${target#*/node_modules/.pnpm/}"
  if [ "$rest" = "$target" ]; then continue; fi
  ln -sfn "$PKG_DIR/node_modules/.pnpm/$rest" "$link"
  [ -e "$link" ] || { say "missing package for $(basename "$link"): node_modules/.pnpm/$rest"; broken=1; }
done < <(find .next-build/node_modules -maxdepth 2 -type l 2>/dev/null)
if [ "$broken" = 1 ]; then say "packages differ (run pnpm install first) — building here"; rm -rf .next-build; exit 1; fi

say "ready: .next-build of ${SHA:0:8} (compiled on GitHub)"
