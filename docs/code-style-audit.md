<!-- Аудит стиля кода payload-shop (2026-12-15): где одно и то же сделано по-разному, счётчики, что выбрать стандартом, рискованные файлы и образцы. Только чтение, код не менялся. -->

# Аудит стиля кода: как написано сейчас

Объём: 834 файла `.ts/.tsx` в `src/` без миграций и `payload-types.ts` (~92,7 тыс. строк), 36 `.scss`, 6 `.css`.
Подсчёты сделаны grep и небольшим node-скриптом по аргументам вызовов Local API. Числа вида «N / M» означают «вхождения / файлы».

## 0. Кратко: что уже единообразно (оставить как есть)

| Правило | Состояние |
|---|---|
| Комментарий-шапка в каждом файле | **0 файлов без шапки** (ts/tsx/scss/css). Правило выполняется на 100 %. |
| Именованные экспорты | вне `app/` только **4** `export default`; 387 tsx-файлов только с именованными экспортами |
| `any` | фактически 0 (`: any` / `as any` / `<any>` в коде нет) |
| Админ-страницы | 12 из 13 views обёрнуты в `components/admin/ui/AdminPage` (Dashboard — это view Payload) |
| Хуки Payload → обновление кэша | `revalidatePath/Tag` из `next/cache` импортируют только `lib/revalidate.ts` и маршрут `/next/revalidate` |
| Роли | `can/allow/allowField` из `access/roles.ts` используются в 48 / 38 / 7 файлах; `req.user.roles.includes` вручную нигде нет |

## 1. Эндпоинты

Два вида: **Payload-эндпоинты** (24 файла, 70 путей: `collections/**`, `globals/**`, `lib/discounts/*`) и **Next-маршруты** (`route.ts`, 42 файла, из них 36 под `app/(app)/next/**`).

### 1.1 Форма ответа с ошибкой

| Вариант | Payload-эндпоинты | Next-маршруты |
|---|---|---|
| `fail(msg, status)` из `lib/api.server` → `{ ok:false, message }` | **12 файлов** | 0 |
| `Response.json({ ok:false, … })` вручную | 19 вхождений | **51** |
| `Response.json({ message })` без `ok` | 7 (`lib/discounts/adminEndpoints.ts:30,49,50,56,275,278`, `lib/discounts/usedBy.server.ts:35`) | 0 |
| `Response.json({ error })` | 1 (`collections/Remarks.ts:55`) | 7 (`next/spin/route.ts:43,49,77,128`, `next/delivery/route.ts:51`, `next/wayforpay/service/route.ts:17,21`) |
| `Response.json({}, { status: 403 })` | `collections/Subscribers.ts:28,36` | — |

Клиент читает ошибку то как `.message` (13 файлов), то как `.error` (`components/Promo/WheelPanel.tsx:126`), то как `errors[0]` от REST Payload (6).

**Стандарт:** `{ ok:false, message }` через `fail()`. `fail` не зависит от `PayloadRequest` — перенести в общий `lib/api.ts` и звать и из `route.ts`.
**Менять:** 12 Payload-файлов без `fail` + ~30 маршрутов (+ `WheelPanel` на клиенте).

### 1.2 Разбор тела запроса

| Вариант | Где | Счёт |
|---|---|---|
| `jsonBody<T>(req)` (lib/api.server) | Payload-эндпоинты | 8 вызовов |
| `((await req.json?.().catch(() => ({}))) ?? {}) as {...}` вручную | Payload-эндпоинты | **12 вызовов в 10 файлах**: `ChatKnowledge.ts`, `ChatThreads.ts`, `CheckoutDrafts.ts`, `Orders/endpoints/bulk.ts`, `manage.ts`, `Products/variantsEndpoint.ts`, `globals/AiSettings.ts`, `notifyEndpoints.ts:20` (свой `body()`), `ShopImport.ts`, `lib/discounts/adminEndpoints.ts` |
| `(await req.json().catch(() => null)) as {...} \| null` | Next-маршруты | 17 файлов; половина с фолбэком `null`, часть с `({})` (`next/revalidate`, `next/subscription`, `next/auth/resend`) |
| `routeId(req)` vs `Number(req.routeParams?.id)` | Payload | 7 файлов vs 1 (`collections/Remarks.ts:56`) |

