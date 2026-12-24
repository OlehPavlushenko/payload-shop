#!/usr/bin/env bash
# Turns on the copies outside the VPS (deploy/backup-offsite.sh) in one go. Run as root in a terminal; it asks for the
# Cloudflare R2 keys here, so they never go through a chat or the command history:
# installs rclone → checks the keys → makes the encrypted remote and shows its two passwords ONCE → sends the first copy
# → compares the sent photos with the shop's → only then adds the nightly job (04:00) to the shop user's crontab.
# Safe to run again (new R2 keys): the encryption passwords already on the server are kept, or old copies would be lost.
# Without a terminal: the address, key and secret come as three lines on stdin, and PASS_FILE=<file> gets the two
# passwords instead of the screen (move them to a password manager, then delete the file).
# Needs: apt, openssl, sudo. Settings: APP_DIR, BACKUP_DIR, SHOP_USER, BUCKET, SCRIPT, PASS_FILE. How to restore: deploy/README.md, part 5.
set -euo pipefail
umask 077

APP_DIR="${APP_DIR:-/srv/shop}"
BACKUP_DIR="${BACKUP_DIR:-/srv/backups}"
SHOP_USER="${SHOP_USER:-shop}"
BUCKET="${BUCKET:-shop-backups}"
SCRIPT="${SCRIPT:-$APP_DIR/deploy/backup-offsite.sh}"

say() { printf '\n%s\n' "$*"; }
fail() {
  printf '\n!! %s\n' "$*" >&2
  exit 1
}
as_shop() { sudo -H -u "$SHOP_USER" "$@"; }
# Pasted text often brings spaces or a Windows line end along
clean() { printf '%s' "$1" | tr -d '[:space:]'; }

[ "$(id -u)" = 0 ] || fail "Запустіть від імені root."
[ -f "$SCRIPT" ] || fail "Немає $SCRIPT: спершу оновіть магазин."
cd /

if ! command -v rclone > /dev/null; then
  say "1/5 Встановлюю rclone…"
  apt-get update -qq < /dev/null
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq rclone < /dev/null > /dev/null
else
  say "1/5 rclone уже встановлено."
fi

home="$(as_shop sh -c 'echo "$HOME"')"
dir="$home/.config/rclone"
conf="$dir/rclone.conf"
as_shop mkdir -p "$dir"

say "2/5 Ключі Cloudflare R2 (вставити: права кнопка миші, потім Enter)"
read -rp "Адреса https://….r2.cloudflarestorage.com: " endpoint
endpoint="$(clean "$endpoint")"
# The bucket page shows the address with the bucket's name at the end
endpoint="${endpoint%/}"
endpoint="${endpoint%"/$BUCKET"}"
[[ "$endpoint" =~ ^https://[0-9a-f]{32}(\.(eu|us))?\.r2\.cloudflarestorage\.com$ ]] ||
  fail "Це не адреса R2. Потрібна https://<32 символи>.r2.cloudflarestorage.com"
read -rp "Access Key ID: " key
key="$(clean "$key")"
read -rsp "Secret Access Key (символів не видно, це нормально): " secret
echo
secret="$(clean "$secret")"
[ -n "$key" ] && [ -n "$secret" ] || fail "Порожній ключ. Запустіть ще раз."

new="$(as_shop mktemp "$dir/new.XXXXXX")"
trap 'rm -f -- "$new"' EXIT
# no_head: Ubuntu's rclone 1.60 asks R2 about every sent file in a way R2 answers 501 to (2026-12-24)
cat > "$new" << CONF
[r2]
type = s3
provider = Cloudflare
access_key_id = $key
secret_access_key = $secret
endpoint = $endpoint
region = auto
acl = private
no_check_bucket = true
no_head = true
CONF

say "3/5 Перевіряю ключі…"
as_shop rclone --config "$new" --retries 1 --low-level-retries 2 --contimeout 15s lsf "r2:$BUCKET" --max-depth 1 > /dev/null ||
  fail "Cloudflare не пустив до «$BUCKET». Перевірте ключі, адресу й що ключ має доступ до цього сховища. Нічого не змінено."
echo "Ключі працюють."

old=""
if [ -f "$conf" ]; then
  old="$(sed -n '/^\[offsite\]/,/^\[/{/^\[offsite\]/p;/^\[/!p}' "$conf")"
fi
if [ -n "$old" ]; then
  printf '\n%s\n' "$old" >> "$new"
  echo "Паролі шифрування лишилися ті самі."
else
  pass1="$(openssl rand -hex 24)"
  pass2="$(openssl rand -hex 24)"
  {
    printf '\n[offsite]\ntype = crypt\nremote = r2:%s\n' "$BUCKET"
    printf 'filename_encryption = standard\ndirectory_name_encryption = true\n'
    printf 'password = %s\n' "$(printf '%s' "$pass1" | rclone obscure -)"
    printf 'password2 = %s\n' "$(printf '%s' "$pass2" | rclone obscure -)"
  } >> "$new"
  if [ -n "${PASS_FILE:-}" ]; then
    printf 'Паролі шифрування копій магазину (rclone, offsite). Без них копії не відкрити.\nПароль 1: %s\nПароль 2: %s\n' \
      "$pass1" "$pass2" > "$PASS_FILE"
    echo "Паролі шифрування записано у файл."
  else
    say "ЗБЕРЕЖІТЬ ОБИДВА ПАРОЛІ в менеджері паролів. Без них копії не відкриє ніхто, більше їх не покажемо:"
    printf '\n  Пароль 1: %s\n  Пароль 2: %s\n\n' "$pass1" "$pass2"
    tail1=""
    until [ "$tail1" = "${pass2: -4}" ]; do
      read -rp "Коли збережете, введіть останні 4 символи пароля 2: " tail1 || fail "Перервано, нічого не змінено."
      tail1="$(clean "$tail1")"
    done
  fi
fi
mv -f -- "$new" "$conf"

say "4/5 Відправляю першу копію й перевіряю її (кілька хвилин)…"
as_shop env APP_DIR="$APP_DIR" BACKUP_DIR="$BACKUP_DIR" bash "$SCRIPT" ||
  fail "Копія не пішла (причина вище). Нічну відправку не ввімкнено."
for d in public/media review-photos; do
  [ -d "$APP_DIR/$d" ] || continue
  as_shop rclone cryptcheck --one-way "$APP_DIR/$d" "offsite:$(basename "$d")" 2>&1 | tail -n 3 ||
    fail "Фото ($d) у сховищі відрізняються від фото магазину. Нічну відправку не ввімкнено."
done

say "5/5 Нічна відправка"
jobs="$(crontab -u "$SHOP_USER" -l 2> /dev/null || true)"
if grep -q 'backup-offsite\.sh' <<< "$jobs"; then
  echo "Уже ввімкнена."
else
  printf '%s\n' "$jobs" \
    "0 4 * * * APP_DIR=$APP_DIR BACKUP_DIR=$BACKUP_DIR $SCRIPT >> $BACKUP_DIR/offsite.log 2>&1" |
    sed '/^$/d' | crontab -u "$SHOP_USER" -
  echo "Щоночі о 04:00."
fi
say "Готово: копії йдуть у Cloudflare R2, зашифровані."
