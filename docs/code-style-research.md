<!-- Исследование (2026-12-15): лучшие практики 2025–2026 для стека payload-shop (Next 16, React 19, TS, Payload 3.95, Tailwind 4, SQLite, vitest, Playwright) — основа для будущего скилла «код-стиль». Только выводы и источники, код не менялся. -->

# Код-стиль payload-shop: что советуют сейчас и что из этого брать

Стек по package.json: next 16.4.6 (Turbopack), react 19.2.9, typescript 5.7.2 (strict), payload 3.95.0 + db-sqlite,
tailwindcss 4.3.5, vitest 4.0.18, @playwright/test 1.63, eslint 9 + eslint-config-next 16.4.6, prettier 3
(singleQuote, без `;`, printWidth 100). `reactCompiler` и `cacheComponents` в next.config НЕ включены.

**Замер проекта (2026-12-15):** 1048 файлов в src; `eslint .` — 8 ошибок / 6 предупреждений (3 × set-state-in-effect,
1 × globals, 4 × no-html-link-for-pages, 3 × no-img-element…); 56 файлов с `eslint-disable` (20 × exhaustive-deps,
7 × ban-ts-comment); `any` — 4 места; 40 файлов > 400 строк, 69 > 300 (самые большие: ProductFilters 900,
BundleBuilder 952, Remarks/Layer 952, CheckoutSettings 1139); `server-only` — 0 файлов (сервер помечен суффиксом
`.server.ts`); zod не в зависимостях (есть транзитивно 4.x); 17 int-тестов; `'use client'` — 276 файлов,
`'use server'` — 2; `unstable_cache` / `'use cache'` — 25 мест. tsc: 0 ошибок сейчас, с
`noUncheckedIndexedAccess` — 616 ошибок в 123 файлах.

Обозначения: ✅ подходит · ◐ частично · ✗ нет.

---

## 1. Фронтенд (Next 16 + React 19)

**1.1 Серверные компоненты по умолчанию, `'use client'` — как можно ниже.**
Что делать: страница/секция — серверный компонент; клиентским делаем только интерактивный «листок» (кнопка, форма,
слайдер). Серверный контент внутрь клиентской обёртки передаём через `children`. Провайдеры — как можно глубже.
Почему: всё, что импортирует `'use client'`-файл, уходит в бандл; меньше JS — быстрее LCP/INP.
Источник: https://nextjs.org/docs/app/getting-started/server-and-client-components
Нам: ◐ — 276 клиентских файлов, многие блоки целиком клиентские; правило «новое — сервер, клиент — листок» дёшево.

**1.2 В клиентский компонент — только нужные поля (DTO), не весь документ Payload.**
Что делать: `<Buy price={p.price} stock={p.inventory} />`, а не `product={product}`; для больших объектов — тип
`Pick<Product, …>` или свой маленький тип.
Почему: пропсы сериализуются в RSC-payload внутри HTML (вес страницы) и могут утечь служебные поля.
Источник: https://nextjs.org/docs/app/guides/data-security
Нам: ◐ — ProductBuyBox получает весь `Product`; менять точечно, при переписывании.

**1.3 Кэш: теги + `revalidateTag(tag, 'max')`, а не путь/expire 0.**
Что делать: читаемые данные — с тегом (`unstable_cache(..., { tags })` сейчас; `'use cache'` + `cacheTag` при
переходе на cacheComponents); после записи — `revalidateTag(tag, 'max')` (stale-while-revalidate). Однопараметровый
`revalidateTag(tag)` устарел. `updateTag` — только из Server Actions (read-your-own-writes).
Почему: страницы обновляются при визите, без «грозы» перерендеров; поведение предсказуемо.
Источник: https://nextjs.org/docs/app/api-reference/functions/revalidateTag , https://nextjs.org/docs/app/api-reference/functions/cacheTag
Нам: ✅ — уже так (`@/lib/revalidate`, `'max'`); в стиль: «всегда 2 аргумента, тег = имя коллекции/сущности».
`cacheComponents` — ✗ пока: большая миграция ISR-страниц, пользы для одного VPS мало.

