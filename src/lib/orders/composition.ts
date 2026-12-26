// An order's goods as the buyer and the manager should read them — one model for the thank-you / account order page
// (components/order/OrderDetails), the admin order panel (components/admin/OrderPanel) and the e-mails
// (lib/emails.server):
//   - groups: each «Збери свій набір» / «Купують разом» set as one card (its lines, its saving once, the packaging
//     and the card text of a gift set), then the other goods;
//   - each line: final price with the price before discounts struck, and badges for what is particular to it
//     (Підписка, Подарунок, Більше — вигідніше, a product discount) — the set's own discount is on the set, not on lines;
//   - summary rows: each set's saving, then the other discounts (one row each), never the per-line kopeck split.
// New orders carry the set on each line (lines[i].set, written by lib/checkout/orderLines.server splitDiscounts / orderLines tagSets);
// older ones are grouped by their «bundle» discount into one card titled by totals.bundleNote, the packaging and the
// card read from contact.giftNote. Plain TypeScript.
import type { BundleClaim } from '@/lib/bundles'
import { KYIV_TZ } from '@/lib/dates'
import type { Order } from '@/payload-types'
import { SUB_STATUS, intervalLabel, type SubStatus } from '@/lib/subscriptions'

/** Which set a line belongs to (orders.lines[i].set). */
/** `claim` (on the set's first line) = what the buyer put together, so «Змінити товари» can price the set again. */
export type LineSet = {
  key: number
  title: string
  percent?: number
  wrap?: boolean
  card?: string
  claim?: { slug: string; products: number[]; variants?: (number | null)[] }
  /** Further sets of the same lines (the same set put together twice): a line has one tag */
  also?: BundleClaim[]
}

type StoredLine = {
  product?: number
  variant?: number | null
  title: string
  options?: string
  slug?: string
  image?: string | null
  price: number
  quantity: number
  total?: number | null
  gift?: boolean | null
  discounts?: { id: string; title: string; class?: string; amount: number }[] | null
  set?: LineSet | null
}

export type BadgeTone = 'sub' | 'gift' | 'volume' | 'sale'
export type Badge = { label: string; tone: BadgeTone; amount?: number }

export type CompLine = {
  index: number
  title: string
  options: string
  slug: string
  image: string | null
  quantity: number
  price: number
  /** price × quantity */
  gross: number
  /** what the line costs after the discounts shown on it (the set's share is NOT taken off: the set card shows it) */
  final: number
  badges: Badge[]
  gift: boolean
}

/** A subscription this order started or belongs to (lib/orders/orderSubs.server reads them; plain data). */
export type SubInfo = {
  /** the subscription's id (the admin links to it) */
  id?: number
  days: number
  status: SubStatus
  /** the buyer's page /subscription/<key> */
  href?: string
  /** the next delivery (ISO), for an active one */
  next?: string | null
  /** which delivery of the subscription this order is (1 = the order that started it) */
  seq?: number
  /** its goods, to find the order's lines that belong to it */
  items?: { product: number; variant: number | null }[]
}

export type CompGroup = {
  kind: 'set' | 'items' | 'subscription'
  /** «Набір «Програма для схуднення»» / «Комплект «Купують разом»» */
  title: string
  percent?: number
  /** the set's discount, kopecks */
  saving: number
  lines: CompLine[]
  /** a gift set's packaging line and card text */
  wrap?: CompLine
  card?: string
  /** kind «subscription»: the subscription (absent when the order alone can't say, e.g. in an e-mail) */
  sub?: SubInfo
}

export type Composition = {
  groups: CompGroup[]
  rows: { label: string; amount: number }[]
  count: number
}

const BUILTIN: Record<string, BadgeTone> = { subscription: 'sub', volume: 'volume' }

/** «Програма для схуднення» → «Набір «Програма для схуднення»»; titles that already say what they are stay. */
export const setTitle = (t: string) =>
  /^(набір|комплект|збери)/i.test(t.trim()) ? t.trim() : `Набір «${t.trim()}»`

/** inGroup: what the line's group already says is not repeated as a pill (a subscription group: «Підписка»). A set's
 * share is never taken off a line: the set card shows it (for a subscription line from an older order too). */
