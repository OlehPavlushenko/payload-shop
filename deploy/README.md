<!-- Інструкція: як поставити магазин на VPS клієнта (Ubuntu), оновлювати його і робити резервні копії.
     Файли поруч: shop.service (systemd), ecosystem.config.cjs (pm2), Caddyfile (HTTPS), backup.sh, update.sh. -->

# Магазин на VPS: встановлення, оновлення, резервні копії

Достатньо VPS з Ubuntu 22.04/24.04, 2 ГБ памʼяті (4 ГБ — для каталогу на кілька тисяч товарів), 20 ГБ диска.

## 1. Сервер

```bash
sudo apt update && sudo apt install -y git sqlite3 curl
# Node.js 22 і pnpm
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo corepack enable && corepack prepare pnpm@10 --activate
# Окремий користувач для магазину
sudo useradd -m -s /bin/bash shop
sudo mkdir -p /srv/shop /srv/backups && sudo chown shop:shop /srv/shop /srv/backups
```

## 2. Код і налаштування

```bash
sudo -iu shop
git clone <репозиторій магазину> /srv/shop && cd /srv/shop
git checkout v1.0.0            # потрібна версія
cp .env.example .env && nano .env
```

У `.env` обовʼязково: `CLIENT` (тека клієнта в `clients/`: його модулі, тема й свої компоненти), `PAYLOAD_SECRET` (`openssl rand -hex 32`), `DATABASE_URL=file:/srv/shop/payload-shop.db`,
`NEXT_PUBLIC_SERVER_URL` і `PAYLOAD_PUBLIC_SERVER_URL` (адреса магазину з https). Решта — ключі Нової Пошти,
WayForPay, Checkbox, пошти, Telegram: порожні вимикають свою функцію або лишають тестовий режим.

## 3. База, збірка, запуск

```bash
pnpm install --frozen-lockfile
pnpm migrate        # створює або оновлює таблиці бази з файлів src/migrations
pnpm build
```

Запуск як служба (systemd):

```bash
exit   # назад до користувача з sudo
sudo cp /srv/shop/deploy/shop.service /etc/systemd/system/shop.service
sudo systemctl enable --now shop
sudo systemctl status shop
```

Або через pm2: `pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup`.

Магазин слухає лише `127.0.0.1:3000` — ззовні до нього доходять тільки через Caddy (крок 4).
Це **один процес Node**: обмеження частоти запитів (форми, відгуки, чат) і черга оформлення замовлень живуть у його
памʼяті. Не запускайте кілька копій (pm2 cluster, кілька служб) — інакше ліміти й захист від одночасного продажу
останньої штуки перестануть працювати.

Перший адміністратор: відкрийте `https://<домен>/admin` — Payload попросить створити акаунт.

## 4. HTTPS (Caddy)

```bash
sudo apt install -y caddy
sudo cp /srv/shop/deploy/Caddyfile /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile     # замініть example.com.ua на домен магазину
sudo systemctl reload caddy
```

DNS-записи A домену (і www) мають вказувати на IP сервера; сертифікат Caddy отримає сам.

Брандмауер: відкриті лише SSH, HTTP і HTTPS (спершу дозвольте SSH, щоб не втратити доступ):

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

## 5. Резервні копії щоночі

```bash
sudo -iu shop crontab -e
# додати рядок (о 03:30, зберігаються останні 14 копій):
30 3 * * * APP_DIR=/srv/shop BACKUP_DIR=/srv/backups /srv/shop/deploy/backup.sh >> /srv/backups/backup.log 2>&1
```

Копія — це `shop.db` (база) і `media.tar.gz` (фото). Відновлення: зупинити службу, покласти `shop.db` на місце
файлу з `DATABASE_URL`, розпакувати `media.tar.gz` у `public/`, запустити службу. Копії варто ще й забирати з
сервера (rclone у хмару або інший сервер).

## 6. Оновлення до нової версії

Перед тим як позначити версію тегом — на комп’ютері розробника, не на сервері (тестам потрібен Chrome):
`pnpm test:int && pnpm test:smoke`. Smoke-тести піднімають окремий сервер на :3100 над копією бази
(`data/smoke`), усі зовнішні сервіси вимкнені (`OUTBOUND_OFF=1`), робоча база не змінюється. `update.sh` їх не
запускає.

```bash
sudo -iu shop
RESTART="sudo systemctl restart shop" /srv/shop/deploy/update.sh v1.4.0
```

Скрипт робить копію, бере версію з git, ставить залежності, застосовує міграції бази, збирає і перезапускає
магазин. Користувачу `shop` потрібне право `sudo systemctl restart shop` без пароля (рядок у `visudo`), або
`RESTART="pm2 restart shop"` для pm2.

Якщо щось пішло не так: `git checkout <попередня версія>`, `pnpm install --frozen-lockfile && pnpm build`,
перезапуск; базу — з останньої копії в `/srv/backups`.