Валидации-библиотеки нет (zod не подключён): поля приводятся вручную `Number()/String()/Array.isArray`, одинаковые «items → {product, variant, quantity}» написаны заново (`Orders/endpoints/manual.ts:25 itemsOf`, `next/cart/price`, `next/checkout`, `lib/checkout/lines.ts`).

**Стандарт:** один `jsonBody(req)` для `Request | PayloadRequest` (всегда объект, `{}` если не JSON) + маленькие приводилки в `lib/api.ts` (`int()`, `str(max)`, `ids()`, `cartItems()`). zod не добавлять: ручное приведение уже везде, проще дать ему одно место.
**Менять:** 10 + 17 = 27 файлов.

### 1.3 Проверка доступа

| Вариант | Счёт |
|---|---|
| `if (!can(req.user, job)) return fail('…', 403)` | **19** (доминирует) |
| `return deny()` — свой `deny` в файле | 10 (`Orders/endpoints/manual.ts:24` через `fail`; `lib/discounts/adminEndpoints.ts:30` — без `ok`) |
| `Response.json({ ok:false }, 403)` / `{ message }` / `{ error }` | 4 + 1 + 1 + 1 |
| Локальная обёртка с вводящим в заблуждение именем | `collections/Subscribers.ts:16` `const isAdmin = (u) => can(u, 'orders')` |
| Next-маршруты: `requireAdmin` (lib/http.server) | 1 файл (`next/store-access/admin`); остальные — `payload.auth()` + `isStaff` вручную (7) |

Шаблонные правила доступа `access/adminOnly`, `adminOnlyFieldAccess`, `isAdmin`, `adminOrSelf`, `isDocumentOwner`, `customerOnlyFieldAccess` живут на `checkRole(['admin'])` (используются в 1–4 местах каждое); `isAdminUser` из `access/utilities.ts` **не используется нигде**.
**Стандарт:** `can()` + `fail('Немає доступу', 403)` (или общий `denied()` в `lib/api`). Шаблонные правила переписать на `allow('…')` или оставить с пометкой «owner only». **Менять:** ~8 эндпоинт-файлов + 6 файлов `access/*`.

### 1.4 Где живут эндпоинты

- Прямо в файле коллекции/глобала: **15** (`AbTests`, `Categories`, `ChatKnowledge`, `ChatThreads`, `CheckoutDrafts`, `Remarks`, `Subscribers`, `Subscriptions`, `Suppliers`, `AdTracking`, `AiSettings`, `GoogleMerchant`, `SearchEngines`, `ShopApps`, `ShopImport`).
- Отдельным файлом рядом: **7** (`Orders/endpoints/*` ×4, `Products/variantsEndpoint.ts`, `Posts/coverEndpoint.ts`, `globals/notifyEndpoints.ts`).
- В `lib/`: **2** (`lib/discounts/adminEndpoints.ts`, `lib/discounts/usedBy.server.ts`).

**Стандарт:** `collections/<X>/endpoints.ts` (или папка `endpoints/` при 3+ файлах), логика — в `lib/*.server.ts`. Inline допустим для одного короткого (≤20 строк) эндпоинта. **Менять:** ~9 файлов (Categories 319 строк, Suppliers 248, AbTests 191, AiSettings, ShopImport, AdTracking, GoogleMerchant + 2 из lib).

### 1.5 Коды статусов
403 ×27, 400 ×26, 404 ×13, 429 ×13, 500 ×7, 409 ×5, 503 ×3, 401 ×3, 502 ×2. Разнобой: «нет доступа» и «чужой origin» оба 403; «не залогинен» то 401, то 403. **Стандарт:** 401 — нет пользователя, 403 — нет роли/origin, 400 — плохие данные, 409 — состояние не позволяет, 429 — лимит.

## 2. Где лежит серверная логика

| Где | Счёт | Пример |
|---|---|---|
| Хук в `lib/*.server.ts`, коллекция только подключает | **доминирует**: 11 экспортов `*Hook` в 9 lib-файлах + `trackChanges`, `refresh*` | `lib/emails.server.ts`, `lib/merchant/sync.server.ts`, `lib/productWatch.server.ts` |
| Именованный хук внутри файла коллекции | ~8 | `collections/Products/index.ts` (`prefillSpecs`, `keepSoldStock`, `readyToPublish`), `collections/Discounts.ts` (`followTemplate`, `checkFilled`, `dropBadges`) |
| Анонимная логика прямо в `hooks: {}` | 6 файлов | `collections/Subscribers.ts:72–90` (rate limit + синхронизация SendPulse + запись ошибки), `AbTests.ts:48–75`, `Users/index.ts:63,74`, `Remarks.ts`, `Reviews.ts` |
| `await import('@/lib/…')` внутри хуков/lib (обход циклических импортов) | **58 / 19 файлов** | `AbTests.ts:62,69` |

