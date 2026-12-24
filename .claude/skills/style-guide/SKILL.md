---
name: style-guide
description: payload-shop's one style for everything written or drawn in this project — storefront and admin UI (tokens, cards, pills, buttons, set / order layouts, op-* admin classes), Ukrainian copy for buyers and managers, e-mails / SMS / Telegram texts, code conventions (header comments, where logic lives), commit messages and docs to keep in step. Use BEFORE writing or changing any visible text, component, page, e-mail, admin view or commit in payload-shop, and when the user asks to make something «красиво», «в одному стилі», or to keep context.
---

# payload-shop style guide

One voice and one look. Before inventing anything, find the nearest existing piece and copy its pattern.
CLAUDE.md is the map (where things live); this file is how things should look and read.

## 0. Before you start (keep context)

1. Read the CLAUDE.md lines for the area you touch (search it for the component / lib name).
2. Open the nearest sibling component and copy its structure, classes and wording.
3. The plan and decisions go in docs/ROADMAP.md «Work queue (now)», not in chat memory.
4. When you finish: CLAUDE.md (one line, where it lives + the rule), docs/ADMIN-GUIDE.md if the admin changed
   (it is the in-admin «Довідка»), the file header comments.

## 1. Language and voice

| Where | Language | Tone |
|---|---|---|
| Replies to the user | Russian | short, facts first, no filler; say what was checked and how |
| Storefront, e-mails, SMS, Telegram to buyers | Ukrainian | warm, plain, «ви» lower case; one idea per sentence |
| Admin (managers) | Ukrainian | an instruction: what happened → what to do («Передоплата не пройшла — зателефонуйте покупцю») |
| Code, comments, CLAUDE.md, docs/ARCHITECTURE | English | plain, one claim per line |
| Commit messages | Ukrainian | what the user / buyer / manager gets, not which files changed |

Writing rules (Ukrainian UI):
- Typographic apostrophe `’` (Ім’я, зв’язку, Здоров’я), never `'`. Quotes «…». Dash with spaces « — ».
- Money: `formatUAH` / `uahWhole` → «1 296 ₴» (narrow no-break space, ₴ after). Never «грн» in UI, never kopecks.
- Dates: «17 грудня» / «17 грудня 2026» without «р.»; Kyiv time via lib/admin/format kyivTime / lib/analytics.server kyivDay.
- Quantities agree: «1 товар · 2 товари · 5 товарів» (goodsWord-style helpers; never «товар(ів)»).
- Buttons are verbs in the infinitive or imperative: «У кошик», «Оформити замовлення», «Створити ТТН», «Зберегти». Sentence case,
  never CAPS (no `uppercase` on buttons; small caps-labels only for card headings like «ТОВАРИ», «ОПЛАТА» in the admin).
- Errors say what to do: «Вкажіть, як повернули кошти: переказ на картку чи готівкою.» — not «Помилка валідації».
- Ellipsis «…» for loading: «ШІ підбирає…». No exclamation marks in the admin; at most one in a buyer message.
- Never promise what the code doesn't do (free delivery only where it is free; «з комісією» only when there is a fee).

## 2. Visual tokens (storefront)

Use theme variables, never hex (the theme editor and presets change them; lib/theme themeCss):

| Role | Variable / Tailwind | Use |
|---|---|---|
| Accent (buttons, links, chosen) | `--primary` / `bg-primary text-primary-foreground`, hover `bg-primary-hover` | one accent per screen |
| Headings | `--heading` / `text-heading`, font `font-heading` (Archivo) | h1–h3, prices, totals |
| Body | `--foreground`, secondary text `text-muted-foreground` | |
| Surfaces | `bg-card`, quiet panels `bg-muted`, warm chips `bg-secondary` | |
| Lines | `border-border` | 1 px |
| Discounts, gifts, sale | `--sale` / `text-sale`, tint `bg-sale/10` | money off, «Подарунок», errors |
| Drawings | `--brand` / `--brand-ink` | InfoVisual, icons in drawings |
| Accent text on a tinted background | `--brand-ink` | not `--primary`: too little contrast (`pnpm test:smoke a11y`) |
| Dark panels | `--ink`, light `--cream` | hero bands, chips over photos |
| Corners | cards `rounded-(--radius)` / `rounded-2xl`, buttons `rounded-(--btn-radius)`, pills `rounded-full` | |

Accent words in headings: «*слово*» → `<Accent text={heading} />` (Cormorant italic); plain contexts use `plainText()`.
Light only (providers/Theme); keep dark tokens valid but don't design for dark yet.

## 3. Components and patterns