function compLine(
  l: StoredLine,
  index: number,
  inGroup: 'set' | 'items' | 'subscription' = 'items',
): CompLine {
  const gross = l.price * l.quantity
  const badges: Badge[] = []
  let off = 0
  for (const d of l.discounts ?? []) {
    if (!(d.amount > 0) || d.id === 'bundle') continue
    off += d.amount
    if (l.gift || (inGroup === 'subscription' && d.id === 'subscription')) continue
    const tone = BUILTIN[d.id] ?? 'sale'
    badges.push({
      label:
        d.id === 'subscription' ? 'Підписка' : d.id === 'volume' ? 'Більше — вигідніше' : d.title,
      tone,
      amount: d.amount,
    })
  }
  if (l.gift) badges.unshift({ label: 'Подарунок', tone: 'gift' })
  return {
    index,
    title: l.title,
    options: l.options ?? '',
    slug: l.slug ?? '',
    image: l.image ?? null,
    quantity: l.quantity,
    price: l.price,
    gross,
    final: Math.max(0, gross - off),
    badges,
    gift: !!l.gift,
  }
}

function subGroup(lines: (readonly [StoredLine, number])[], sub?: SubInfo): CompGroup {
  const saving = lines.reduce((s, [l]) => s + subOff(l), 0)
  return {
    kind: 'subscription',
    title: 'Підписка',
    // No percent: on stored orders it is rarely a round number (taken after other discounts) and read wrong
    saving,
    lines: lines.map(([l, i]) => compLine(l, i, 'subscription')),
    ...(sub ? { sub } : {}),
  }
}

const bundleOff = (l: StoredLine) =>
  (l.discounts ?? []).filter((d) => d.id === 'bundle').reduce((s, d) => s + d.amount, 0)

const dayMonth = (iso: string) =>
  new Date(iso).toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    timeZone: KYIV_TZ,
  })

/** What a «Підписка» group says, the same on the order page, in the admin and in e-mails: the heading («Підписка ·
 * кожні 30 днів»), the state label, and one line on what it means for this order. */
export function subSummary(g: Pick<CompGroup, 'sub' | 'percent'>): {
  title: string
  status?: string
  note: string
} {
  const s = g.sub
  if (!s)
    return {
      title: 'Підписка',
      note: 'Знижка за підписку. Кожну наступну доставку ви підтверджуєте перед відправкою.',
    }
  const title = `Підписка · ${intervalLabel(s.days)}`
  const status = SUB_STATUS[s.status]?.label
  const nth = s.seq && s.seq > 1 ? `Доставка №${s.seq} за підпискою. ` : ''
  if (s.status === 'cancelled')
    return {
      title,
      status,
      note: `${nth}Підписку скасовано — це замовлення лишається разовою покупкою зі знижкою підписки, нових доставок не буде.`,
    }
  if (s.status === 'pending')
    return { title, status, note: 'Підписка почнеться, щойно це замовлення буде оплачене.' }
  if (s.status === 'paused')
    return {
      title,
      status,
      note: `${nth}Підписка на паузі${s.next ? ` до ${dayMonth(s.next)}` : ''}.`,
    }
  return {
    title,
    status,
    note: `${nth}${s.next ? `Наступна доставка — ${dayMonth(s.next)}. ` : ''}Перед кожною нагадаємо, а замовлення створимо лише після вашого підтвердження.`,
  }
}

const subOff = (l: StoredLine) =>
  (l.discounts ?? []).filter((d) => d.id === 'subscription').reduce((s, d) => s + d.amount, 0)

