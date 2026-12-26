<!-- Інструкція: як поставити магазин на VPS клієнта (Ubuntu), оновлювати його і робити резервні копії.
     Файли поруч: shop.service (systemd), ecosystem.config.cjs (pm2), Caddyfile (HTTPS), backup.sh, backup-offsite.sh, offsite-setup.sh, update.sh, rollback.sh. -->

# Магазин на VPS: встановлення, оновлення, резервні копії

Достатньо VPS з Ubuntu 22.04/24.04, 4 ГБ памʼяті (збірка йде на сервері; з 2 ГБ — додайте 2 ГБ підкачки), 20 ГБ диска.
Перший сервер (демо, 2026-12-10): adm.tools «VPS 4G», 1 ядро — збірка ~15–25 хв.

Скільки ядер: для малого магазину вистачає 1 ядра. Нічний тест демо (2026-12-17, docs/scale-test.md) — стеля ~15
запитів за секунду без жодної помилки, тобто ~150–400 людей, які гортають сайт одночасно. 2 ядра не подвоюють
цю стелю (магазин — один процес Node), але знімають з нього обробку фото, нічні задачі й збірку при оновленні:
беріть 2, якщо різниця в ціні мала або чекаєте сплесків від реклами / розсилок.

## 1. Сервер

```bash
sudo apt update && sudo apt install -y git sqlite3 curl ufw
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw --force enable
# Вхід лише за ключем (спершу перевірте, що ключ пускає!)
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin prohibit-password\n' | sudo tee /etc/ssh/sshd_config.d/00-keys-only.conf && sudo sshd -t && sudo systemctl reload ssh
# Підкачка 2 ГБ (запас для збірки)
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile && echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
# Node.js 24 (як у розробника) і pnpm (версія з package.json «packageManager»)
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
sudo corepack enable && corepack prepare pnpm@10 --activate
# Окремий користувач для магазину
sudo useradd -m -s /bin/bash shop
sudo mkdir -p /srv/shop /srv/backups && sudo chown shop:shop /srv/shop /srv/backups
```

## 2. Код і налаштування