**Стандарт:** коллекция = схема + список хуков; тело хука длиннее 5 строк — в `lib/<тема>.server.ts`. **Менять:** 6 файлов. 58 динамических импортов — признак запутанного графа (lib ↔ collections ↔ payload.config); разбирать после переноса хуков.

### 2.1 `server-only` и суффикс `.server`
- `.server.ts` — 86 файлов; `import 'server-only'` — **0**, пакета в `package.json` нет. Причина понятна: `.server`-модули тянутся из `payload.config` (хуки, jobs) в `pnpm payload run`, vitest и скрипты, где `server-only` бросает ошибку вне условия `react-server`. **Не добавлять** `server-only`; вместо этого ESLint `no-restricted-imports` в файлах с `'use client'` для `*.server` (кроме `import type`).
- 20 клиентских файлов делают `import type` из `.server` (`OrderPanel/index.tsx:26` ← `placeOrder.server`, `bundles/BundleBuilder.tsx:35` ← `bundles.server`, `ThemeEditor/PageBuilder.tsx:15`). Безопасно, но типы, нужные клиенту, лучше держать в общем файле (`lib/checkout/types.ts`).
- Серверные модули **без** суффикса (Local API/секреты): `lib/ads/server.ts`, `lib/discounts/server.ts`, `lib/discounts/adminEndpoints.ts`, `lib/categoryTree.ts` (getPayload), `lib/checkout/lines.ts`, `utilities/getGlobals.ts`, `utilities/generatePreviewPath.ts`. `lib/storeAccess.ts` с `PAYLOAD_SECRET` — без суффикса намеренно (работает в proxy). **Переименовать:** 6 файлов.

### 2.2 Данные в страницах
14 из 43 `page/layout.tsx` и 20 серверных компонентов вне админки зовут `payload.find*` напрямую (`app/(app)/bundle/[slug]/page.tsx` — 5 запросов, `search/page.tsx`, `products/[slug]/page.tsx`, `blog/[slug]/page.tsx` — по 3). Остальные — через загрузчики `lib/*.server`. **Стандарт:** страница с 2+ запросами — загрузчик `lib/<x>.server.ts` (как `components/admin/Dashboard/data.server.ts`). ~6 страниц.

## 3. Payload Local API

528 вызовов (`payload.` и `req.payload.`): find 227, update 74, findGlobal 71, findByID 56, count 48, create 25, updateGlobal 14, delete 2.

| Параметр | Как сейчас | Стандарт |
|---|---|---|
| `overrideAccess` | `true` 436, `false` 35, **не указан 57** (в основном страницы: `bundle/[slug]/page.tsx:83,116`, `checkout/thank-you/page.tsx:45`, `next/catalog/facets/route.ts:22`, `next/spin/route.ts:46`) | всегда явно (в Local API умолчание — `true`, неявность опасна при копировании в эндпоинт) — 57 мест |
| `depth` | у чтений указан почти всегда; без него 13 (`blog/page.tsx:69`, `blog/[slug]/page.tsx:35,248,267`, `[slug]/page.tsx:26,122`) | всегда явно — 13 мест |
| `select` | у 207 из 356 чтений нет | на горячих путях (страницы, маршруты, ночные jobs) — да; в админ-действиях по одному документу можно без |
| «может не быть» | `findByID(...).catch(() => null)` **34 / 23 файла**; `disableErrors: true` — 1 | `disableErrors: true` (не глотает ошибки БД) |
| `findGlobal(...).catch(...)` | 16 | общий `getGlobal(slug)` с кэшем уже есть в `utilities/getGlobals.ts` — использовать его |
| `req` в записях | 110 из 123 записей без `req` | внутри хука передавать `req` (одна транзакция), учитывая правило из CLAUDE.md про `context` |
| `getPayload({ config })` | 107 вызовов в 91 файле | нормально (кэшируется); можно `getShopPayload()` ради одной строки импорта |

