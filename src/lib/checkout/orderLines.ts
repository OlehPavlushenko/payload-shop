// An order's lines (types shared by the checkout, the order page, the admin, e-mails, receipts and refunds) and the
// pure steps on them: what an order holds on stock (heldBy, for an order edit), each set's claim on its first line
// with a gift set's packaging and card (tagSets), the gift-set note for the manager (giftNoteOf).
// Uses lib/discounts/engine, lib/bundles and lib/orders/composition types only (safe to import anywhere).
import type { Order } from '@/payload-types'
import type { LineDiscount } from '@/lib/discounts/engine'
import type { BundleClaim } from '@/lib/bundles'
import type { LineSet } from '@/lib/orders/composition'

export type OrderItemInput = { product: number; variant?: number | null; quantity: number }

export type OrderLine = {
  product: number
  variant: number | null
  title: string
  options: string
  slug: string
  image: string | null
  price: number
  quantity: number
  /** The discounts on this line (lib/discounts/engine), kopecks. */
  discounts?: LineDiscount[]
  /** price × quantity − the discounts: what the line is worth (refunds and receipts read this). */
  total?: number
  /** A gift from a «Подарунок» discount (sold at 1 ₴). */
  gift?: boolean
  /** The «Збери свій набір» / «Купують разом» set this line is in, a gift set's packaging (wrap) and card
   * (lib/orders/composition reads it to draw the set as one card). */
  set?: LineSet
}

export type StockLine = { collection: 'products' | 'variants'; id: number; qty: number }
export const stockKey = (collection: StockLine['collection'], id: number) => `${collection}/${id}`

/** What an order holds now, per product / variant (an edit may reuse those pieces: they are already off stock). */
export function heldBy(order: Pick<Order, 'lines'>): Map<string, number> {
  const held = new Map<string, number>()
  for (const l of (order.lines ?? []) as OrderLine[]) {
    const k = stockKey(l.variant ? 'variants' : 'products', (l.variant ?? l.product) as number)
    held.set(k, (held.get(k) ?? 0) + l.quantity)
  }
  return held
}

/** Each set's claim on its first line (editOrder prices the set again from it); a gift set's packaging line and
 * card text join its set (lib/orders/composition draws them in the set's card). */
export function tagSets(lines: OrderLine[], claims: BundleClaim[], sets: { claim: number }[] = []) {
  claims.forEach((c, k) => {
    const first = lines.find((l) => l.set?.key === k && !l.set.wrap)
    if (!first?.set) {
      // The same set twice: its lines carry the first one's tag, so the claim is kept beside that one's
      const home = lines.find((l) => l.set && !l.set.wrap && c.products.includes(l.product))?.set
      if (home && sets.some((s) => s.claim === k)) home.also = [...(home.also ?? []), c]
      return
    }
    first.set.claim = {
      slug: c.slug,
      products: c.products,
      ...(c.variants ? { variants: c.variants } : {}),
    }
    if (!c.gift) return
    const wrapLine = c.gift.wrap
      ? lines.find((l) => l.product === c.gift!.wrap && !l.gift && !l.set)
      : undefined
    if (wrapLine) wrapLine.set = { key: k, title: first.set.title, wrap: true }
    if (c.gift.card) first.set.card = c.gift.card
  })
}

/** «Зробити подарунком» sets for the manager: the set, its packaging (a line of this order) and the card — also a set
 * that fell short of its discount (still a gift); its name from the engine's set, else the builder's. */
export function giftNoteOf(
  lines: OrderLine[],
  claims: BundleClaim[],
  sets: { claim: number; title: string }[],
  builders: { slug: string; title: string }[],
) {
  return claims
    .map((c, k) => {
      const g = c.gift
      if (!g) return ''
      const title =
        sets.find((s) => s.claim === k)?.title ??
        builders.find((b) => b.slug === c.slug)?.title ??
        'Набір'
      const wrapLine = g.wrap ? lines.find((l) => l.product === g.wrap && !l.gift) : undefined
      return [
        `🎁 ${title}`,
        wrapLine ? `пакування: ${wrapLine.title}` : 'без пакування',
        g.card ? `листівка: «${g.card}»` : 'без листівки',
      ].join('\n')
    })
    .filter(Boolean)
    .join('\n\n')
}