```bash
sudo -iu shop
git clone <репозиторій магазину> /srv/shop && cd /srv/shop   # ключ доступу — розділ 6, «Доступ сервера»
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

Перенесли базу з комп’ютера розробника (там схему оновлював dev-сервер, а не міграції)? Тоді спершу позначте всі
міграції виконаними, інакше `pnpm migrate` спробує створити наявні таблиці: видаліть рядок `dev` з
`payload_migrations` і додайте туди назви всіх файлів `src/migrations/*.ts` (так зроблено на демо-сервері 2026-12-10;
перед цим на комп’ютері `migrate:create check` має казати «No schema changes detected»).

Вхід для власника (клієнта) — без пошти й без пароля в листуванні: `pnpm owner:link <e-mail клієнта>` створює
обліковий запис «Власник» (або знаходить наявний) і друкує одноразове посилання на 1 годину: клієнт відкриває його й
сам задає пароль. Так само для працівника: `pnpm owner:link <e-mail> manager`. Власник загубив телефон і запасні коди входу:
`pnpm owner:link <e-mail> --no-code`. Те саме для кожного, хто ввімкнув вхід із кодом, якщо змінили `PAYLOAD_SECRET`.

Демо або тестовий запуск (сайт за посиланням, без пошукових систем): `pnpm demo:mode on` після першого старту
(те саме — галочка «Режим демо» в «Налаштування → Доступ до магазину»). У день справжнього запуску: `pnpm demo:mode off`.

Запуск як служба (systemd):

```bash
exit   # назад до користувача з sudo
sudo cp /srv/shop/deploy/shop.service /etc/systemd/system/shop.service
sudo systemctl enable --now shop
sudo systemctl status shop
```

Служба обмежена: код, `.env` і нічні скрипти для неї лише для читання, решта сервера недоступна. Пише вона тільки в
`/srv/shop` (база, фото, кеш, `data/`). Оновили `shop.service` на вже запущеному сервері — `sudo cp` ще раз, потім
`sudo systemctl daemon-reload && sudo systemctl restart shop`.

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

**Журнал відвідувань** (`/var/log/caddy/shop-access.log`, 7 днів): час, адреса без параметрів і ключів, час відповіді, браузер, IP.
Коли сайт «висить», покажіть повільні відповіді (секунди, статус, адреса):

```bash
sudo jq -r 'select(.duration>1)|[(.ts|todate),.duration,.status,.request.uri,.ua]|@tsv' /var/log/caddy/shop-access.log | tail -30
```

Після змін Caddyfile перевіряйте його від користувача caddy, інакше файл журналу дістанеться root і Caddy не запуститься:
`sudo -u caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile`.

Якщо домен проксується через **Cloudflare** (помаранчева хмарка): у `.env` додайте `BEHIND_CLOUDFLARE=1` — тоді ліміти
запитів рахуються за справжньою адресою покупця (CF-Connecting-IP), а не за адресою Cloudflare. Без Cloudflare цей рядок
не додавайте.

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
# додати рядок (о 03:30):
30 3 * * * APP_DIR=/srv/shop BACKUP_DIR=/srv/backups /srv/shop/deploy/backup.sh >> /srv/backups/backup.log 2>&1
```

Зберігається по одній копії за кожен з останніх 14 днів (`KEEP`) і ще 5 найновіших (`KEEP_LAST`): копію робить і кожне
оновлення, тож кілька оновлень за вечір не витісняють попередні дні. Кожна копія одразу перевіряється (база ціла, архіви
читаються); якщо ні — у `backup.log` буде «Backup failed», а старі копії лишаться. Інші теки в `/srv/backups` скрипт не чіпає.

Копія — це `shop.db` (база), `media.tar.gz` (фото) і `review-photos.tar.gz` (фото з відгуків). Відновлення: зупинити службу,
покласти `shop.db` на місце файлу з `DATABASE_URL`, розпакувати `media.tar.gz` у `public/`, `review-photos.tar.gz` у теку магазину, запустити службу.

### Копії поза сервером (Cloudflare R2)

Копії на тому ж VPS зникнуть разом із ним. `deploy/backup-offsite.sh` щоночі відправляє базу й нові фото у сховище,
зашифрованими, і одразу перевіряє, що база звідти відкривається. У R2 безкоштовно 10 ГБ, цього вистачає малому магазину.

1. Cloudflare → Storage & databases → R2 → Create bucket: `shop-backups`, **без** публічного доступу. R2 → Overview → API Tokens →
   Manage → Create Account API token: Object Read & Write, лише цей bucket, TTL Forever. Скопіюйте Access Key ID, Secret Access Key
   (показують один раз; Token value не потрібен) і адресу S3 (`https://<id>.r2.cloudflarestorage.com`).
2. На сервері від root: `bash /srv/shop/deploy/offsite-setup.sh`. Скрипт поставить rclone, запитає ключі (не надсилайте їх у чат),
   покаже два паролі шифрування, відправить першу копію, звірить фото й лише тоді додасть cron о 04:00.
3. **Обидва паролі й файл `.env` збережіть у менеджері паролів.** Без паролів копії не розшифрує ніхто.
4. Перевірка: `/srv/backups/offsite.log` → «Offsite: <дата>». `PING_URL=https://hc-ping.com/<код>` перед командою в cron:
   healthchecks.io напише вам, якщо якоїсь ночі копія не пішла. Нові ключі R2 — запустіть скрипт ще раз, паролі лишаться ті самі.

База зберігається 60 днів (`KEEP_OFFSITE`), фото — усі. Відновлення на новому сервері (rclone з тими самими паролями):
`rclone copy offsite:db/<дата>.db.gz .` → `gunzip` → на місце файлу з `DATABASE_URL`; `rclone copy offsite:media public/media`,
`rclone copy offsite:review-photos review-photos`; `.env` — з менеджера паролів.

## 6. Оновлення до нової версії

**Реліз (на комп’ютері розробника).** `pnpm release patch` (виправлення), `minor` (нові можливості) або `major`
(великі зміни; найперший реліз — просто `pnpm release`). Скрипт перевіряє, що все закомічено, запускає перевірку
типів, lint, `pnpm test:int` і `pnpm test:smoke` (Chrome є лише тут, тому не на сервері), піднімає версію в
`package.json`, дописує розділ у `CHANGELOG.md` (зміни й кількість нових міграцій бази), робить коміт
«Release vX.Y.Z» і тег. Нічого не відправляє: `git push origin HEAD --follow-tags`, коли вирішите.

**Оновлення магазину (на VPS клієнта):**

```bash
sudo -iu shop
RESTART="sudo systemctl restart shop" /srv/shop/deploy/update.sh v1.4.0
```

Що робить `update.sh`, крок за кроком:

1. Копія бази й медіа (`deploy/backup.sh`, шлях до копії видно у виводі).
2. Код потрібної версії з git і точні залежності (`pnpm install --frozen-lockfile`).
3. Збірка в окрему теку `.next-build` (готова з GitHub, якщо є — див. «Збірка на GitHub») — магазин тим часом
   працює зі старою `.next`. Збірка не вдалась → код
   повертається до попередньої версії, магазин нічого не помітив.
4. Міграції бази. Помилка → так само повернення коду (базу, якщо міграція встигла щось змінити, — з копії).
5. Нова збірка стає на місце `.next` (стара лишається як `.next-prev`), перезапуск.
6. Перевірка, що магазин відповідає (`HEALTH_URL`, за замовчуванням `http://127.0.0.1:3000/`, до 90 с). Не
   відповідає → автоматичний відкат (`deploy/rollback.sh`).

Користувачу `shop` потрібне право `sudo systemctl restart shop` без пароля (рядок у `visudo`), або
`RESTART="pm2 restart shop"` для pm2.

Якщо такого права немає — `RESTART=:`: скрипт лише ставить нову збірку й зупиняється, а root ОДРАЗУ (до цього старий
процес працює з новими файлами, видає помилки й записує старі сторінки в кеш):

```bash
sudo -u shop env RESTART=: bash /srv/shop/deploy/update.sh <тег> \
  && systemctl stop shop && rm -rf /srv/shop/.next/server/route-cache && systemctl start shop
```

Потім перевірка (`curl http://127.0.0.1:3000/`) і прогрів: `sudo -u shop node scripts/warm.mjs http://127.0.0.1:3000`.

### Збірка на GitHub (швидке оновлення)

На VPS з 1 ядром повна збірка йде 15–20 хв. Тому важку частину (компіляцію) робить GitHub Actions
(`.github/workflows/build.yml`, після кожного push і тегу, кілька хвилин), а `update.sh` на кроці 3 лише завантажує
готову збірку свого коміту (`deploy/fetch-build.sh`, чекає до 25 хв, якщо GitHub ще збирає) і рендерить на сервері
сторінки з даними магазину (~1 хв). База й ключі на GitHub не потрапляють: компіляції вони не потрібні.

Що потрібно один раз на сервер — токен лише для читання збірок:

1. GitHub → Settings → Developer settings → Fine-grained tokens → Generate: Repository access — лише цей
   репозиторій, Permissions → Repository → **Actions: Read-only** (решта — No access), строк — рік.
2. На сервері (токен вставляєте самі, нікому не надсилайте):
   ```bash
   sudo install -d -m 750 -o root -g shop /etc/shop
   sudo bash -c 'read -rsp "Токен: " t; echo; printf %s "$t" > /etc/shop/github-token'
   sudo chown root:shop /etc/shop/github-token && sudo chmod 640 /etc/shop/github-token
   ```

Без токена, якщо збірки на GitHub немає (впала, клієнт інший, минуло 14 днів) або пакети не збіглися — `update.sh`
просто збирає все на сервері, як раніше. Для магазину іншого клієнта в репозиторії задаються змінні (Settings →
Secrets and variables → Actions → **Variables**): `CLIENT` і `NEXT_PUBLIC_SERVER_URL` — це не секрети.

### Відкат

- **На попередню версію** (лише останнє оновлення): `RESTART="…" /srv/shop/deploy/rollback.sh` — попередній
  код, його залежності й попередня збірка (`.next-prev`), перезапуск. Займає хвилину, без нової збірки.
- **База**: відкат її не чіпає. Міграції зазвичай лише додають поля й таблиці, тож стара версія працює з новою
  базою. Якщо ні — зупиніть магазин і поверніть копію, зроблену перед оновленням:
  `sudo systemctl stop shop && cp /srv/backups/<дата>/shop.db /srv/shop/payload-shop.db && sudo systemctl start shop`
  (замовлення між копією й відкатом тоді доведеться звірити вручну).

Версію, яка зараз стоїть, видно в адмінці: «Налаштування → Для розробника» (`v1.4.0 · <коміт>`).

### Вхід покупців через Google

Без ключів кнопки на сайті немає. Працівники завжди входять за поштою й паролем.

1. https://console.cloud.google.com → новий проєкт → «Google Auth Platform» → «Get started»: назва магазину, пошта, «External». «Branding»:
   домен і посилання на політику конфіденційності (без логотипа: він потребує перевірки). «Audience» → «Publish app» (інакше входять лише тестові користувачі).
2. «Clients» → «Create client» → «Web application». «Authorized redirect URIs»:
   `https://<домен>/next/auth/google/callback`.
3. У `/srv/shop/.env` додати `GOOGLE_LOGIN_CLIENT_ID=…` і `GOOGLE_LOGIN_CLIENT_SECRET=…`, потім `systemctl restart shop`.

### Публічне демо поруч із магазином

Копія з вигаданими даними, у якій нічого не можна змінити (docs/FEATURES.md «Guest admin»). Живе в `/srv/demo` окремою службою
`demo` на порту 3001: свій користувач, жодних ключів, без виходу в інтернет, ліміт пам’яті. Щоночі о 04:30 історія
замовлень оновлюється до сьогодні (`demo-refill.timer`).

1. DNS: запис `A` `demo` → адреса сервера.
2. `/srv/demo/data/live-copy`: `shop.db`, `public/media`, `review-photos` (копія магазину **без** людей і замовлень).
3. `/srv/demo/demo.env`: `DEMO_URL`, `LIVE_URL`, `DEMO_PORT=3001`, `DEMO_DIST=.next`, `DEMO_HEAP=700`, `SITE_NAME`, `COMPANY_NAME`, `CLIENT`.
4. У Caddyfile: блок `demo.<домен> { encode zstd gzip; reverse_proxy 127.0.0.1:3001 }`, далі `systemctl reload caddy`.
5. Встановити чи оновити (root, після оновлення магазину): `bash /srv/shop/deploy/demo-update.sh <коміт>`.

Зупинити: `systemctl disable --now demo demo-refill.timer`.

### Доступ сервера до приватного репозиторію

Репозиторій закритий, тож кожен VPS читає його своїм ключем лише для читання (deploy key), без вашого пароля:

```bash
sudo -iu shop
ssh-keygen -t ed25519 -N "" -f ~/.ssh/shop_repo -C "shop-<клієнт>"
cat ~/.ssh/shop_repo.pub   # → GitHub: репозиторій → Settings → Deploy keys → Add (без «Allow write access»)
cat >> ~/.ssh/config <<'EOF'
Host github.com
  IdentityFile ~/.ssh/shop_repo
  IdentitiesOnly yes
EOF
git clone git@github.com:<власник>/payload-shop.git /srv/shop
```

Один ключ — один сервер: якщо клієнт іде, ключ видаляється в GitHub, інші магазини не зачіпає. У репозиторії
лежать теки всіх клієнтів (`clients/*`: лише модулі й тема, жодних ключів), ключі кожного — тільки в його `.env`.

## Ще один магазин на тому ж сервері (сусід)

Для показу або поки в клієнта немає свого VPS: Lemika на `toys.bioharmony.com.ua` поруч із BioHarmony (2026-12-25).
Свій користувач, тека `/srv/<клієнт>`, база, служба `neighbour@<клієнт>` з межею памʼяті 1,2 ГБ. Основний магазин не змінюється.

1. DNS: A-запис адреси на IP сервера (Cloudflare — «DNS only»).
2. `.github/workflows/build.yml`: рядок у `matrix` з `client`, `url` і `artifact: next-<клієнт>`; запушити й дочекатися збірки.
3. На сервері: `/srv/<клієнт>/data/shop.db`, `/srv/<клієнт>/data/public/media` і `/srv/<клієнт>/shop.env`: `CLIENT`, `PORT` (3002…),
   `DATABASE_URL=file:/srv/<клієнт>/data/shop.db`, `FILES_DIR=/srv/<клієнт>/data`, `NEXT_PUBLIC_SERVER_URL`, `PAYLOAD_PUBLIC_SERVER_URL`,
   свої `PAYLOAD_SECRET` і `PREVIEW_SECRET`, `SITE_NAME`, `COMPANY_NAME`. Показ: ще `OUTBOUND_OFF=1`, `JOBS_OFF=1`, `WAYFORPAY_TEST=1`; щоб на показі працював лише ШІ (пошук, чат) — `AI_ALLOWED=1` і `ANTHROPIC_API_KEY`.
4. Встановити чи оновити (root, не одночасно з `update.sh`): `bash neighbour-update.sh <клієнт> <коміт>` (файл — з git того коміту).
5. Caddy: блок адреси з `reverse_proxy 127.0.0.1:<PORT>`; для показу ще `header X-Robots-Tag "noindex, nofollow"`.
6. Копії щоночі (cron користувача `<клієнт>`): `APP_DIR=/srv/<клієнт>/data DB_FILE=/srv/<клієнт>/data/shop.db BACKUP_DIR=/srv/<клієнт>-backups bash /srv/<клієнт>/deploy/backup.sh`.

Справжній запуск: новий `url` у `matrix` і в `shop.env`, прибрати три рядки показу й `noindex`, `pnpm demo:mode off`, додати копії поза сервером.
