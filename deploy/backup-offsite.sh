#!/usr/bin/env bash
# Sends the newest nightly backup (deploy/backup.sh) off the VPS, so the shop survives the loss of the server: the
# database as db/<date>.db.gz, new photos as files (media/, review-photos/; a photo deleted on the site stays there).
# Everything goes through an encrypted rclone remote (type crypt): the storage's owner sees neither buyers nor names.
# The sent database is downloaded back and opened: only a copy that restores counts, and only after it are the old ones
# (older than $KEEP_OFFSITE days) deleted. Run from cron an hour after backup.sh (deploy/README.md, part 5).
# Needs: rclone, sqlite3, gzip. Settings: REMOTE (rclone remote, default offsite:), APP_DIR, BACKUP_DIR, KEEP_OFFSITE,
# PING_URL (optional: opened after a success; a service such as healthchecks.io writes when it stays silent).
# Test: tests/int/backupOffsite.int.spec.ts.
set -euo pipefail
umask 077

APP_DIR="${APP_DIR:-/srv/shop}"
BACKUP_DIR="${BACKUP_DIR:-/srv/backups}"
REMOTE="${REMOTE:-offsite:}"
KEEP_OFFSITE="${KEEP_OFFSITE:-60}"
fail() {
  echo "!! Offsite backup failed: $1" >&2
  exit 1
}

# Personal data never leaves unencrypted, whatever the remote was set up as
# (read whole first: «rclone | grep -q» stops rclone half-way, and pipefail takes that for a failure)
kind="$(rclone config show "${REMOTE%%:*}" 2> /dev/null)" || true
grep -Eq '^type *= *crypt *$' <<< "$kind" ||
  fail "$REMOTE is not an encrypted remote (rclone config, type crypt)"

name="$(find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -exec basename {} \; |
  { grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{6}$' || true; } | sort | tail -n 1)"
[ -n "$name" ] && [ -f "$BACKUP_DIR/$name/shop.db" ] || fail "no copy in $BACKUP_DIR"
# The nightly job has stopped: sending the same old copy again would look like all is well
[ -n "$(find "$BACKUP_DIR/$name" -maxdepth 0 -mmin -2160)" ] || fail "the newest copy, $name, is older than 36 hours"

tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT

gzip -c "$BACKUP_DIR/$name/shop.db" > "$tmp/sent.gz"
rclone copyto "$tmp/sent.gz" "${REMOTE}db/$name.db.gz" || fail "the database was not sent"
rclone copyto "${REMOTE}db/$name.db.gz" "$tmp/back.gz" || fail "the sent database can't be downloaded"
gzip -dc "$tmp/back.gz" > "$tmp/back.db" || fail "the sent database can't be unpacked"
[ "$(sqlite3 "$tmp/back.db" 'PRAGMA quick_check;')" = "ok" ] || fail "the sent database is damaged"

for d in public/media review-photos; do
  if [ -d "$APP_DIR/$d" ]; then
    rclone copy "$APP_DIR/$d" "${REMOTE}$(basename "$d")" || fail "photos ($d) were not sent"
  fi
done

rclone delete "${REMOTE}db" --min-age "${KEEP_OFFSITE}d" || fail "old copies were not deleted"
if [ -n "${PING_URL:-}" ]; then curl -fsS -m 20 -o /dev/null "$PING_URL" || true; fi
echo "Offsite: $name"
