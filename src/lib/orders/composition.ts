// An order's goods as the buyer and the manager should read them — one model for the thank-you / account order page
// (components/order/OrderDetails), the admin order panel (components/admin/OrderPanel) and the e-mails
// (lib/emails.server):
//   - groups: each «Збери свій набір» / «Купують разом» set as one card (its lines, its saving once, the packaging
//     and the card text of a gift set), then the other goods;
//   - each line: final price with the price before discounts struck, and badges for what is particular to it
//     (Підписка, Подарунок, Більше — вигідніше, a product discount) — the set's own discount is on the set, not on lines;
//   - summary rows: each set's saving, then the other discounts (one row each), never the per-line kopeck split.
// New orders carry the set on each line (lines[i].set, written by placeOrder.server splitDiscounts / tagGiftSets);
// older ones are grouped by their «bundle» discount into one card titled by totals.bundleNote, the packaging and the
// card read from contact.giftNote. Plain TypeScript.
import type { Order } from '@/payload-types'

/** Which set a line belongs to (orders.lines[i].set). */
export type LineSet = { key: number; title: string; percent?: number; wrap?: boolean; card?: string }

type StoredLine = {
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

export type CompGroup = {
  kind: 'set' | 'items'
  /** «Набір «Програма для схуднення»» / «Комплект «Купують разом»» */
  title: string
  percent?: number
  /** the set's discount, kopecks */
  saving: number
  lines: CompLine[]
  /** a gift set's packaging line and card text */
  wrap?: CompLine
  card?: string
}

export type Composition = { groups: CompGroup[]; rows: { label: string; amount: number }[]; count: number }

const BUILTIN: Record<string, BadgeTone> = { subscription: 'sub', volume: 'volume' }

/** «Програма для схуднення» → «Набір «Програма для схуднення»»; titles that already say what they are stay. */
export const setTitle = (t: string) => (/^(набір|комплект|збери)/i.test(t.trim()) ? t.trim() : `Набір «${t.trim()}»`)

function compLine(l: StoredLine, index: number): CompLine {
  const gross = l.price * l.quantity
  const badges: Badge[] = []
  let off = 0
  for (const d of l.discounts ?? []) {
    if (!(d.amount > 0) || d.id === 'bundle') continue
    off += d.amount
    if (l.gift) continue
    const tone = BUILTIN[d.id] ?? 'sale'
    badges.push({ label: d.id === 'subscription' ? 'Підписка' : d.id === 'volume' ? 'Більше — вигідніше' : d.title, tone, amount: d.amount })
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

const bundleOff = (l: StoredLine) => (l.discounts ?? []).filter((d) => d.id === 'bundle').reduce((s, d) => s + d.amount, 0)

export function orderComposition(order: Pick<Order, 'lines' | 'totals' | 'contact'>): Composition {
  const stored = ((order.lines ?? []) as StoredLine[]).filter(Boolean)
  const used = new Set<number>()
  const groups: CompGroup[] = []
  const tagged = stored.some((l) => l.set)

  if (tagged) {
    // New orders: the sets as the engine counted them
    const keys = [...new Set(stored.filter((l) => l.set && !l.set.wrap).map((l) => l.set!.key))]
    for (const key of keys) {
      const own = stored.map((l, i) => [l, i] as const).filter(([l]) => l.set?.key === key)
      const items = own.filter(([l]) => !l.set!.wrap)
      const wrap = own.find(([l]) => l.set!.wrap)
      own.forEach(([, i]) => used.add(i))
      const first = items[0]?.[0].set
      groups.push({
        kind: 'set',
        title: setTitle(first?.title ?? 'Набір'),
        percent: first?.percent,
        saving: items.reduce((s, [l]) => s + bundleOff(l), 0),
        lines: items.map(([l, i]) => compLine(l, i)),
        ...(wrap ? { wrap: compLine(wrap[0], wrap[1]) } : {}),
        ...(items.find(([l]) => l.set!.card)?.[0].set?.card ? { card: items.find(([l]) => l.set!.card)![0].set!.card } : {}),
      })
    }
  } else {
    // Older orders: the lines with a set discount as one card; packaging and card from the gift note
    const inSet = stored.map((l, i) => [l, i] as const).filter(([l]) => !l.gift && bundleOff(l) > 0)
    if (inSet.length) {
      const note = order.contact?.giftNote ?? ''
      const wrapTitle = note.match(/пакування: (.+)/)?.[1]?.trim()
      const card = note.match(/листівка: «([\s\S]*?)»/)?.[1]
      const wrapIndex = wrapTitle ? stored.findIndex((l, i) => !l.gift && l.title === wrapTitle && !inSet.some(([, j]) => j === i)) : -1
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

  // The rest: ordinary goods, the gifts last
  const rest = stored.map((l, i) => [l, i] as const).filter(([, i]) => !used.has(i))
  const plain = [...rest.filter(([l]) => !l.gift), ...rest.filter(([l]) => l.gift)].map(([l, i]) => compLine(l, i))
  if (plain.length) groups.push({ kind: 'items', title: groups.length ? 'Інші товари' : 'Товари', saving: 0, lines: plain })

  // Summary: each set's saving, then every other discount once (totals.applied), else the older totals
  const rows: { label: string; amount: number }[] = groups.filter((g) => g.kind === 'set' && g.saving > 0).map((g) => ({ label: g.title, amount: g.saving }))
  const t = order.totals ?? {}
  const applied = Array.isArray(t.applied) ? (t.applied as { id?: string; title?: string; code?: string; amount?: number; builtin?: string }[]) : null
  if (applied) {
    for (const a of applied) {
      if (!((a.amount ?? 0) > 0) || a.builtin === 'bundle') continue
      rows.push({ label: a.code ? `Промокод ${a.code}` : a.builtin === 'volume' ? 'Більше — вигідніше' : a.title || 'Знижка', amount: a.amount ?? 0 })
    }
  } else {
    if (!groups.some((g) => g.kind === 'set') && (t.bundleDiscount ?? 0) > 0) rows.push({ label: t.bundleNote || 'Знижка за набір', amount: t.bundleDiscount ?? 0 })
    if ((t.volumeDiscount ?? 0) > 0) rows.push({ label: 'Більше — вигідніше', amount: t.volumeDiscount ?? 0 })
    if ((t.discount ?? 0) > 0) rows.push({ label: t.discountCode ? `Промокод ${t.discountCode}` : 'Знижка', amount: t.discount ?? 0 })
  }
  return { groups, rows, count: stored.reduce((n, l) => n + (l.quantity || 0), 0) }
}