**Сырой SQL:** 8 lib-файлов (`ab.server.ts:102,162`, `analytics.server.ts:30`, `catalog/scope.server.ts:64`, `categories/tree.server.ts:73`, `customers.server.ts:67`, `orders/periodOrders.server.ts:33`, `search/fuzzy.server.ts:76`, `discounts/adminEndpoints.ts:59`) каждый сам пишет `(payload.db as { name?: string }).name === 'sqlite'` и `(payload.db as unknown as { drizzle: … }).drizzle`. Помощник `isSqlite` есть только приватно в `lib/db/optimize.server.ts:10`. **Стандарт:** `lib/db/sqlite.server.ts` → `sqliteOf(payload): Drizzle | null`. **Менять:** 10 файлов (это же снимет ~12 из 32 `as unknown as`).

## 4. Ошибки и логирование

| Вариант | Счёт | Комментарий |
|---|---|---|
| `payload.logger.error/warn/info` | **65 / 41** (+13 через `req.payload.logger`) | доминирует в lib |
| `console.error` | 13 / 10 — почти все в `route.ts` (`next/checkout/route.ts:104,121,142`, `next/delivery/route.ts:39,50`, `next/reviews/route.ts:40`, …) | заменить на `payload.logger` (у маршрута payload уже есть) — **10 файлов** |
| `console.log/info/warn` | `lib/db/slowLog.server.ts:24`, `lib/notify.server.ts:16`, `blocks/Form/Component.tsx:133` | первые два намеренные (до инициализации логгера) |
| `.catch(() => null/undefined/{}/[]/false)` | **182 / 118** | часть — «нет документа» (см. §3), часть прячет реальные ошибки |
| `.catch(() => {})` (fire-and-forget) | 44 / 35 | `lib/checkbox.server.ts:147` (запись `receiptError`), `lib/checkout/refund.server.ts:204` (очередь) — норм; но без лога теряется причина |
| пустой `catch {}` | 11 / 9 | все про localStorage/DOM (`Cart/cartDrawer.ts:42`, `subscription/useSubs.ts:16`) — допустимо; ещё 37 `catch {` с комментарием на следующей строке |
| `try {` | 246 / 164 | |

**Стандарт:** сервер — только `payload.logger` (формат `'<тема>: <сообщение>'`, как уже в маршрутах); фоновые обещания — `void x.catch(logTo(payload, 'тема'))` вместо `.catch(() => {})`; «может не быть» — `disableErrors`. Пустой `catch {}` — только вокруг localStorage/JSON.parse.

## 5. Клиентские компоненты

### 5.1 Загрузка данных
SWR/react-query нет. 85 клиентских файлов зовут `fetch`, в **36** — прямо в `useEffect` (`app/(app)/wishlist/WishlistGrid.tsx`, `blocks/ForYou/ForYouRow.tsx`, `admin/AbPanel/index.tsx`, `admin/Discounts/CheckPanel.tsx` ×2). Отмена: `AbortController` — 5 файлов, флаг `live/cancelled` — 4 (образец `checkout/useCodGuard.ts`), у остальных ~27 нет защиты от гонок.
Локальные обёртки над fetch в админке — **10 копий**: `admin/AiWriters/index.tsx:20 call`, `CategoryTree/TreeClient.tsx:31 post`, `GoogleCategoryField/index.tsx:15 getJson`, `MerchantPanel/index.tsx:28 call`, `NewOrder/NewOrderForm.tsx:40,46 getJson/post`, `NotifySettings/index.tsx:16 call`, `OrderPanel/EditDialog.tsx:19 call`, `Recovery/RecoveryActions.tsx:58 post`, `ThemeEditor/PageBuilder.tsx:62 api`. `credentials: 'include'` написан руками 83 раза, `res.ok`-проверок 108.

**Стандарт:** `lib/client/api.ts` → `api<T>(url, body?)` (credentials, JSON, `{ok:false,message}` → `throw new Error(message)`) + хук `useJson<T>(url | null)` с AbortController и «старое значение, пока грузится новое» (как в useCodGuard). Без новой зависимости. **Менять:** 10 обёрток + 36 эффектов (поэтапно).

