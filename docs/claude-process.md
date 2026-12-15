<!-- Как вести работу с Claude Code в payload-shop: что советует репозиторий shanraisshan/claude-code-best-practice и официальная документация, сравнение с нашим процессом, план изменений и ежедневный порядок работы. Написано 2026-12-15, ничего из плана ещё не внедрено. -->

# Процесс работы с Claude Code: разбор лучших практик и план для payload-shop

Источники: README и файлы репозитория https://github.com/shanraisshan/claude-code-best-practice (дальше «репо»; он обновлён
15.12.2026), официальные доки https://code.claude.com/docs/en/ (memory, skills, hooks-guide, sub-agents, settings).
Где репо и доки расходятся, верными считаю доки. Клон не понадобился: файлы прочитаны через raw.githubusercontent.com
(на диске C осталось меньше 100 МБ, частичный клон удалён).

## 1. Что советует репо (коротко, по темам)

**CLAUDE.md и память**
- Не больше ~200 строк на CLAUDE.md: «Longer files consume more context and reduce adherence». То, что нужно только для
  части кода, переносить в `.claude/rules/*.md` с `paths:`: такое правило подгружается, только когда Claude читает или
  правит подходящий файл. Импорты `@file` помогают навести порядок, но контекст не экономят: импортированный файл
  загружается сразу. — [docs/memory](https://code.claude.com/docs/en/memory#write-effective-instructions), README «CLAUDE.md + .claude/rules».
- CLAUDE.md в подпапке загружается лениво (когда Claude открывает файл в этой папке), CLAUDE.md в корне и выше — при
  старте. — [best-practice/claude-memory.md](https://github.com/shanraisshan/claude-code-best-practice/blob/main/best-practice/claude-memory.md).
- Блочные HTML-комментарии `<!-- … -->` в CLAUDE.md вырезаются и токенов не тратят. Устаревшее и противоречивое ищет
  `/doctor prompt-audit`. — docs/memory.
- Всё, что харнесс умеет обеспечить сам (подпись коммита, права, модель), задавать в settings.json, а не словами в
  CLAUDE.md. — README (совет davila7).
- «Claude сделал ошибку → допиши строку в CLAUDE.md» (Boris, [13 tips](https://github.com/shanraisshan/claude-code-best-practice/blob/main/tips/claude-boris-13-tips-03-jan-26.md) №4).
- Авто-память (`MEMORY.md`): при старте читаются первые 200 строк или 25 КБ. — docs/memory.

**Контекст и сессии** ([Thariq, 16.04.26](https://github.com/shanraisshan/claude-code-best-practice/blob/main/tips/claude-thariq-tips-16-apr-26.md))
- Новая задача — новая сессия. Держать контекст ниже ~40 %; ручной `/compact` с подсказкой («оставь X, выкинь отладку»)
  лучше автокомпакта.
- После неудачной попытки лучше `/rewind` (двойной Esc), чем поправлять поверх: иначе в контексте остаются и ошибка, и правки.
- Субагенты нужны ради чистого контекста: 20 прочитанных файлов остаются у него, к вам приходит один вывод.
- Сессии называть через `/rename` и возвращаться к ним через `/resume`.

**Субагенты** ([best-practice/claude-subagents.md](https://github.com/shanraisshan/claude-code-best-practice/blob/main/best-practice/claude-subagents.md))
- Агенты под конкретные задачи вместо абстрактных «QA» или «backend engineer». Во frontmatter: `skills:` (заранее
  загрузить скилл), `model:`, `effort:`, `memory:`, `isolation: worktree`, `color`.
- Отдельный агент для проверки: «одна копия делает баг, другая (та же модель) его находит» (test-time compute).

**Скиллы и команды** ([docs/skills](https://code.claude.com/docs/en/skills), [Thariq о скиллах](https://github.com/shanraisshan/claude-code-best-practice/blob/main/tips/claude-thariq-tips-17-mar-26.md))
- `.claude/commands` теперь часть скиллов: новое лучше сразу делать как `.claude/skills/<имя>/SKILL.md`. Для ручного
  запуска — `disable-model-invocation: true`, тогда только вы вызываете его через `/имя`. Есть `$ARGUMENTS` и
  `` !`команда` `` (подставляет вывод команды в текст скилла).
- Повторяете что-то чаще раза в день — сделайте скилл или команду. Лучшие типы скиллов: проверка продукта
  (checkout-verifier), деплой, runbook.
- В каждом скилле нужен раздел **Gotchas** (где Claude ошибался). `description` пишется для модели, чтобы она поняла,
  когда скилл запускать. Очевидное не писать, шаги жёстко не расписывать. SKILL.md до 500 строк, подробности — в
  соседних файлах.

**Хуки** ([docs/hooks-guide](https://code.claude.com/docs/en/hooks-guide))
- `PostToolUse` с matcher `Edit|Write` запускает форматер или линтер на изменённом файле. Путь к файлу приходит в stdin
  как `tool_input.file_path`. Если хук завершается с кодом 2, его stderr уходит Claude как обратная связь, и Claude сам
  исправляет.
- `PreToolUse` с кодом выхода 2 запрещает действие, например правку `.env`. `Stop` позволяет проверить работу в конце
  хода, но это дорого.

**Настройки и права** (README «Workflows Advanced», [docs/permissions](https://code.claude.com/docs/en/permissions))
- Вместо `--dangerously-skip-permissions`: allow-список в `.claude/settings.json` или auto mode (классификатор сам
  решает, что безопасно). Скилл `/fewer-permission-prompts` собирает allow-список из истории сессий.

**Планирование** (README «Planning», Boris)
- Большую задачу начинать в plan mode (Shift+Tab дважды): довести план до нужного вида, потом выполнять. План делать
  по фазам, у каждой фазы свои проверки. Резать работу «вертикально» (БД + сервер + UI одной полоской), а не слоями.

**Проверка**
- «Самое важное — дать Claude способ проверить свою работу: качество вырастает в 2–3 раза» (Boris №13). Стоит вложиться
  в скиллы проверки продукта.

**Git**
- Коммитить часто: задача сделана — коммит. Маленькие PR и squash merge — это для команд (для нас см. раздел 2).

## 2. Где совпадаем и где расходимся

| Тема | У нас сейчас | Рекомендация | Польза | Стоимость |
|---|---|---|---|---|
| Размер CLAUDE.md | **593 строки, 63 КБ ≈ 16 тыс. токенов**. Грузится в каждую сессию и в каждого субагента (этот отчёт писал субагент, и весь файл был у него в контексте). 440 строк — журнал «Progress» | ядро ≤ 150 строк + правила с `paths:` + справочник фич по запросу | **высокая**: меньше контекста, лучше соблюдаются правила, дешевле и быстрее каждый агент | 1–2 ч на перенос, правила не теряются |
| Ловушки по зонам | все в одном файле (схема SQLite, кэш, касса, деплой) | `.claude/rules/<тема>.md` с `paths:` | правило подгружается ровно тогда, когда трогают этот код | входит в перенос |
| Авто-память | 2 записи, коротко | так и есть | — | — |
| План в файлах | Work queue в docs/ROADMAP.md (906 строк, 128 закрытых пунктов) | план в файле — правильно; закрытые пункты уносить в архив | очередь читается быстро и стоит мало токенов | 15 мин раз в неделю |
| Агенты | 7 своих (visual-qa, code-review, checkout-review, launch-check, catalog-qa и 2 рыночных), только чтение, отчёты на русском | агенты под задачу, проверка свежим взглядом | совпадаем, это сильная сторона | — |
| Связь агентов со скиллами | code-review сам читает code-style; visual-qa про style-guide не знает | `skills: [code-style]` / `[style-guide]` во frontmatter | агент всегда сверяется с одним стилем | 2 строки |
| Модели агентов | у всех inherit (Opus) | исследования рынка — `model: sonnet` | дешевле на длинном поиске в вебе | 2 строки |
| Скиллы | code-style, style-guide: «знания» перед правкой | плюс скиллы-процессы (деплой, проверка перед коммитом, новая коллекция) | рутина в одну команду, без пропущенных шагов | по 30 мин на скилл |
| Деплой на VPS | длинный абзац в CLAUDE.md с порядком, выученным на ошибках | `/deploy` с `disable-model-invocation` | без шанса пропустить шаг и сам по себе не запустится | 30 мин |
| Хуки Claude | нет; есть git pre-commit (prettier + eslint через lint-staged) | `PostToolUse` форматирует и линтит файл сразу после правки | ошибки видны сразу, а не при коммите | 20 мин |
| tsc | скрипта нет, в CLAUDE.md написано «pnpm tsc»; CI проверяет только lint + compile | `pnpm typecheck` в проверке перед коммитом | ловит типы до сборки | 5 мин |
| Права | в проекте нет `.claude/settings.json`; работаем в auto mode | общий `settings.json`: ask на push / ssh / удаление базы, deny на правку `.env` | «push только по просьбе» станет правилом харнесса, а не обещанием | 15 мин |
| Подпись коммита | строкой в CLAUDE.md | `attribution.commit` в settings.json | не зависит от того, вспомнит ли модель | 1 строка |
| Сессии | судя по метаданным памяти, одна сессия идёт с 2026-12-03 | новая задача — новая сессия; передача дел через ROADMAP и коммит | меньше «гниения» контекста и забытых договорённостей | привычка |
| Plan mode | обычно сразу делаем | план — только для денег, схемы, внешних действий и больших фич | меньше переделок в опасных местах | 2–5 мин на задачу |
| Проверка | smoke 2.5 мин, test:int, visual-qa, checkout-review | так и есть + одна команда, которая запускает всё | совпадаем | — |
| Коммиты | коммит на шаг, по-украински, push только по просьбе | так и есть | совпадаем | — |

**Отброшено как лишнее для одного разработчика с AI на одном репо:** 5–10 параллельных Claude и agent teams (одна база
SQLite и `.next/dev`-лок, Turbopack и smoke-сервер мешают друг другу); кросс-модельное ревью Codex/Gemini (у нас есть
code-review); Ralph-loop; звуковые хуки, spinner verbs, output style «Explanatory»; маленькие PR + squash + `@claude` в PR
(PR не используем, ветка одна, ревьюер — агент); MCP Slack/BigQuery; Stop-хук с tsc или smoke (на каждый ход —
минуты ожидания); `/sandbox` (есть auto mode, ценность низкая).

## 3. Изменения по ценности

### 1) Разрезать CLAUDE.md (самое ценное)

Ядро `CLAUDE.md` (≤ 150 строк): что за проект и стек, команды, правила работы с пользователем, жёсткие запреты,
указатели. Остальное переносится так:

| Куда | Что из нынешнего CLAUDE.md |
|---|---|
| `docs/FEATURES.md` (читать по запросу, в ядре одна строка «где что — grep docs/FEATURES.md») | весь журнал «Progress»: фича → файлы → как проверить; даты убрать |
| `.claude/rules/schema.md` — `paths: src/collections/**, src/globals/**, src/migrations/**, src/payload.config.ts` | «Database migrations» + «Dev schema pitfalls» + payload_locked_documents_rels |
| `.claude/rules/orders-money.md` — `paths: src/lib/checkout/**, src/lib/discounts/**, src/collections/Orders/**, src/lib/*refund*, src/lib/giftCards*` | stageRules, access.update false, oneAtATime / takeStock, refunds, expectedGoods, MAX_LINE_QTY |
| `.claude/rules/cache-pages.md` — `paths: src/app/(app)/**, src/lib/productPages*, src/lib/revalidate*` | ISR товара, useProductParams, `@/lib/revalidate`, revalidateTag 'max', sizedImage |
| `.claude/rules/admin.md` — `paths: src/components/admin/**, src/lib/admin/**, src/access/**` | меню lib/admin/menu, роли can/allow/allowField, NoAccess, importmap, перезапуск для views, ширина 1680 |
| `.claude/rules/css.md` — `paths: src/app/**/globals.css, **/*.css, src/themes/**` | апострофы в комментариях, версии Tailwind, старый globals.css в Turbopack, переменные темы |
| `.claude/rules/sqlite-scale.md` — `paths: src/lib/**/*.server.ts, src/lib/db/**` | «никогда не читать все товары через Local API», индексы, ordersSince, kyivDay |
| скилл `/deploy` (ниже) | порядок деплоя на VPS и фетча сборки |
| удалить (история, уже неверно или есть в git) | «Why this project», «The plan» шаги 1–4, Shopify-детали |

Черновик ядра (структура; полный текст собирается при переносе):

```markdown
<!-- Hand-off for Claude: the core rules. Topic rules load from .claude/rules by path; the feature map is docs/FEATURES.md. -->
# payload-shop — Ukrainian shop on Payload 3 + Next 16 (SQLite locally, one VPS per client)
## Commands
pnpm dev (:3000, /admin) · pnpm typecheck · pnpm lint · pnpm test:int · pnpm test:smoke (~2.5 min, beside dev)
pnpm migrate:create <what> after a schema change · pnpm shots /path · pnpm payload generate:importmap
## Where things are
Feature map: docs/FEATURES.md (grep it first). Plan: docs/ROADMAP.md «Work queue». Admin guide: docs/ADMIN-GUIDE.md.
## Never
push / deploy / real messages without the user's word · commit .env or keys · print secrets · API key in browser code
change order status / payment / amount outside server code that checks lib/checkout/stageRules
## How to work with this user
Russian answers, Ukrainian commits · decide yourself, ask only for outward actions · visual change → visual-qa agent
before reporting · no layout jumps · every file starts with a what/uses comment · commit per finished step
## Before visible text / UI → skill style-guide; before .ts/.tsx → skill code-style.
```

Проверка после переноса: `/doctor prompt-audit`, затем 2–3 обычные задачи (касса, админка, CSS) — нужное правило
должно подгружаться само. Риск: правило с `paths:` не загрузится, если Claude ищет только через grep и файлы не
открывает. Поэтому самые важные запреты (деньги, push, секреты) остаются в ядре.

### 2) `.claude/settings.json` (общий, в git): права, подпись, хук

```json
{
  "attribution": { "commit": "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" },
  "permissions": {
    "ask":  ["Bash(git push*)", "Bash(ssh *)", "Bash(scp *)", "Bash(rm *payload-shop.db*)", "Bash(pnpm release*)"],
    "deny": ["Edit(.env)", "Edit(.env.*)", "Write(.env)", "Edit(payload-shop.db)", "Edit(src/themes/active/**)"]
  },
  "hooks": {
    "PostToolUse": [{ "matcher": "Edit|Write",
      "hooks": [{ "type": "command", "command": "node .claude/hooks/after-edit.mjs", "timeout": 60 }] }]
  }
}
```

`.claude/hooks/after-edit.mjs` (черновик; jq не нужен, хватает node):

```js
// After Claude edits a file: prettier on it; eslint on .ts/.tsx/.mjs; eslint errors → exit 2 so Claude fixes them.
// Uses: prettier, eslint from node_modules (the same as lint-staged). Reads the hook JSON from stdin.
import { execFileSync } from 'node:child_process'
let raw = ''; for await (const c of process.stdin) raw += c
const file = JSON.parse(raw).tool_input?.file_path ?? ''
if (!/\.(tsx?|mjs|js|css|scss|json)$/.test(file) || /node_modules|\.next|src[\\/]themes[\\/]active/.test(file)) process.exit(0)
const run = (bin, args) => execFileSync(process.execPath, [`node_modules/${bin}`, ...args], { stdio: 'pipe' })
try { run('prettier/bin/prettier.cjs', ['--write', '--ignore-unknown', file]) } catch {}
if (/\.(tsx?|mjs|js)$/.test(file)) {
  try { run('eslint/bin/eslint.js', ['--no-warn-ignored', file]) }
  catch (e) { process.stderr.write(String(e.stdout || e.message).slice(0, 4000)); process.exit(2) }
}
```

Добавить скрипт `"typecheck": "tsc --noEmit"` в package.json. tsc в хук не ставить: на весь проект он долгий, его место —
в `/check`. Секреты в `settings.local.json` не класть, и добавить его в `.gitignore`.

### 3) Скиллы-процессы (ручной запуск, `disable-model-invocation: true`)

- `.claude/skills/check/SKILL.md` — «готово к коммиту»: typecheck → lint → test:int → test:smoke (SMOKE_SKIP_BUILD
  нельзя после правок src) → агент code-review по `git diff` → visual-qa, если менялось видимое. В конце короткий итог:
  что прошло, что упало. Это наш аналог «/go» у Boris.
- `.claude/skills/deploy/SKILL.md` — нынешний абзац про VPS дословно: `update.sh <sha>` от shop с `RESTART=:`, в той
  же root-команде stop, удалить route-cache, start, затем health и `warm.mjs`; launch-check после деплоя. Аргумент — sha
  или тег. Раздел Gotchas: «старый процесс отдаёт новые файлы с ошибками», «warm до рестарта кэширует старые страницы».
- `.claude/skills/release/SKILL.md` — `pnpm release patch|minor|major --trailer …`, push тега только после «да» пользователя.
- `.claude/skills/new-collection/SKILL.md` (его можно вызывать и модели) — чеклист из разбросанных правил: строка в
  lib/admin/menu с `job`, доступ через can/allow, правило в retention.server (если коллекция растёт с трафиком),
  trackChanges, importmap, `migrate:create` и проверка SQL, payload_locked_documents_rels, перезапуск dev, строка в
  ADMIN-GUIDE.
- `.claude/skills/handoff/SKILL.md` — конец сессии: отметить сделанное в Work queue, перенести закрытое в
  `docs/roadmap-done.md`, дописать FEATURES.md, коммит, 5 строк «что дальше» для новой сессии.

Черновик `/deploy` (начало):

```markdown
---
name: deploy
description: Deploy a commit or tag to the demo VPS. Only when the user typed /deploy.
disable-model-invocation: true
argument-hint: <sha-or-tag>
---
<!-- Deploy runbook for the demo VPS (deploy/update.sh + fetch-build.sh). -->
Deploy $ARGUMENTS. First: !`git log -1 --oneline $ARGUMENTS` and check build.yml finished for it (gh run list).
… (steps from CLAUDE.md «This VPS: …» verbatim) …
## Gotchas
- After the swap the OLD process serves NEW files with errors until restart: stop+start in the same root command.
- Never warm before the restart (old pages land in the new route-cache).
```

### 4) Агенты: мелкие правки frontmatter

- `code-review`: `skills: [code-style]`, `color: red`. `visual-qa`: `skills: [style-guide]`. `checkout-review`:
  `skills: [style-guide]`.
- `market-analyst`, `automation-analyst`: `model: sonnet` (дешевле на длинном веб-поиске).
- В каждый агент добавить раздел «Gotchas» — например, visual-qa: «проверить клик, не только скриншот» (из памяти
  verify-by-clicking).

### 5) ROADMAP: держать очередь короткой

Work queue ≤ 60 строк: только открытое и решения, которые ждут пользователя. Закрытое `[x]` раз в неделю (или в
`/handoff`) уносить в `docs/roadmap-done.md` с датой. Остальные разделы ROADMAP (backlog, «є клієнт») не трогать.

### 6) Не делать сейчас

Git worktrees для параллельных агентов: польза есть (рефакторинг в фоне), но SQLite-база, `src/themes/active` и
`.next/dev` общие — вернуться к этому, когда понадобится.

## 4. Как вам вести процесс

**Постановка задачи.** Пишите как сейчас, по-русски и по сути: что хотите получить и для кого (покупатель / менеджер /
владелец). Детали реализации можно не расписывать: решения за Claude (договорённость от 03.12). Если это идея, а не
ТЗ, так и скажите: Claude предложит композицию и покажет варианты.

**Когда просить план.** Сами просить не нужно — Claude показывает план (5–10 строк) и ждёт «да», если задача касается:
денег, остатков, статусов заказа · схемы БД / миграций · внешних действий (push, деплой, письма, Telegram, SMS
клиентам) · больше одного дня работы. В остальных случаях делает сразу и показывает результат. Чтобы обсудить план без
правок кода, включите plan mode (Shift+Tab дважды).

**Одна задача — одна сессия.**
- Утро / новая тема: новая сессия (`/clear` или новое окно). Claude читает ядро CLAUDE.md и Work queue; вспоминать
  прошлое не нужно — всё в файлах и git.
- Длинная задача: ближе к ~50 % контекста (`/context`) скажите «/compact, оставь задачу X и решения, выкинь отладку».
- Неудачная попытка: `/rewind` (Esc Esc) и одна фраза «не так, потому что …», вместо трёх кругов исправлений.
- Конец задачи: `/handoff` — ROADMAP отмечен, коммит сделан, следующий шаг записан. Важную незаконченную сессию
  назовите через `/rename`, вернуться к ней — `/resume`.

**Какой агент когда** (Claude запускает сам, но можно и попросить):

| Ситуация | Агент / скилл |
|---|---|
| поменялось что-то видимое | visual-qa (обязательно до «готово») |
| правки в корзине, оформлении, оплате | checkout-review + `/check` |
| перед коммитом крупного шага / рефакторинга | `/check` (внутри code-review) |
| после импорта каталога или переезда магазина | catalog-qa |
| перед запуском клиента и после деплоя | launch-check |
| вопросы денег, рынка, что продавать | market-analyst / automation-analyst |
| найти «где это в коде» | Explore (Claude сам) |

**Ревью перед push и деплоем.** Порядок: `/check` зелёный → Claude показывает 5–10 строк «что вошло» (по коммитам) →
вы пишете «пуш» → push → GitHub собирает → вы пишете `/deploy <sha>` → launch-check → короткий отчёт. Без вашего слова
push, `/deploy` и `pnpm release` не запускаются: после раздела 3.2 это проверяет сам харнесс.

**Раз в неделю (10 минут):** `/doctor prompt-audit` — устаревшие правила; `/skill-doctor` — неиспользуемые скиллы;
закрытое из Work queue — в архив. Заметили, что Claude повторил ошибку, — одна строка в нужное правило
`.claude/rules/…` или в Gotchas агента. Так проект «учится» без раздувания ядра.

**Порядок внедрения** (по одному коммиту на шаг): 3.2 settings + хук + typecheck → 3.1 разрез CLAUDE.md → 3.3 `/check`
и `/deploy` → 3.4 правки агентов → 3.5 архив ROADMAP. Новые агенты и скиллы подхватываются со следующей сессии.
