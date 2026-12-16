<!--
  What: research on improving payload-shop's admin UX and page builder (2026-12-16) — what Payload 3.x already offers,
  community plugins, visual page builders (Puck & co.), best practices from Shopify / Medusa / WooCommerce admins, and a
  phased plan. Based on: our repo (CLAUDE.md, docs/FEATURES.md, docs/ADMIN-GUIDE.md, src/components/admin/*,
  src/components/admin/ThemeEditor/*, src/blocks/*, package.json, node_modules/payload/dist/config/types.d.ts) and the
  web sources listed under each section and at the end (payloadcms.com release posts and docs, GitHub, puckeditor.com,
  plugins.delmaredigital.com, shopify.dev / help.shopify.com, developer.woocommerce.com, medusajs.com, releasebot.io,
  buildwithmatija.com). Facts are marked with a source; estimates are marked «оцінка».
-->

# Адмінка й конструктор сторінок: що взяти готовим, що доробити самим

Дата: 2026-12-16. Стек: Payload 3.95.0, Next 16, React 19, SQLite, власні view в `src/components/admin/*`.

## 0. Коротко (висновок)

1. **Payload не міняти і готову «адмін-тему» не ставити.** Наша адмінка вже глибоко своя (меню ShopNav за задачами,
   Головна «Потребує уваги», список замовлень з масовими діями, Нове замовлення, Покупці, Незавершені, редактор теми з
   прев'ю). «Сумно» виглядають саме **стандартні екрани Payload**: картка товару, форма блоків сторінки, списки
   колекцій. Їх і треба доводити — за патернами Shopify (основна колонка + картка статусу справа, панель збереження,
   порожні стани, Ctrl+K).
2. **Готове з Payload 3.x, яке ми ще не використовуємо:** `groupBy` і `enableQueryPresets` у списках, `folders` для
   медіа, `trash` (кошик) для товарів / сторінок, власні view колекцій (3.84) — напр. сітка товарів з фото, віджети
   дашборда (3.69/3.78, але `@experimental`). Усе це вже є в нашій 3.95 (перевірено в `node_modules/payload` типах).
3. **Візуальний конструктор:** готового «Shopify theme editor» для Payload немає. Найближче — **Puck** (MIT, ~13.9k ★) і
   плагін `@delmaredigital/payload-puck` (MIT, ~120 ★, створений 2026-01, v0.11). Але він зберігає сторінку як **власний
   JSON Puck**, а не наші блоки Payload — тобто 45 блоків, A/B-тести (`data-ab`, `hiddenSections`), кеш сторінок,
   SEO-перевірки довелося б переносити. Рекомендація: **розвивати наш PageBuilder до рівня Shopify** (клік по секції
   в прев'ю, підсвітка, редагування вкладених слайдів / карток, медіа, undo, перемикач пристроїв) — 2–3 тижні;
   Puck — лише як окремий пілот для нових лендінгів, і не раніше, ніж стабілізується Payload 4.
4. **Ризик №1 — Payload 4** (публічна бета з 2026-10-09; редизайн адмінки на семантичних CSS-токенах, Sass з
   `@payloadcms/ui` прибрано). Усе, що ми глибоко перефарбовуємо в стандартних екранах Payload через `custom.scss`,
   при переході зламається. Тому: свої екрани — на своїх класах (`op-*`), чужі — мінімальними змінними, без
   перебивання внутрішніх класів.

---

## 1. Що в нас уже є (з репозиторію)

| Частина | Де | Стан |
|---|---|---|
| Меню за задачами (Shopify-подібне, «варіант A») | `components/admin/ShopNav`, `lib/admin/menu` | своє, одне джерело правди |
| Головна: «Готовність до продажів», «Потребує уваги», виручка за період, останні замовлення, хіти, канали | `components/admin/Dashboard` (replace `views.dashboard`) | своє, сильне; для контент-менеджера — `ContentHome` |
| Замовлення: вкладки, пошук, статус ТТН, масові дії (підтвердити, ТТН, оплачено, наклейки) | `components/admin/OrdersList`, `OrderPanel` | своє |
| Нове замовлення по телефону | `components/admin/NewOrder` | своє |
| Тема: кольори, шрифти, варіанти шапки / картки / товару / підвалу, живе прев'ю в iframe | `components/admin/ThemeEditor` | своє |
| Конструктор сторінок: список секцій, drag / ↑↓, око (сховати), дублювати, видалити, «прості поля» на місці, вибір блоку з картинками, чернетка → «Опублікувати», прев'ю в draft mode зі скролом до секції | `ThemeEditor/PageBuilder`, `usePageBuilder`, `lib/admin/sections.server` (`blockCatalog`) | своє; **слабкі місця нижче** |
| 45 блоків вітрини | `src/blocks/*` + `RenderBlocks.tsx`, превʼю-картинки `/block-previews/*.webp` | блоки Payload (JSON у `layout`) |
| Довідка /admin/help, зауваження тестувальників, ШІ-кнопки | `Help`, `Remarks`, `AiWriters` | своє |
| Стандартні екрани Payload: картка товару (вкладки + 3 поля в sidebar), категорії, сторінки, медіа, списки колекцій | `collections/*` | **тут і «печаль»** |

Слабкі місця конструктора (з коду й FEATURES.md):
- На місці редагуються лише **прості поля верхнього рівня** (text, textarea, number, checkbox, select; «never
  conditional ones»). Слайди героя, картки, фото, rich text, посилання, товари — тільки через «Усі поля» в новій вкладці.
- Вибір секції — тільки зі списку зліва; **клік по секції в прев'ю** не вибирає її (атрибути `data-block` вже є —
  половина роботи зроблена).
- Немає undo / redo, перемикача ширини прев'ю (телефон / планшет / десктоп), копіювання секції між сторінками,
  збережених «шаблонів секцій».
- Лендінги категорій — без чернеток («Зберегти» одразу на живу).

---

## 2. Що вже дає Payload 3.x (офіційно) і чи варто брати

Наша версія 3.95.0 (2026-12-08); остання стабільна — 3.96.0 (2026-12-10). Payload з 2025 р. належить Figma.

| Можливість | З якої версії | Що вирішує для нас | Зусилля | Рекомендація |
|---|---|---|---|---|
| **Модульний дашборд з віджетами** (`admin.dashboard.widgets`, `defaultLayout`, ширини, користувач сам додає / ресайзить) | 3.69 (2026-01); налаштування віджетів через `fields` — 3.78 (2026-04) | Кожен менеджер / власник складає свою Головну | 2–4 дні (наші картки → віджети) | **Поки ні.** У типах позначено `@experimental`, у v4 змінюється. Наш Dashboard уже кращий за вбудовані віджети. Повернутися після v4. |
| **Власні view колекцій** (client components, повна заміна або додаткова вкладка списку) | 3.84 (2026-04) | Сітка товарів з фото / залишком / ціною замість таблиці; канбан замовлень | 2–3 дні на view | **Так**, для Товарів (сітка) — після quick wins |
| **Query presets** (`enableQueryPresets`: збережені фільтри, спільні для ролі) | 3.x; редагування з форми — 3.78 | «Закінчуються», «Без фото», «Чернетки», «Акційні» одним кліком | 0.5 дня | **Так** (Товари, Відгуки, Підписники). Нова колекція `payload-query-presets` → міграція |
| **groupBy** у списку | 3.x (є в наших типах) | Товари за категорією / брендом, відгуки за статусом | години | **Так** |
| **Folders** (`folders: true`, приховане поле-звʼязок) | 3.x | Медіатека на сотні фото без хаосу | 0.5–1 день + міграція | **Так для Media** (обережно: схема SQLite, див. .claude/rules/schema) |
| **Trash** (`trash: true`, `/collections/:slug/trash`, відновлення) | 3.x | «Випадково видалила товар» | години + міграція `deletedAt` | **Так** для Товарів, Сторінок, Категорій, Постів |
| **Bulk edit / publish** за запитом | 3.x | Масова зміна полів | вже є | Дозволити лише безпечні поля (гроші й статуси замовлень — ні, вони під `stageRules`) |
| **Live Preview** (клієнтський і серверний, round-trip на кожне автозбереження) | 3.0 | Прев'ю при редагуванні товару / сторінки | вже ввімкнено для Pages / Posts / Products | Лишити; увімкнути autosave на Pages, щоб прев'ю було «живим» |
| **Слоти `beforeNav` / `afterNav`** | 3.75 | Індикатор «ДЕМО / тестовий мерчант», кнопка пошуку Ctrl+K | години | **Так** |
| **Admin CSS-змінні** (`--theme-bg`, `--theme-elevation-*`) | 3.x | Колір / шрифт бренду в усій адмінці | вже частково (`(payload)/custom.scss`, 482 рядки) | Лишити тільки змінні; **не** перебивати внутрішні класи (зламаються у v4) |
| **Vercel Content Link / Visual Editing** (клік по тексту на сайті → поле) | 3.x | Клік-редагування | — | **Ні:** працює через тулбар Vercel, а ми на своїх VPS |
| `@payloadcms/admin-bar` | є | Панель «Редагувати» на вітрині для залогіненого | вже в залежностях | Перевірити, що показується менеджерам на всіх шаблонах |

Payload 4 (бета з 2026-10-09, beta.14 на 2026-12-10, дата стабільної не оголошена): повний редизайн адмінки на
семантичних токенах, Sass прибрано з `@payloadcms/ui`, ізоляція Tailwind-reset для власних view, нативні folders /
tags, розгортний сайдбар з grid-видом, Next ≥ 16.4.5, Node ≥ 24.22, `overrideAccess` за замовчуванням `false`, глибина
звʼязків 1 замість 2, версії ввімкнені за замовчуванням. **Для нас це окремий проєкт міграції** (оцінка 1–2 тижні);
тому зараз не вкладатися в перефарбування стандартних екранів, а робити свої view.

Джерела: [Payload: dashboards, developer control, Next 16 (2026-01-13)](https://payloadcms.com/posts/releases/new-in-payload-dashboards-developer-control-and-nextjs-16),
[Payload: admin, rich text, extensibility (2026-04-29)](https://payloadcms.com/posts/releases/new-in-payload-admin-rich-text-and-extensibility),
[Dashboard widgets docs](https://payloadcms.com/docs/custom-components/dashboard),
[Query presets](https://payloadcms.com/docs/query-presets/overview), [Folders](https://payloadcms.com/docs/folders/overview),
[Trash](https://payloadcms.com/docs/v3/trash/overview.md), [Bulk operations](https://payloadcms.com/posts/blog/launch-week-day-3-bulk-operations),
[Server-side Live Preview](https://payloadcms.com/docs/v3/live-preview/server.md),
[Customizing CSS](https://payloadcms.com/docs/admin/customizing-css), [Vercel Content Link](https://payloadcms.com/docs/v3/integrations/vercel-content-link.md),
[Release feed 3.94–3.96 / 4.0 betas](https://releasebot.io/updates/payloadcms), [Payload 4.0 tracker (оновлено 2026-11-19)](https://www.buildwithmatija.com/blog/payload-4-0),
[Figma: Payload joins Figma](https://www.figma.com/blog/payload-joins-figma/).

### Плагіни спільноти

| Плагін | Зрілість | Що дає | Вердикт |
|---|---|---|---|
| `@veiag/payload-cmdk` — Ctrl+K меню (колекції, глобали, свої дії) | v1.1.0, ~400 завантажень, малий | Швидка навігація | **Не ставити, а зробити своє** (1–2 дні): у нас одне джерело меню `lib/admin/menu` + потрібен пошук замовлень за телефоном / ТТН і товарів — плагін цього не вміє. Можна підглянути ідеї. [pkgstats](https://www.pkgstats.com/pkg:@veiag/payload-cmdk) |
| `payload-plugin-visual-editor` (inline-редагування тексту в Live Preview) | v1.0.0, новий | Лише текстові поля | Ні — мало користі, ризик |
| `pemedia/payload-visual-editor` | 2.x = Payload 2 | Візуальний редактор у адмінці | Ні — немає підтвердженої підтримки 3.x |
| `italodr/payload-plugin-tree-list` | малий | Дерево в списку | Ні — у нас вже є `CategoryTree` |
| `@consilioweb/payload-admin-theme` | малий | Тема адмінки | Ні — v4 змінює токени |
| `r1tsuu/payload-enchants` | набір dev-інструментів (OpenAPI, RBAC) | Не UX | Ні |

Каталог: [awesome-payload](https://awesome.ecosyste.ms/projects/github.com%2Fdanailminchev%2Fawesome-payload). Висновок:
зрілих UX-плагінів для Payload 3 майже немає; екосистема молода, а кращі речі (дашборд, views, presets, folders)
приходять у ядрі.

---

## 3. Візуальні конструктори сторінок

| Варіант | Як редагують | Де зберігається | Ліцензія / ціна | Self-host | Сумісність | Перенести наші 45 блоків | Ризик |
|---|---|---|---|---|---|---|---|
| **Наш PageBuilder (розвивати)** | список секцій + прев'ю сайту в iframe; клік-вибір можна додати | блоки Payload (`layout`) | наш | так | вже працює | 0 | низький |
| **Puck** (`@puckeditor/core` 0.21+ / 0.24) | drag-and-drop на полотні, поля збоку, AI-генерація (бета, 2026-01), rich text | **свій JSON** (`{content, root, zones/slots}`) | MIT, ~13.9k ★ | так | React 19; на сервері працюють лише `<Render>` і `resolveAllData` (RSC), редактор — тільки клієнт | кожен блок = Puck-компонент + опис полів; клієнтські частини в окремих `'use client'` файлах; оцінка 3–5 тижнів на всі | середній-високий |
| **`@delmaredigital/payload-puck`** (Puck усередині адмінки Payload) | «Edit with Puck» → повноекранний редактор `/admin/puck-editor/:collection/:id` | поле `puckData` у колекції сторінок; вмикає drafts; шаблони `puck-templates` | MIT, ~120 ★, репо з 2026-01-05, v0.11.3 | так | payload ≥ 3.69, next ≥ 16.2.6 (Turbopack), react ≥ 19.2.1, Tailwind; у прикладах Postgres, **SQLite не згадано** | як вище; «можна поруч зі старими блоками Payload» | високий: молодий, одна команда, Payload 4 на підході |
| **Builder.io** | візуальний редактор SaaS | у їхній хмарі | платно (ціни з різних джерел суперечать, $19–99+/міс, Publish — без публічної ціни) | ні | — | переписати | високий: дані поза клієнтським VPS, щомісячна плата кожного клієнта |
| **Plasmic** | візуальний конструктор, Plasmic Core відкритий | їхня хмара (або codegen) | платно ($39–399/міс за 2026-11) | частково | — | переписати | високий |
| **TinaCMS / GrapesJS** | inline / HTML-конструктор | свій бекенд / HTML | OSS | так | не інтегровані з Payload | переписати | високий, сенсу нема (у нас вже є CMS) |
| **Payload: офіційний візуальний редактор** | — | — | — | — | **Немає** публічного роадмапу (Figma показує панель Payload всередині Figma Sites, не для нашого Next) | — | — |

**Чому не мігрувати на Puck зараз:**
- Наші блоки — це Payload-поля (валідація, звʼязки з товарами / категоріями, `imageURL`-превʼю, міграції, типи
  `payload-types.ts`), а Puck має **свою схему полів**. Подвійна схема або повний переїзд.
- Від блоків залежать: A/B-тести (`data-ab`, вибір секцій), `hiddenSections`, кеш і `revalidate`, SEO-агент
  (H1 з першого OfferHero), seo-regenerate, `warm.mjs`, smoke-тести `pagebuilder.admin.spec`. Усе це довелося б
  переписати під Puck JSON.
- Плагін молодий (менше року), SQLite не підтверджено, Payload 4 змінює адмінку — подвійний ризик.
- Головна користь Puck — drag-and-drop **на полотні** і вкладені зони. Для магазину, де сторінка — це стрічка секцій
  (як у Shopify: секції + блоки всередині), наш підхід «список + прев'ю + клік по прев'ю» дає 80 % користі.

**Коли Puck має сенс:** якщо клієнтам потрібні довільні лендінги з колонками / вкладеними сітками. Тоді — пілот:
окрема колекція «Лендінги» з `payload-puck`, 5–8 наших блоків загорнуті як Puck-компоненти (той самий React-компонент,
інший опис полів), за прапорцем у `features/catalog`. Оцінка 1–1.5 тижня, вирішувати після Payload 4 stable.

Джерела: [Puck на GitHub](https://github.com/puckeditor/puck), [Puck 0.21 (2026-01-14)](https://puckeditor.com/blog/puck-021),
[Puck і Server Components](https://puckeditor.com/docs/integrating-puck/server-components),
[payload-puck на GitHub](https://github.com/delmaredigital/payload-puck), [payload-puck docs](https://plugins.delmaredigital.com/docs/puck),
[встановлення payload-puck](https://plugins.delmaredigital.com/docs/puck/installation),
[pemedia/payload-visual-editor](https://awesome.ecosyste.ms/projects/github.com%2Fpemedia%2Fpayload-visual-editor),
[payload-plugin-visual-editor](https://www.pkgstats.com/pkg:payload-plugin-visual-editor),
[Builder.io pricing](https://www.builder.io/pricing), [PricingSaaS: Builder.io](https://pricingsaas.com/companies/builder),
[Plasmic (toolradar)](https://toolradar.com/tools/plasmic.md), [Figma: websites with Payload](https://www.figma.com/blog/websites-with-payload-in-figma/).

---

## 4. Найкращі практики зрілих адмінок — 10 найкорисніших для малого UA-магазину

Джерела: Shopify (Polaris, App design guidelines, Help Center), Medusa Admin, WooCommerce. Що в нас уже є — позначено.

1. **Головна = «що зробити сьогодні».** Shopify Home показує задачі по замовленнях, продажі й «Things to do next»;
   картки можна приховати, крім задач по замовленнях. *У нас є* («Потребує уваги», «Готовність до продажів»).
   Доробити: кожна плитка — кнопка до відфільтрованого списку з дією (вже майже), «зроблено сьогодні» лічильник,
   приховування карток власником. [Shopify Home](https://help.shopify.com/en/manual/shopify-admin/shopify-home)
2. **Сторінка товару: основна колонка + картка статусу справа.** Зліва — назва, опис, фото, варіанти, ціни; справа —
   Статус (активний / чернетка), Наявність, Категорія / бренд, Канали (фіди), SEO-прев'ю Google. Shopify радить
   two-column primary/secondary для редакторів і деталей ресурсу. *У нас:* вкладки + 3 поля в sidebar — переставити
   поля (`admin.position: 'sidebar'`, `row`, `collapsible`) **без зміни схеми** (обережно з правилом про `defaultValue` /
   `admin.condition`). [Shopify app layout](https://shopify.dev/docs/apps/design/layout)
3. **Одна панель збереження.** Коли форма «брудна» — закріплена смуга «Незбережені зміни · Скасувати · Зберегти»;
   при помилці смуга лишається, значення не губляться, помилка біля поля. Підписи — дієслова. *У нас:* у своїх view
   (тема, конструктор) є, у стандартних — кнопки Payload угорі; уніфікувати вигляд і текст.
   [Shopify: save bar](https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/contextual-save-bar)
4. **Списки (resource index): вкладки-фільтри + пошук + збережені види.** Вкладки «Усі / Нові / Без ТТН / …», швидкі
   фільтри-чіпи, збережені види. *У нас:* замовлення — так; товари / відгуки / клієнти — стандартний список Payload →
   query presets + groupBy + мініатюра + ціна / залишок у колонках. [Resource index](https://shopify.dev/docs/api/app-home/patterns/templates/resource-index)
5. **Масові дії з чітким «що саме вибрано».** Головна дія — видимою кнопкою, решта в меню; «вибрати все» — явно:
   на сторінці чи всі за фільтром; ідентифікатори — id, не позиції рядків. *У нас:* є для замовлень; додати для
   товарів (активувати / в чернетку / категорія / знижка) через безпечні ендпоінти.
   [Shopify bulk actions](https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/unstable-bulk-actions)
6. **Сторінка замовлення: таймлайн + наступний крок однією кнопкою.** Зверху статус і одна головна дія («Підтвердити»,
   «Створити ТТН», «Позначити оплаченим»), нижче товари й суми, справа — покупець, доставка, оплата, нотатки, внизу —
   історія подій з коментарями менеджерів. *У нас:* OrderPanel зі стадіями — додати «Історію» (хто, що, коли)
   як таймлайн, якщо її ще не видно на одному екрані.
7. **Порожні стани, що вчать.** Замість порожньої таблиці — одне речення «що тут буде», ілюстрація і головна дія
   («+ Додати перший товар», «Імпортувати з таблиці»). Найдешевше покращення сприйняття «сумно». *У нас:* перевірити
   усі списки й наші view.
8. **Ctrl+K і клавіші.** Shopify: Ctrl/⌘+K — пошук по адмінці, `?` — список клавіш, послідовності на кшталт «A P»
   (додати товар). Для менеджера, що обробляє 30–100 замовлень на день, це години на тиждень. *У нас:* немає →
   своя палітра: пошук замовлення за номером / телефоном / ТТН, товару за назвою / артикулом, переходи меню, дії
   («Нове замовлення», «Новий товар»). [Shopify shortcuts](https://help.shopify.com/en/manual/shopify-admin/productivity-tools/keyboard-shortcuts)
9. **Мобільна адмінка для «на ходу».** Власник малого магазину дивиться замовлення з телефона: список замовлень
   картками, велика кнопка дзвінка / Viber / Telegram, підтвердити й створити ТТН — однією рукою. *У нас:* розділ
   «З телефона» в довіднику є; перевірити visual-qa на 360 / 402 px саме OrdersList, OrderPanel, Головну; товарні
   форми на телефоні — низький пріоритет.
10. **Налаштовуваний, але не порожній інтерфейс.** Medusa (Layout Composer, 2026-07) і Payload (віджети) дають
    користувачу переставляти / ховати блоки. Для малого магазину краще **гарні типові налаштування + приховати
    зайве за роллю** (у нас ролі вже ділять Головну). WooCommerce у 2026 **закрив** свій новий блоковий редактор
    товару (видалено у 11.0) — урок: не переробляти редактор товару радикально, а поліпшувати знайомий.
    [Medusa Layout Composer](https://medusajs.com/blog/announcing-layout-composer),
    [WooCommerce: product editor beta retiring (2026-06-02)](https://developer.woocommerce.com/2026/06/02/product-editor-beta-retiring/)

Примітка: Saleor dashboard окремо не досліджувався в цьому проході (патерни ті самі: список з фільтрами-чіпами +
двоколонна сторінка деталей).

---

## 5. Рекомендація: що взяти, що розширити, що зробити самим

**Взяти як є (ядро Payload 3.95):** query presets, groupBy, trash, folders (Media), слоти `beforeNav/afterNav`,
autosave для Pages, `@payloadcms/admin-bar`.

**Розширити своє:** Dashboard (дії з плиток, приховування карток), OrdersList / OrderPanel (таймлайн, мобільна
версія), PageBuilder (клік-вибір у прев'ю, вкладені поля, медіа, undo, пристрої, шаблони секцій).

**Зробити самим:** Ctrl+K палітра, панель збереження в одному стилі, сітка товарів (custom collection view 3.84),
порожні стани, двоколонна картка товару.

**Не брати:** Builder.io / Plasmic (хмара + абонплата на кожного клієнта, дані не на VPS), Vercel Content Link,
сторонні адмін-теми, payload-visual-editor-плагіни. Puck — тільки пілот пізніше.

### Поетапний план

| Етап | Що | Оцінка | Ризики |
|---|---|---|---|
| **1. Швидкі перемоги** (тиждень) | • Картка товару: перестановка полів у основну колонку + бокову «Статус / Наявність / Категорія / SEO-прев'ю» (без зміни схеми) — 1–1.5 дня<br>• Query presets + groupBy + колонки з мініатюрою / ціною / залишком у Товарах, Відгуках — 0.5–1 день<br>• Trash для Товарів / Сторінок / Категорій / Постів — 0.5 дня + міграція<br>• Порожні стани в усіх списках і наших view — 1 день<br>• `beforeNav`: мітка «ДЕМО / тестова оплата», кнопка пошуку — 0.5 дня | 4–5 днів | Міграції на SQLite (правило schema: `pnpm migrate:create`, читати SQL); presets додають колекцію |
| **2. Середнє** (2–3 тижні) | • Ctrl+K палітра (меню з `lib/admin/menu`, пошук замовлень / товарів / покупців через наші ендпоінти, `?` — клавіші) — 2–3 дні<br>• Єдина панель збереження і стиль кнопок у стандартних екранах (через CSS-змінні Payload, без внутрішніх класів) — 1–2 дні<br>• Сітка товарів як view колекції — 2–3 дні<br>• Folders для Media — 1 день + міграція<br>• OrderPanel: таймлайн подій; мобільна перевірка OrdersList / OrderPanel / Головної на 360–402 px — 2–3 дні<br>• Дашборд: дії прямо з плиток, ховати картки — 1–2 дні | 10–14 днів | Payload 4 змінить стилі стандартних екранів — тримати власний CSS у наших компонентах |
| **3. Конструктор: рішення «розвивати своє»** (2–3 тижні) | • Клік по секції в прев'ю → вибір у списку (postMessage, `data-block` уже є), рамка-підсвітка при наведенні, кнопки ↑↓ / сховати прямо на рамці — 3–4 дні<br>• Редагування вкладених рядків (слайди, картки, FAQ) і полів media / посилання / товари / rich text у боковій панелі (Payload-форма блоку в drawer або свої поля) — 5–7 днів<br>• Перемикач ширини прев'ю 360 / 768 / 1440 — 0.5 дня<br>• Undo / redo (історія знімків стану) — 1–2 дні<br>• «Шаблони секцій» і копіювання секції на іншу сторінку — 2 дні<br>• Чернетки для лендінгів категорій — 1–2 дні + міграція (versions на Categories — велика таблиця, перевірити швидкість) | 12–18 днів | Умовні поля (`admin.condition`) — не додавати; drafts для Categories збільшать БД; smoke-тест pagebuilder розширити |
| **4. Після Payload 4 stable** | • Міграція на v4 (окремо, 1–2 тижні)<br>• Віджети дашборда замість частини нашого Dashboard (якщо API стабільне)<br>• Пілот Puck для «Лендінгів» за прапорцем, якщо клієнти просять довільні макети — 1–1.5 тижня | — | Плагін payload-puck може не встигнути за v4 |

Порядок пояснюється так: етапи 1–2 прибирають більшу частину «печалі» в щоденній роботі менеджерів (товари, списки,
пошук, телефон) і майже не мають ризику; етап 3 дає власнику відчуття «як у Shopify» без переїзду даних; Puck і
віджети — коли платформа під ними стабільна.

---

## Джерела (усі переглянуті 2026-12-16)

- Payload: [Dashboards, Next 16 (2026-01-13)](https://payloadcms.com/posts/releases/new-in-payload-dashboards-developer-control-and-nextjs-16) ·
  [Admin & extensibility (2026-04-29)](https://payloadcms.com/posts/releases/new-in-payload-admin-rich-text-and-extensibility) ·
  [Dashboard widgets](https://payloadcms.com/docs/custom-components/dashboard) · [Query presets](https://payloadcms.com/docs/query-presets/overview) ·
  [Folders](https://payloadcms.com/docs/folders/overview) · [Trash](https://payloadcms.com/docs/v3/trash/overview.md) ·
  [Bulk operations](https://payloadcms.com/posts/blog/launch-week-day-3-bulk-operations) ·
  [Live Preview server](https://payloadcms.com/docs/v3/live-preview/server.md) · [Customizing CSS](https://payloadcms.com/docs/admin/customizing-css) ·
  [Vercel Content Link](https://payloadcms.com/docs/v3/integrations/vercel-content-link.md) ·
  [Releases 3.94–4.0-beta.14](https://releasebot.io/updates/payloadcms) · [Payload 4.0 tracker](https://www.buildwithmatija.com/blog/payload-4-0) ·
  [Figma × Payload](https://www.figma.com/blog/payload-joins-figma/)
- Плагіни: [awesome-payload](https://awesome.ecosyste.ms/projects/github.com%2Fdanailminchev%2Fawesome-payload) ·
  [@veiag/payload-cmdk](https://www.pkgstats.com/pkg:@veiag/payload-cmdk) · [payload-plugin-visual-editor](https://www.pkgstats.com/pkg:payload-plugin-visual-editor) ·
  [pemedia/payload-visual-editor](https://awesome.ecosyste.ms/projects/github.com%2Fpemedia%2Fpayload-visual-editor)
- Конструктори: [Puck](https://github.com/puckeditor/puck) · [Puck 0.21](https://puckeditor.com/blog/puck-021) ·
  [Puck RSC](https://puckeditor.com/docs/integrating-puck/server-components) · [payload-puck](https://github.com/delmaredigital/payload-puck) ·
  [payload-puck docs](https://plugins.delmaredigital.com/docs/puck) · [Builder.io pricing](https://www.builder.io/pricing) ·
  [Plasmic](https://toolradar.com/tools/plasmic.md)
- Комерційні адмінки: [Shopify Home](https://help.shopify.com/en/manual/shopify-admin/shopify-home) ·
  [Shopify shortcuts](https://help.shopify.com/en/manual/shopify-admin/productivity-tools/keyboard-shortcuts) ·
  [Shopify app layout](https://shopify.dev/docs/apps/design/layout) · [Resource index](https://shopify.dev/docs/api/app-home/patterns/templates/resource-index) ·
  [Save bar](https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/contextual-save-bar) ·
  [Bulk actions](https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/unstable-bulk-actions) ·
  [Medusa Layout Composer](https://medusajs.com/blog/announcing-layout-composer) ·
  [WooCommerce product editor retiring](https://developer.woocommerce.com/2026/06/02/product-editor-beta-retiring/)