### 5.2 setState в эффектах и линт
`pnpm lint`: **8 ошибок, 6 предупреждений**:
- `react-hooks/set-state-in-effect`: `components/LivePreviewListener/index.tsx:12`, `admin/ThemeEditor/Editor.tsx:219`, `admin/ThemeEditor/PageBuilder.tsx:129` (чтение `location.search` → начальное состояние через ленивый `useState(() => …)`);
- `Cart/CartModal.tsx:313` — присваивание переменной модуля внутри компонента (→ `useRef`);
- `admin/Discounts/UsedBy.tsx:76,79` — `<a>` на `/admin/...` (по 2 ошибки на строку) → `Link`;
- предупреждения: `<img>` в `admin/BlogCover/index.tsx:98`, `admin/NewOrder/NewOrderForm.tsx:270,285`; неиспользуемый `payType` в `admin/OrderPanel/index.tsx:88`; выражение-оператор в `lib/discounts/usedBy.server.ts:14` и `scripts/scale.mjs:138`.
Глушилки: `eslint-disable` 91 / 55 файлов — 55 про `no-img-element` (норма для своих `sizedImage`), **20 про `react-hooks/exhaustive-deps`** (кандидаты на баги), 7 `ban-ts-comment`.

### 5.3 Большие компоненты (>400 строк: 35 файлов во всём src, >300: 64)

| Файл | Строк | useState / useEffect / fetch | Что вынести |
|---|---|---|---|
| `components/Remarks/Layer.tsx` | 952 | 19 / 9 / 3 | `useRemarks` (загрузка/отправка), `Picker`, `Pin`, `RemarkForm`; вычисление CSS-пути в `lib/remarks` |
| `components/bundles/BundleBuilder.tsx` | 952 | 13 / 0 / 0 | `useBundleState` (выбор, пресеты, подарок), `TierBar`, `SlotGrid`, `PresetList` |
| `components/filters/ProductFilters.tsx` | 900 | 8 / 4 / 1 | URL-состояние → `useFilterState`; телефонная шторка и сайдбар — отдельные файлы |
| `components/admin/ThemeEditor/Editor.tsx` | 727 | 16 / 4 / 3 | вкладки (цвета, шрифты, логотип) по файлам, `useThemeDraft` |
| `blocks/ShortVideos/Component.client.tsx` | 687 | 8 / 6 / 0 | плеер-оверлей и лента отдельно, `useVideoQueue` |
| `components/Chat/ChatWindow.tsx` | 545 | 10 / 6 / 5 | `useChatThread` (опрос, отправка, оценка), форма контакта |
| `components/Cart/CartModal.tsx` | 542 | 3 / 2 / 0 | ошибка линта; блоки «рекомендации», «итоги» уже частично в CartSets |
| `components/ProductCard/QuickView.tsx` | 532 | 5 / 3 / 2 | переиспользовать `useBuyBox`/`useProductSelection` вместо своей логики |
| `components/quiz/QuizClient.tsx` | 493 | 9 / 2 / 2 | `useQuiz` (шаги, ИИ-подбор с таймаутом) |
| `components/admin/NewOrder/NewOrderForm.tsx` | 474 | **20** / 2 / 1 | `useReducer` для формы; поиск товаров и покупателя — хуки |
| `components/subscription/SubscriptionManage.tsx` | 427 | 9 / 2 / 1 | `useSubscriptionActions` |

## 6. Типы

| Шаблон | Счёт | Примеры |
|---|---|---|
| `as unknown as` | 32 / 23 | `lib/ai/writers.server.ts:55,200,221` (документ Payload → свой `Doc`), сырой SQL (§3) |
| `as never` | 61 / 35 | `lib/seo/generate.server.ts:57,105,122` (Lexical), `lib/migration/import.server.ts` ×5, `Products/index.ts:193` (`productWatchHook as never`) |
| `as Record<string, unknown>` | 46 / 28 | разбор тел запросов (уйдёт с `jsonBody`) |
| `!.` | 64 / 35 | |
| `@ts-ignore` / `@ts-expect-error` | 7 / 2 + 1 | шаблонные: `blocks/RenderBlocks.tsx:181,184,204,217`, `components/AdminBar/Bar.tsx:34,54,57`; `blocks/LeadForm/Component.tsx:90` |
| Свой `type Doc` | 7 файлов | вместо `Product`/`Post` из payload-types |
| Типы «строки корзины/заказа» `*Line` | **21 тип** | `{ product: number; variant: number \| null; quantity: number }` заново в `admin/Discounts/CheckPanel.tsx:18`, `admin/NewOrder/NewOrderForm.tsx:21`, `order/RepeatOrderButton.tsx:15`, `lib/ads/server.ts:91`, `lib/checkout/drafts.server.ts:30`, `lib/bundles.ts:33`, `lib/discounts/engine.ts:82,93` |