export function orderComposition(
  order: Pick<Order, 'lines' | 'totals' | 'contact'>,
  opts: { subs?: SubInfo[] } = {},
): Composition {
  const stored = ((order.lines ?? []) as StoredLine[]).filter(Boolean)
  const used = new Set<number>()
  const groups: CompGroup[] = []
  const tagged = stored.some((l) => l.set)

  // Subscription lines first, one group per subscription (matched by product / variant), so they never hide in a set
  // card; their set share (if any) is added to the set's saving below, so the summary still adds up
  const subLines = stored.map((l, i) => [l, i] as const).filter(([l]) => !l.gift && subOff(l) > 0)
  let subBundle = 0
  const subs = opts.subs ?? []
  const pending = [...subLines]
  for (const sub of subs) {
    const mine = pending.filter(
      ([l]) =>
        !sub.items?.length ||
        sub.items.some((it) => it.product === l.product && it.variant === (l.variant ?? null)),
    )
    if (!mine.length) continue
    mine.forEach((m) => pending.splice(pending.indexOf(m), 1))
    groups.push(subGroup(mine, sub))
  }
  if (pending.length)
    groups.push(subGroup(pending, subs.length === 1 && !groups.length ? subs[0] : undefined))
  for (const [l, i] of subLines) {
    used.add(i)
    subBundle += bundleOff(l)
  }

  if (tagged) {
    // New orders: the sets as the engine counted them
    const keys = [
      ...new Set(
        stored.filter((l, i) => !used.has(i) && l.set && !l.set.wrap).map((l) => l.set!.key),
      ),
    ]
    for (const key of keys) {
      const own = stored
        .map((l, i) => [l, i] as const)
        .filter(([l, i]) => !used.has(i) && l.set?.key === key)
      const items = own.filter(([l]) => !l.set!.wrap)
      const wrap = own.find(([l]) => l.set!.wrap)
      own.forEach(([, i]) => used.add(i))
      const first = items[0]?.[0].set
      // The card text sits on the set's first line, which may have gone to a «Підписка» group
      const card = stored.find((l) => l.set?.key === key && l.set.card)?.set?.card
      groups.push({
        kind: 'set',
        title: setTitle(first?.title ?? 'Набір'),
        percent: first?.percent,
        saving: items.reduce((s, [l]) => s + bundleOff(l), 0),
        lines: items.map(([l, i]) => compLine(l, i)),
        ...(wrap ? { wrap: compLine(wrap[0], wrap[1]) } : {}),
        ...(card ? { card } : {}),
      })
    }
  } else {
    // Older orders: the lines with a set discount as one card; packaging and card from the gift note
    const inSet = stored
      .map((l, i) => [l, i] as const)
      .filter(([l, i]) => !used.has(i) && !l.gift && bundleOff(l) > 0)
    if (inSet.length) {
      const note = order.contact?.giftNote ?? ''
      const wrapTitle = note.match(/пакування: (.+)/)?.[1]?.trim()
      const card = note.match(/листівка: «([\s\S]*?)»/)?.[1]
      const wrapIndex = wrapTitle
        ? stored.findIndex(
            (l, i) => !l.gift && l.title === wrapTitle && !inSet.some(([, j]) => j === i),
          )
        : -1
      inSet.forEach(([, i]) => used.add(i))
      if (wrapIndex >= 0) used.add(wrapIndex)
      const title = order.totals?.bundleNote || 'Набір'
      groups.push({
        kind: 'set',
        title: title.includes(',') ? `Набори: ${title}` : setTitle(title),
        saving: inSet.reduce((s, [l]) => s + bundleOff(l), 0),
        lines: inSet.map(([l, i]) => compLine(l, i)),
        ...(wrapIndex >= 0 ? { wrap: compLine(stored[wrapIndex], wrapIndex) } : {}),
        ...(card ? { card } : {}),
      })
    }
  }

  // A subscription line's set share (older orders split it by kopecks) is counted in its set's saving
  const firstSet = groups.find((g) => g.kind === 'set')
  if (subBundle > 0 && firstSet) firstSet.saving += subBundle
  // The rest: ordinary goods, the gifts last
  const rest = stored.map((l, i) => [l, i] as const).filter(([, i]) => !used.has(i))
  const plain = [...rest.filter(([l]) => !l.gift), ...rest.filter(([l]) => l.gift)].map(([l, i]) =>
    compLine(l, i),
  )
  if (plain.length)
    groups.push({
      kind: 'items',
      title: groups.length ? 'Інші товари' : 'Товари',
      saving: 0,
      lines: plain,
    })

  // Summary: each set's saving, then every other discount once (totals.applied), else the older totals
  const rows: { label: string; amount: number }[] = groups
    .filter((g) => g.kind === 'set' && g.saving > 0)
    .map((g) => ({ label: g.title, amount: g.saving }))
  if (subBundle > 0 && !firstSet)
    rows.push({ label: order.totals?.bundleNote || 'Знижка за набір', amount: subBundle })
  const t = order.totals ?? {}
  const applied = Array.isArray(t.applied)
    ? (t.applied as {
        id?: string
        title?: string
        code?: string
        amount?: number
        builtin?: string
      }[])
    : null
  if (applied) {
    for (const a of applied) {
      if (!((a.amount ?? 0) > 0) || a.builtin === 'bundle') continue
      rows.push({
        label: a.code
          ? `Промокод ${a.code}`
          : a.builtin === 'volume'
            ? 'Більше — вигідніше'
            : a.title || 'Знижка',
        amount: a.amount ?? 0,
      })
    }
  } else {
    if (!groups.some((g) => g.kind === 'set') && (t.bundleDiscount ?? 0) > 0)
      rows.push({ label: t.bundleNote || 'Знижка за набір', amount: t.bundleDiscount ?? 0 })
    if ((t.volumeDiscount ?? 0) > 0)
      rows.push({ label: 'Більше — вигідніше', amount: t.volumeDiscount ?? 0 })
    if ((t.discount ?? 0) > 0)
      rows.push({
        label: t.discountCode ? `Промокод ${t.discountCode}` : 'Знижка',
        amount: t.discount ?? 0,
      })
  }
  return { groups, rows, count: stored.reduce((n, l) => n + (l.quantity || 0), 0) }
}