- **Card**: `rounded-2xl border border-border bg-card p-4 sm:p-6`, heading `font-heading text-lg text-heading`.
- **Pill / badge**: `rounded-full px-2.5 py-0.5 text-xs font-semibold`, tone by meaning:
  subscription `bg-primary/10 text-primary` (+ Repeat icon) · gift / sale `bg-sale/10 text-sale` (+ Gift / Tag) ·
  volume / neutral `bg-secondary text-heading`. One icon max, `aria-hidden`, `size-3.5`.
- **Price**: final price `text-heading font-semibold tabular-nums`; when discounted, the old one struck above or before it
  `text-muted-foreground line-through text-xs`, the new one `text-sale`. Use PriceTag where it fits.
- **Primary button**: `h-11/h-12 rounded-(--btn-radius) bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover`.
  Secondary: border + `bg-card`. Destructive actions only in dialogs, red text, never the main color.
- **Icons**: lucide-react, `strokeWidth` default, `size-4` in text, `size-5` in buttons.
- **Floating corner buttons** never cover content: mark protected elements `data-floating-avoid`, bottom bars
  `data-floating-bottom` (utilities/useFloatingLift).
- **Images**: our media through `sizedImage(src, w)` or next/image; product photos on the shop backdrop, square, `object-cover`.

### Order composition (thank-you, account, admin, e-mails)

One model: `lib/orders/composition.ts` `orderComposition(order)` → groups + summary rows. Never re-group lines by hand.
- A set («Набір «…»», «Комплект «Купують разом»») = ONE card: title, «N товарів · −X% на набір», its saving once,
  its lines without per-line kopeck splits, gift packaging and card text in the card's footer.
- Other goods under «Інші товари» (or «Товари» when alone); gifts last with the «Подарунок» pill and 1 ₴.
- A line shows its own particulars as pills: Підписка, Більше — вигідніше, a product discount.
- Summary: Товари → each set's saving → promo code / other discounts (one row each) → bonuses / certificate → Доставка → Разом.
- Storefront: components/order/OrderDetails; admin: OrderPanel `.op-group` / `.op-badge`; e-mail: emails.server linesTable.

## 4. Admin look

- Pages: `components/admin/ui/AdminPage` (template + role check + header). Lists: `components/admin/Pager`.
- Classes follow `op-*` (OrderPanel) / the view's own prefix; colors from Payload's `--theme-elevation-*`, success
  `--shop-green` / `--shop-green-ink`, errors `--theme-error-600`. Card headings: small caps label + count («ТОВАРИ 13 шт.»).
- Money in the admin: `uahWhole` / `uahExact`; every state the manager can't change shows WHY next to the disabled control
  (lib/checkout/stageRules texts).
- Shoot the admin at 1680 px (Payload folds the menu at ≤1440).

## 5. Layout rules

- No layout jumps: states swap inside reserved space (min-h, fixed rows, `invisible` instead of unmount).
- Phones first: check 360 / 402 / 768 / 1440. No one-word last lines in headings (`text-balance`), no cut text.
- Grid rows align: titles `line-clamp-2` with reserved height so prices sit on one line.
- Touch targets ≥ 40 px on phones.

## 6. Code conventions

- Every file starts with a comment: what it does, what it uses.
- Logic in hooks / lib (useProductCard, useCartDrawer, useBuyBox, lib/*); slot components from `@/themes/active/<Slot>`.
- Access: `can(user, job)` / `allow(job)` / `allowField(job)`; order state only through lib/checkout/stageRules.
- Cache from hooks: `@/lib/revalidate`, not next/cache. Never read all products through the Local API on a request.
- Tailwind canonical classes (`pnpm tw:canonical`), no apostrophes in globals.css comments.
- Schema: no `defaultValue` changes, no `admin.condition` on fields; check `PAYLOAD_PUSH=false pnpm -s migrate:create check`.

## 7. Done means checked

1. `pnpm tsc --noEmit` and `pnpm test:int` (add a test for new rules / money logic).
2. Visual change → the `visual-qa` agent (360 / 402 / 768 / 1440); buy path change → `checkout-review`.
3. `pnpm test:smoke` before a commit that touches checkout, cart, orders or the admin order panel.
4. Commit in Ukrainian, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push / deploy only when asked.
5. Report to the user in Russian: what changed for them, what was checked, what is left (with file links).

## Gotchas

- No apostrophes in CSS comments in globals.css (Tailwind silently drops the next rule).
- «₴» needs the BH Hryvnia font cut in front of the stack and a no-break space before it (uahWhole / formatUAH do it).
- Shoot the admin at 1680 px (Payload folds the menu at ≤ 1440) and the storefront at 360 / 402 / 768 / 1440.
- A visible change isn't done until visual-qa looked at it — the user kept finding wrapped words and overlaps.
- Ukrainian copy: «ʼ» / «’» apostrophes, «…» quotes, no English leftovers in buttons and errors (NP errors are translated in carriers.server npHuman).