`@/payload-types` импортируют 173 файла; дубли сущностей редки (`Variant` в `admin/VariantsEditor`, `Media` в `admin/GalleryRowLabel`, `Product` в `admin/Assistant/Board.tsx`).
**Стандарт:** `lib/checkout/types.ts` — `CartItemInput`, `PricedLine`, `OrderLine` (из placeOrder) — клиент берёт типы оттуда; `Doc` → `Pick<Product, …>`. **Менять:** ~12 файлов.

## 7. Имена файлов и папок

| Что | Счёт |
|---|---|
| `.ts` в camelCase | 406 (доминирует) |
| компоненты PascalCase.tsx | 259 + 115 `index.tsx` |
| kebab-case | только `not-found.tsx` (требование Next) |
| строчные компоненты | `components/ui/*` (10, shadcn), `checkout/ui.tsx`, `Grid/tile.tsx`, `OrderPanel/shared.tsx`, `catalog/categoryPage.tsx`, `blocks/lazy.tsx`, `utilities/emphasis.tsx` |
| папки в `components/` | PascalCase 35 (`Cart/`, `Header/`) vs строчные-фичевые 19 (`checkout/`, `product/`, `filters/`) |
| клиентская половина | `Component.client.tsx` 5, `XxxClient.tsx` 9, `Client.tsx` 2 (`AdPixels/`, `FloatingContact/`), `index.client.tsx` 1 (`Header/`) |
| `'use client'` | после шапки 264, первой строкой 11 (оба корректны) |

**Стандарт:** папка-компонент `PascalCase/index.tsx`; фичевые папки строчные (`checkout/`, `product/`) с PascalCase-файлами внутри — так и оставить, это уже две трети. Клиентская половина — `XxxClient.tsx` (5 `Component.client.tsx` в блоках шаблона можно не трогать). Строчные `.tsx`, кроме `ui/`, переименовать в PascalCase — **6 файлов**.

## 8. Стили

| Где | Как |
|---|---|
| Витрина | Tailwind в `className` (363 tsx, `cn()` в 159), токены и hook-классы в `app/(app)/globals.css`, 5 обычных css (`Cart/cart.css`, `filters/filters.css`, `Header/index.css`, `Promo/wheel.css`, `Remarks/admin.css`) |
| Админка | SCSS (35 файлов) + BEM-префиксы на компонент (`theme-editor__` 56, `orders-list__` 53, `shop-dash__` 35, `cat-tree__` 27…) + общий набор `op-*` |
| `op-*` | определены в **`admin/OrderPanel/index.scss` (28 классов)** и `admin/ui/controls.scss` (20); `AdminPage.tsx` импортирует `../OrdersList/index.scss` ради заголовка страницы |
| Использование `op-*` | 49 из 96 админских tsx; 11 папок со своим scss без `op-*` (`Analytics`, `ChangeHistory`, `MerchantPanel`, `SmsPanel`, `ThemeEditor`…); 23 мелких поля/ячейки без scss и без `op-*` (`LinkUrlField`, `GoogleCategoryField`, `NotifySettings`, `WheelFields`) — на inline-стилях |
| `style={{…}}` | 223 / 82 файла (40 в админке; `NotifySettings` 11, `LinkUrlField` 11, `GoogleCategoryField` 10) |

**Стандарт:** витрина — Tailwind + переменные темы (как сейчас). Админка — `op-*` как единственный набор контролов: перенести их из `OrderPanel/index.scss` и `OrdersList/index.scss` в `admin/ui/kit.scss` (импорт один раз в `custom.scss`); свой BEM только для раскладки страницы; `style={{}}` только для вычисляемых значений. **Менять:** 2 scss (перенос) + ~11 папок (свои кнопки/бейджи → `op-*`) + ~15 файлов с inline-стилями.

## 9. Дубли помощников