**1.4 `after()` — для логов/аналитики, не для денег и писем.**
Что делать: `after(() => track(...))` в route handler / server function; обязательное (письма, оплата) — в Payload
jobs. В серверном компоненте `cookies()/headers()` читать ДО `after`.
Почему: `after` — best-effort, без повторов, умирает с процессом.
Источник: https://nextjs.org/docs/app/api-reference/functions/after
Нам: ✅ — совпадает с текущей схемой (jobs для писем/ночных задач, `after` в revalidate-обёртке).

**1.5 Эффекты под правилами React Compiler.**
Что делать:
- производное значение — считать в рендере (`const total = …`), не `useState + useEffect`;
- сброс состояния при смене сущности — `key={id}` на компоненте;
- «подправить состояние при смене пропа» — в рендере через `prev`-состояние, не в эффекте;
- реакция на действие пользователя — в обработчике события, не в эффекте;
- подписка на браузер (`matchMedia`, `localStorage`, онлайн) — `useSyncExternalStore`;
- `useRef` не читать/писать во время рендера (правило `refs`), не мутировать внешние переменные в рендере (`globals`);
- fetch в эффекте допустим, но с отменой (`ignore`/`AbortController`).
Почему: правила `set-state-in-effect`, `refs`, `purity`, `immutability`, `globals`, `static-components` входят в
`recommended` eslint-plugin-react-hooks 7 (и в eslint-config-next 16); код, который их нарушает, компилятор не
оптимизирует и он часто даёт лишний рендер / мигание.
Источник: https://react.dev/learn/you-might-not-need-an-effect , https://react.dev/reference/eslint-plugin-react-hooks
Нам: ✅ — 3 ошибки set-state-in-effect и 20 `eslint-disable exhaustive-deps` — первые кандидаты; `useMediaQuery`
(utilities/useBrowser) проверить, что он на `useSyncExternalStore`.

**1.6 Логика — в хуках, вид — в компонентах.**
Что делать: компонент «вида» ≤ ~200 строк JSX; данные/расчёты — в `useXxx` рядом (`./useBuyBox`), чистые функции —
в `lib/` (тестируются без React). Хук — когда есть состояние/эффект; без них — обычная функция, не хук.
Почему: компилятор и тесты любят чистые функции; слоты клиентов переиспользуют хук, меняя вид.
Источник: https://react.dev/learn/reusing-logic-with-custom-hooks
Нам: ✅ — уже правило проекта (useBuyBox, useCartDrawer); дописать лимит размера.

**1.7 Формы: Server Action vs route handler.**
Что делать: публичный API, вебхуки (WayForPay), `sendBeacon`, всё, что зовут не только из нашего React — route
handler / Payload endpoint. Server Actions — для форм только нашего UI, с `useActionState` (+ `pending`), и с
проверкой прав и валидацией ВНУТРИ action (это публичный POST).
Почему: так советуют доки; action доступен прямым POST, проверка страницы его не защищает.
Источник: https://nextjs.org/docs/app/guides/forms , https://nextjs.org/docs/app/guides/data-security
Нам: ◐ — у нас 2 action, всё на `/next/*` и Payload endpoints; менять не нужно. В стиль: «новые мутации — route
handler / endpoint как сейчас; action только для простой формы без внешних клиентов».