| Тема | Официальный | Копии |
|---|---|---|
| Деньги | `lib/currency.ts formatUAH` (50 файлов), `lib/admin/format.ts uahWhole/uahExact` (20) | `admin/AbPanel/index.tsx:19`, `admin/SubscriptionPanel/index.tsx:19`, `admin/ShopImportPanel/index.tsx:18`, `admin/Analytics/Interactive.tsx:17`, `lib/checkout/codGuard.ts:32`, `lib/discounts/engine.ts:147 money`, `Orders/endpoints/export.ts:37`, `lib/seo/generate.server.ts:43`. Фиды/Merchant (`feeds.server.ts:232`, `merchant/sync.server.ts:35`) — другой формат, оставить |
| Даты / Киев | `lib/admin/format.ts kyivTime/kyivFull`, `lib/analytics.server.ts kyivDay`, шаблонный `utilities/formatDateTime.ts` | `'Europe/Kyiv'` литералом **32 / 27 файлов**, `toLocaleDateString` 25 / 20, `toLocaleString('uk-UA', {` 23; `lib/changeLog.server.ts:13 kyivDate`. Нужен `lib/dates.ts` (без `.server`, чтобы брал клиент) |
| Телефон | `lib/checkout/options.ts formatPhone/digits` | `lib/sms.server.ts:61 smsPhone`, `lib/chat.server.ts:38 normalizeContact`, `lib/ads/server.ts:80 phoneDigits`, `lib/customers.server.ts:57`, `Orders/listQuery.ts:48`, `next/checkout/route.ts:63`, `admin/NewOrder/NewOrderForm.tsx:85`, `admin/OrderPanel/index.tsx:101`, `admin/Recovery/RecoveryActions.tsx:122`. Нужен `lib/phone.ts` (`phoneDigits`, `phone380`, `formatPhone`) |
| Множественное число | `lib/plural.ts` (20 файлов) | `app/(app)/bundle/page.tsx:22`, `account/WishlistList.tsx:37`, `admin/ShopImportPanel/index.tsx:20`, `InfoVisual/index.tsx:313`, `order/OrderDetails.tsx:29`, `lib/changeLog.server.ts:92`, `lib/checkout/carriers.server.ts:174` |
| Экранирование HTML | `lib/html.ts esc` | `admin/OrderPanel/print.ts:8`, `lib/feeds.server.ts:63 escHtml` |
| Подпись ссылок HMAC | — | **6 копий** `createHmac('sha256', process.env.PAYLOAD_SECRET ?? '')`: `buyerTelegram.server.ts:29`, `managerEmails.server.ts:61`, `productWatch.server.ts:37`, `reorder.server.ts:30`, `reviewAsk.server.ts:31`, `subscriptions.server.ts:66`. Фолбэк `?? ''` подписывает пустым ключом, если секрета нет. Нужен `lib/signed.server.ts` (`signRef(kind, value)`, `checkRef`, падает без секрета) |
| fetch-обёртки | — | 10 копий в админке (§5.1) |
| SQLite-доступ | приватный `isSqlite` в `db/optimize.server.ts` | 9 копий (§3) |

## 10. Сводная таблица решений

| # | Тема | Доминирует сейчас | Стандарт | Файлов менять |
|---|---|---|---|---|
| 1 | Ошибка эндпоинта | `{ok:false,…}` вручную | `fail()` из общего `lib/api.ts` | ~42 |
| 2 | Тело запроса | ручной `req.json().catch` | `jsonBody()` + приводилки | 27 |
| 3 | Отказ в доступе | `can()` + `fail(403)` | то же везде | ~8 (+6 access/*) |
| 4 | Место эндпоинтов | inline в коллекции | `collections/<X>/endpoints.ts` | ~9 |
| 5 | Логи | `payload.logger` | только он | 10 |
| 6 | «Может не быть» | `.catch(() => null)` | `disableErrors: true` | 23 |
| 7 | Local API | `overrideAccess`/`depth` явно | всегда явно | ~25 (70 вызовов) |
| 8 | Сырой SQL | копия каста в каждом файле | `lib/db/sqlite.server` | 10 |
| 9 | Хуки | в `lib/*.server` | тело хука не в коллекции | 6 |
| 10 | Клиентский fetch | `fetch` в `useEffect` | `api()` + `useJson()` | 10 + 36 |
| 11 | Типы строк заказа | 21 свой тип | `lib/checkout/types.ts` | ~12 |
| 12 | Админ-стили | свой scss + `op-*` | `op-*` в `admin/ui/kit.scss` | ~28 |
| 13 | Деньги/даты/телефон/plural/HMAC | официальные + копии | только официальные | ~45 |
| 14 | Имена | PascalCase/camelCase | + `XxxClient.tsx`, без строчных tsx | 6 (+3 переименования) |
| 15 | Серверные модули без суффикса | — | `.server.ts` + ESLint-запрет импорта в client | 6 + конфиг |
| 16 | Линт | 8 ошибок | 0 | 6 |

## 11. 15 самых рискованных файлов для рефакторинга

| # | Файл | Строк | Почему |
|---|---|---|---|
| 1 | `src/globals/CheckoutSettings.ts` | 1139 | ~108 полей ~15 фич (бонусы, SMS, codGuard, reorder, reviewAsk, курс, вместе, фиск.) в одном глобале; любое поле = риск перестройки таблицы SQLite (см. CLAUDE.md) |
| 2 | `src/lib/checkout/placeOrder.server.ts` | 530 | деньги, склад, скидки, подписки, staff/renewal в одной функции с 5 параметрами; 19 экспортов, типы берёт клиент |
| 3 | `src/lib/discounts/engine.ts` | 614 | ядро цен (наборы, объём, подарки, подписка), 26 экспортов; общий для клиента и сервера |
| 4 | `src/lib/subscriptions.server.ts` | 623 | состояние, HMAC-ссылки, напоминания, продления, хук — 23 экспорта |
| 5 | `src/lib/discounts/server.ts` | 440 | серверная цена корзины без суффикса `.server`; Local API |
| 6 | `src/collections/Products/index.ts` | 505 | схема + 7 цепочек хуков + эндпоинты + `as never`; центр кэша ISR |
| 7 | `src/collections/Orders/checkoutFields.ts` | 534 | все поля заказа; `access.update:false` — правила состояния держатся на нём |
| 8 | `src/collections/Orders/endpoints/manage.ts` | 287 | все действия менеджера над заказом; ручной разбор тела |
| 9 | `src/lib/discounts/adminEndpoints.ts` | 304 | эндпоинты в lib, свой формат ошибок `{message}`, сырой SQL с кастом |
| 10 | `src/components/Remarks/Layer.tsx` | 952 | 19 useState, 9 эффектов, 3 fetch, DOM-вычисления |
| 11 | `src/components/bundles/BundleBuilder.tsx` | 952 | вся логика конструктора наборов внутри компонента |
| 12 | `src/components/filters/ProductFilters.tsx` | 900 | URL-состояние, сайдбар, шторка, серверные фасеты |
| 13 | `src/components/admin/ThemeEditor/Editor.tsx` | 727 | 16 useState, postMessage в iframe, ошибка линта |
| 14 | `src/components/Cart/CartModal.tsx` | 542 | ошибка линта (переменная модуля), путь покупки |
| 15 | `src/lib/chat.server.ts` | 463 | сообщения, Telegram-ответы, лимиты, нормализация контакта, ИИ — всё вместе |

Порядок работы: сначала чистые помощники (§9, §3 SQL, `lib/api.ts`) — они меняют много файлов, но механически; потом эндпоинты; файлы 1–9 трогать только под тесты (`pnpm test:int`, `pnpm test:smoke`), 10–14 — с visual-qa.

## 12. 5 образцов для копирования

| Файл | Образец чего |
|---|---|
| `src/lib/api.server.ts` | общие помощники эндпоинтов: `fail`, `jsonBody`, `routeId` — короткие, с JSDoc |
| `src/collections/Orders/endpoints/manual.ts` | Payload-эндпоинт: шапка со списком путей и форм ответа, `can` + `deny()` через `fail`, `jsonBody`, явные `depth/select/overrideAccess`, логика в lib |
| `src/lib/checkout/stageRules.ts` | правило в одном месте: чистый TS без Payload, общий для панели, эндпоинтов и тестов (`tests/int/stageRules.int.spec.ts`) |
| `src/components/checkout/useCodGuard.ts` | клиентский хук загрузки: debounce, флаг `live` против гонок, старое значение до нового ответа, колбэк через ref |
| `src/components/admin/ui/AdminPage.tsx` | шаблон админ-страницы: проверка роли → `NoAccess`, заголовок, действия; данные грузит view |

Также хороши: `src/lib/http.server.ts` (IP, origin, лимиты), `src/lib/revalidate.ts`, `src/lib/safeFetch.server.ts`.