**1.8 Структура и имена файлов.**
Что делать: компоненты `PascalCase.tsx`, хуки `useXxx.ts`, утилиты `camelCase.ts`; серверные модули — суффикс
`.server.ts` + `import 'server-only'`; одна папка = одна фича (components/checkout/*: страница, шаги, хуки рядом);
маршрут `app/` тонкий — читает данные и рендерит компонент из `components/`.
Почему: colocation + явная граница сервер/клиент; это то, что Next рекомендует (`server-only`).
Источник: https://nextjs.org/docs/app/getting-started/project-structure
Нам: ✅ — так и есть; добавить `server-only` (см. 3.5).

**1.9 Типизация пропсов.**
Что делать: `type XxxProps = { … }` над компонентом, деструктуризация в сигнатуре; `children: React.ReactNode`;
расширение нативного элемента — `React.ComponentProps<'button'> & {…}`; без `React.FC`.
Почему: проще дженерики и defaultProps, единый вид.
Источник: https://react.dev/learn/typescript
Нам: ✅ — в основном уже так (`{ product }: { product: Product }` для 1–2 пропсов допустимо инлайн).

**1.10 Доступность — минимум.**
Что делать: кнопка = `<button type="button">`, ссылка = `<Link>`; у полей `<label htmlFor>`; иконка-кнопка с
`aria-label`; ошибки форм — `aria-live="polite"`/`aria-describedby`; диалоги на Radix (фокус, Esc); видимый
`focus-visible`; `alt` у картинок (пустой у декоративных).
Почему: WCAG 2.2 AA; eslint-config-next включает часть jsx-a11y.
Источник: https://nextjs.org/docs/architecture/accessibility , https://www.w3.org/WAI/WCAG22/quickref/
Нам: ✅ — дёшево как правило ревью; jsx-a11y в «strict» не включать (шумно).

**1.11 Tailwind 4.**
Что делать: порядок классов — автоматически `prettier-plugin-tailwindcss` (`tailwindStylesheet: ./src/app/(app)/globals.css`,
`tailwindFunctions: ["cn","cva"]`); канонические классы (`pnpm tw:canonical`); цвета/радиусы только через
переменные темы (`--primary`, `--btn-radius`); два конфликтующих класса на одном элементе — нельзя, условные — через
`cn()`; варианты компонента — `cva`; повтор — сначала цикл/компонент, свой CSS-класс (`@layer components`) — когда
это один элемент с хуками темы (`.product-card`).
Почему: официальная позиция Tailwind по дублированию и конфликтам.
Источник: https://tailwindcss.com/docs/styling-with-utility-classes , https://github.com/tailwindlabs/prettier-plugin-tailwindcss
Нам: ✅ — плагин сортировки даст большой одноразовый дифф (см. 4.3).

---

## 2. Бэкенд (Payload 3)

**2.1 Бизнес-логика — в `lib/*.server.ts`, хук — тонкий вызов.**
Что делать: хук/endpoint собирает вход (`req`, `doc`) и зовёт функцию из lib; правила (стадии заказа, цены, склад)
— чистые функции без Payload, отдельно — функции с Local API.
Почему: правило тестируется vitest без сервера; одно правило для панели, endpoint и хука.
Источник: https://payloadcms.com/docs/hooks/overview (хуки — только сервер; тяжёлое — в jobs)
Нам: ✅ — уже так (stageRules, placeOrder, stock.server). Закрепить как обязательное.

**2.2 Какой хук для чего.**
Что делать: изменить сохраняемый документ — `beforeChange` (возвращаем data); побочные эффекты после записи —
`afterChange`; `beforeRead/afterRead` — ничего тяжёлого (вызываются на каждое чтение); долгое и «должно дойти» —
Payload jobs. Хук, который должен повлиять на ответ, — `async` и `await`; не возвращающий Promise не ждут.
Почему: прямо из доков.
Источник: https://payloadcms.com/docs/hooks/overview
Нам: ✅.

**2.3 `req` во вложенные вызовы — но помнить про SQLite.**
Что делать: внутри хука Local API вызывать с `req` (общий контекст, пользователь, транзакция там, где она есть); не
передавать `req` в вызов, который не `await`-ится. На SQLite транзакции выключены (`transactionOptions: false` по
умолчанию) и включать их не советуют → атомарности НЕТ, поэтому критичное (склад, деньги) — через нашу очередь
`oneAtATime` и перечитывание из БД.
Почему: доки Payload о транзакциях и Local API.
Источник: https://payloadcms.com/docs/database/transactions , https://payloadcms.com/docs/local-api/overview
Нам: ✅ — совпадает с текущей архитектурой; плюс уже записанное «не давать одновременно `req` и свой `context`».

**2.4 `context` против рекурсии и для обмена между хуками.**
Что делать: флаг в `context` (`context.skipXxx`) при update того же документа из `afterChange`; дорогое значение,
посчитанное в `beforeChange`, класть в `context` для `afterChange`. Ключи контекста — константами в одном месте.
Источник: https://payloadcms.com/docs/hooks/context
Нам: ✅ (changeSource, supplierSync уже так); ◐ — ключи разбросаны строками.

**2.5 Local API: права и объём явно.**
Что делать: по умолчанию `overrideAccess: true` (права НЕ проверяются) — в коде для покупателя/менеджера передавать
`user` + `overrideAccess: false`, либо проверять роль самим (`can(user, job)`) и писать `overrideAccess: true`
явно; всегда `depth: 0` (или нужный минимум), `select` для списков, `pagination: false` когда не нужен count.
Почему: доки; лишний depth — главный источник медленных запросов.
Источник: https://payloadcms.com/docs/local-api/overview
Нам: ✅ — в стиль: «`overrideAccess` и `depth` пишем всегда явно» (легко проверять глазами и grep).

**2.6 Права: одна точка.**
Что делать: каждое operation коллекции/глобала/поля — через `allow(job)`/`allowField(job)`; endpoint начинается с
проверки `can(req.user, job)` → 403. Доступ, возвращающий `Where`, — для «свои документы».
Почему: custom endpoints не аутентифицированы по умолчанию.
Источник: https://payloadcms.com/docs/access-control/overview , https://payloadcms.com/docs/rest-api/overview#custom-endpoints
Нам: ✅ — уже правило (roles.ts).

**2.7 Endpoint: форма одна для всех.**
Что делать: порядок — права → id/тело (`routeId`, `jsonBody`) → валидация (схема) → вызов lib → `Response.json`.
Ошибки — `fail(message, status)` с украинским текстом; неожиданное — `try/catch` на верхнем уровне с логом
`payload.logger.error({ err, … })` и 500 без деталей. Большой файл с `action`-свитчем — разбить: один action = одна
функция-обработчик в карте `{ stage, paid, cancel, … }`. CORS — `headersWithCors` только если зовут с чужого домена.
Почему: доки (тело не парсится само, права — на нас) + читаемость.
Источник: https://payloadcms.com/docs/rest-api/overview#custom-endpoints
Нам: ✅ — fail/jsonBody/routeId уже есть; manage.ts — пример, где карта действий упростит.

**2.8 Ошибки валидации полей — `ValidationError`/`APIError` с `req.t`.**
Что делать: в хуках коллекций бросать `ValidationError` (поле + текст) или `APIError(message, status)`; в lib —
возвращать результат (см. 3.4), а в хуке превращать в исключение.
Источник: https://payloadcms.com/docs/hooks/collections (ошибки прерывают операцию)
Нам: ✅ — уже записано в CLAUDE.md.

**2.9 Админ-компоненты.**
Что делать: серверные по умолчанию (получают `payload`, `i18n`), клиентские — только интерактив; `useFormFields`
вместо `useFields`; в админке импорт из корня `@payloadcms/ui`; после нового компонента — `generate:importmap`;
все пакеты Payload — одной версии.
Источник: https://payloadcms.com/docs/custom-components/overview
Нам: ✅.

**2.10 Тесты бизнес-правил.**
Что делать: чистые правила — vitest без БД (как stageRules); то, что пишет в БД, — скрипт-проверка на копии БД
(как cod-guard-check) или int-тест через `getPayload` на временной SQLite; путь покупателя — Playwright smoke.
Новое правило с деньгами/складом/статусом = тест в том же коммите.
Источник: https://payloadcms.com/docs/local-api/overview (Local API вне HTTP), https://vitest.dev/guide/
Нам: ✅ — 17 int-тестов; правило «деньги ⇒ тест» стоит записать.

---

## 3. Общий TypeScript

**3.1 `type` по умолчанию, `interface` — для расширяемых контрактов.**
Что делать: `type` для пропсов, union, DTO; `interface` — только если нужен declaration merging (типы Payload/модулей).
Почему: union и mapped types есть только у `type`; один выбор — меньше споров. Оба официально равноправны.
Источник: https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#differences-between-type-aliases-and-interfaces
Нам: ✅ — проект уже на `type`.

**3.2 Без `any`: `unknown` + сужение.**
Что делать: `any` → `unknown` и проверка; `as` только после проверки или для типов Payload с populate
(`(v as Media)` — оформлять хелпером `idOf/docOf`); `@ts-expect-error` с причиной вместо `@ts-ignore`.
Почему: typescript-eslint recommended.
Источник: https://typescript-eslint.io/rules/no-explicit-any/
Нам: ✅ — `any` всего 4; можно сделать `no-explicit-any: error` сразу. 7 `ban-ts-comment` — разобрать.

**3.3 Валидация на границе.**
Что делать: всё, что пришло извне (тело запроса, query, вебхук, localStorage, ответ Новой Пошты/WayForPay, JSON-поля
БД) — разобрать в типизированный объект в одном месте; внутри — доверять типам. Инструмент: zod 4 (`z.object`,
`safeParse`) или ручная функция `parseXxx(input: unknown): Xxx | null` — но одна на вход.
Почему: Next doc рекомендует zod/valibot для серверной валидации; один источник типа и проверки.
Источник: https://nextjs.org/docs/app/guides/forms#form-validation , https://zod.dev/
Нам: ◐ — уже есть ручные `checkForm`, `jsonBody`, `parcelOf`; zod добавлять только для новых endpoint'ов (≈ +60 KB
на сервере, на клиент не тащить). Ручные проверки не переписывать.

**3.4 Ошибки: исключения для «сломалось», результат для «ожидаемо нельзя».**
Что делать: ожидаемый отказ (нет на складе, стадия запрещена, промокод истёк) — возвращать
`{ ok: true, … } | { ok: false, message, code? }`; исключение — для багов и падений внешних сервисов; внешний сервис
оборачивать в функцию, которая возвращает тот же результат с украинским текстом.
Почему: дискриминированный union заставляет обработать отказ, TS сужает тип.
Источник: https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions
Нам: ✅ — stageRules (`cancelBlock` → строка|null) и endpoints (`{ ok, message }`) уже близки; записать одну форму.

**3.5 Граница сервер/клиент — `import 'server-only'`.**
Что делать: первой строкой (после комментария) в каждом `*.server.ts` и в модулях с секретами/`process.env`.
Почему: ошибка сборки вместо тихой утечки ключа или Payload в клиентский бандл.
Источник: https://nextjs.org/docs/app/guides/data-security#preventing-client-side-execution-of-server-only-code
Нам: ◐ — дёшево (`pnpm add server-only`, codemod на ~150 файлов), НО скрипты `payload run` и vitest импортируют
эти модули вне Next: `server-only` там бросает. Нужен alias в vitest (`'server-only': 'пустой модуль'`) и проверка
`payload run` (tsx) — сделать пробно на 2–3 файлах.

**3.6 Имена.**
Что делать: функции — глагол (`placeOrder`, `planRefund`), предикаты — `is/has/can`, хуки — `use`, константы
модуля — `UPPER_SNAKE`, типы — `PascalCase`, деньги в копейках с суффиксом или комментарием (`amount /* kopecks */`).
Нам: ✅ — так и есть; копейки/гривни — главный риск, стоит тип-бренд `Kopecks` только для новых денежных функций (◐).

**3.7 Комментарии.**
Что делать: шапка файла (что делает, что использует) — у нас обязательна; JSDoc `/** */` на экспортах с неочевидным
смыслом; внутри — «почему», не «что». Шапку держать ≤ 10 строк, детали — в docs/.
Нам: ◐ — шапки местами по 15–20 строк (placeOrder, CheckoutPage) и устаревают; лимит поможет.

**3.8 Размер файла и функции.**
Что делать: ориентир — файл ≤ 300 строк, компонент ≤ 200, функция ≤ 60; больше — повод разделить по смыслу, а не
закон. ESLint `max-lines` (warn, 400, без пустых/комментариев), `max-lines-per-function` не включать (JSX шумит).
Почему: общая практика; ассистенту легче читать и править малые файлы.
Источник: https://eslint.org/docs/latest/rules/max-lines
Нам: ✅ как warn — 40 файлов > 400 дадут предупреждения-«список работ», сборку не ломают.

---

## 4. Инструменты, которые держат стиль сами

Стоимость — для этой кодовой базы (1048 файлов).

| Что | Что даёт | Стоимость сейчас | Нам |
|---|---|---|---|
| Починить текущие 8 ошибок eslint и сделать `pnpm lint` обязательным (CI build.yml + перед коммитом) | lint снова «зелёный», новые нарушения видны сразу | ~1 ч | ✅ |
| `@typescript-eslint/no-explicit-any: error`, `ban-ts-comment: error` (с описанием) | без лазеек | 4 + 7 мест | ✅ |
| `@typescript-eslint/consistent-type-imports` (fix) | `import type` — чище граница сервер/клиент | автофикс, большой дифф | ✅ |
| `simple-import-sort` (или `perfectionist/sort-imports`) с группами: внешние → `@/` → `./` | один порядок, автофикс | автофикс, дифф почти во всех файлах | ✅ (одним коммитом) |
| `max-lines: [warn, {max: 400, skipBlankLines, skipComments}]` | список больших файлов | 0 (warn) | ✅ |
| `no-console: [warn, {allow: [warn, error]}]` вне scripts/ | логи через `payload.logger` | посчитать; warn | ◐ |
| typescript-eslint `recommended-type-checked` (или только `no-floating-promises`, `no-misused-promises`, `await-thenable`) | ловит забытые `await` — у нас это деньги/склад | lint медленнее в 2–5 раз (нужен projectService); сотни находок → включать по одному правилу + suppressions | ◐ (только 3 правила) |
| `strict-type-checked` | максимум | тысячи находок, правила не стабильны по semver | ✗ |
| eslint-plugin-unicorn | много стилистики | очень шумно, мало пользы для нас | ✗ |
| eslint-plugin-jsx-a11y strict | доступность | часть уже в next-конфиге; strict шумит | ✗ |
| ESLint bulk suppressions (`eslint --suppress-rule <rule>` → `eslint-suppressions.json`) | новое правило = error для нового кода, старые нарушения заморожены | 0, файл в git | ✅ ключевой приём |
| Prettier (уже есть) + `prettier-plugin-tailwindcss` | формат и порядок классов без споров | один большой коммит-форматирование; добавить хэш в `.git-blame-ignore-revs` | ✅ |
| lint-staged + simple-git-hooks (pre-commit: `eslint --fix` + `prettier --write` только по изменённым) | стиль не зависит от памяти ассистента | 10 мин; на Windows без husky проще | ✅ |
| tsc `noUncheckedIndexedAccess` | `arr[i]`/`record[k]` = `T \| undefined` — ловит реальные падения | 616 ошибок в 123 файлах | ◐ (позже, по папкам) |
| `noFallthroughCasesInSwitch`, `noImplicitOverride` | дешёвые проверки | ~0 | ✅ |
| `exactOptionalPropertyTypes` | точность optional | конфликтует с типами Payload/Next, сотни ошибок | ✗ |
| `verbatimModuleSyntax` | явный `import type` | заменяется правилом consistent-type-imports; риск для `payload run` | ✗ |
| `reactCompiler: true` в next.config | авто-мемоизация | нужен babel-plugin, сборка медленнее; сначала чистые правила 1.5 | ◐ (после чистки эффектов, замерить) |

Источники: https://eslint.org/docs/latest/use/suppressions , https://typescript-eslint.io/users/configs/ ,
https://typescript-eslint.io/rules/no-floating-promises/ , https://www.typescriptlang.org/tsconfig/#noUncheckedIndexedAccess ,
https://github.com/tailwindlabs/prettier-plugin-tailwindcss , https://github.com/lint-staged/lint-staged ,
https://github.com/lydell/eslint-plugin-simple-import-sort , https://react.dev/learn/react-compiler/installation

---

## 5. Как перевести кодовую базу на стиль безопасно

1. **Записать стиль** (скилл + раздел 6 style-guide) — только правила, которые проверяются инструментом или ревью.
2. **Нулевая точка:** починить текущие ошибки lint; `pnpm lint && pnpm tsc` в CI (build.yml) и в pre-commit.
3. **Механические коммиты отдельно** и до логических: (а) prettier + tailwind-сортировка, (б) сортировка импортов,
   (в) `import type`. Каждый — отдельный коммит «только формат», хэш в `.git-blame-ignore-revs`; после каждого —
   `pnpm build`, `pnpm test:int`, `pnpm test:smoke`. Не смешивать с правками логики.
4. **Новые правила — через bulk suppressions:** правило включается как `error`, старые нарушения в
   `eslint-suppressions.json`; новый код обязан соответствовать; `--prune-suppressions` по мере чистки.
5. **«Правило бойскаута»:** трогаешь файл ради фичи → приводишь к стилю только этот файл (эффекты, any, размер),
   если это не раздувает дифф больше чем вдвое. Большие файлы (> 600) делить отдельным коммитом без смены поведения.
6. **Рискованные места — тестом до рефакторинга:** перед разбиением placeOrder / manage / ProductFilters — int-тест
   или smoke-сценарий, фиксирующий поведение, затем перенос.
7. **TS-флаги — по папкам:** `noUncheckedIndexedAccess` сначала в отдельном `tsconfig.strict.json` с `include` для
   `src/lib/**` (деньги/склад), расширять, когда папка чистая; основной tsconfig переключить последним.
8. **Метрики раз в неделю** в ROADMAP: ошибок lint, размер suppressions, файлов > 400 строк, `eslint-disable`.

---

## 6. Рекомендуемый набор (по ценности ÷ усилию)

**Сразу (высокая ценность, почти бесплатно)**
1. Tooling: lint зелёный + обязателен в CI и pre-commit (lint-staged + simple-git-hooks).
2. Shared: `no-explicit-any` и `ban-ts-comment` → error; `@ts-expect-error` с причиной.
3. Backend: endpoint = права → разбор входа → lib → `Response.json`/`fail`; бизнес-правило в lib с тестом, если
   касается денег/склада/статуса.
4. Backend: в Local API всегда явно `overrideAccess` и `depth` (обычно 0), `select`/`pagination:false` для списков.
5. Frontend: правила эффектов (1.5) — новый код без setState в эффекте, без чтения ref в рендере; 3 текущие ошибки
   починить.
6. Frontend: кэш — тег + `revalidateTag(tag,'max')` через `@/lib/revalidate`; обязательное — в jobs, не в `after`.
7. Tooling: `max-lines` 400 как warn, `noFallthroughCasesInSwitch`.

**Скоро (хорошая ценность, один механический коммит каждое)**
8. Prettier + `prettier-plugin-tailwindcss` на весь проект (+ `.git-blame-ignore-revs`).
9. Сортировка импортов (simple-import-sort) и `consistent-type-imports`.
10. `import 'server-only'` во всех `*.server.ts` (после пробы с vitest alias и `payload run`).
11. Typed-lint только `no-floating-promises` / `no-misused-promises` / `await-thenable` + suppressions.
12. Frontend: в клиентские компоненты — узкие пропсы (DTO) для новых компонентов; `'use client'` — листьями.
13. Shared: одна форма результата `{ ok: true … } | { ok: false, message }` для ожидаемых отказов; zod — для новых
    внешних входов.

**Потом (ценно, но дорого)**
14. Разбить файлы > 600 строк (BundleBuilder, Remarks/Layer, ProductFilters, CheckoutSettings) — с тестом до.
15. `noUncheckedIndexedAccess` по папкам, начиная с `src/lib`.
16. `reactCompiler: true` — после чистки эффектов и `eslint-disable exhaustive-deps`, с замером сборки и Lighthouse.

**Не брать:** `strict-type-checked`, unicorn, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`,
`cacheComponents` (пока один VPS и ISR работает), перевод мутаций на Server Actions.
