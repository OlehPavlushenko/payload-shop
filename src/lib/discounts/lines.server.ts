// The cart's lines for the discounts (lib/discounts/server): priced from the database (published products, the chosen
// variant, more than MAX_LINE_QTY of one item refused, never dropped), with each product's categories and their
// ancestors, and the subscribed lines' percents («Підписка», lib/subscriptions). Payload Local API.
import type { Payload } from 'payload'

import { featureOn } from '@/lib/features'
import { cleanSubs, productSubPercent, subKey, subRulesOf } from '@/lib/subscriptions'
import type { Product, Variant } from '@/payload-types'

import type { EngineLine } from './engine'
import { piecesOf } from './positions'

export type CartLineIn = { product: number; variant: number | null; quantity: number }
export type PricedLine = EngineLine & {
  title: string
  options: string
  slug: string
  image: string | null
  inventory: number
  /** A ready set: how many things are in it (products.setPieces), else 1. */
  pieces: number
}

export const idOf = (v: unknown) =>
  v && typeof v === 'object' ? (v as { id: number }).id : (v as number)
export const ids = (v: unknown) =>
  Array.isArray(v) ? v.map(idOf).filter((x): x is number => typeof x === 'number') : []

/** Categories with their ancestors (a product in «Фітокомплекси» is in «Здоров’я» too). */
export async function categoryAncestors(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'categories',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { parent: true, title: true, kind: true },
  })
  const parent = new Map(docs.map((d) => [d.id, d.parent ? idOf(d.parent) : null]))
  const titles = new Map(docs.map((d) => [d.id, d.title]))
  const kinds = new Map(docs.map((d) => [d.id, d.kind]))
  const up = (id: number) => {
    const out: number[] = []
    for (let x: number | null | undefined = id; x && !out.includes(x); x = parent.get(x))
      out.push(x)
    return out
  }
  return { up, titles, kinds }
}

/** The most of one product / variant in one order line (cart, manual orders, «Змінити товари»). */
export const MAX_LINE_QTY = 99

/** The cart's lines priced from the database (published products, the chosen variant), or why not. */
export async function priceLines(payload: Payload, items: CartLineIn[]) {
  const all = items
    .map((i) => ({
      product: Number(i.product),
      variant: i.variant ? Number(i.variant) : null,
      quantity: Math.floor(Number(i.quantity)),
    }))
    .filter((i) => Number.isInteger(i.product) && i.quantity > 0)
  // More than MAX_LINE_QTY of one item is refused, never dropped quietly: callers match lines by index
  const wanted = all.filter((i) => i.quantity <= MAX_LINE_QTY).slice(0, 50)
  const [{ docs: products }, { docs: variants }, cats] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { id: { in: [...new Set(wanted.map((i) => i.product))] } },
      limit: 100,
      depth: 1,
      overrideAccess: true,
      draft: false,
    }),
    payload.find({
      collection: 'variants',
      where: { id: { in: [...new Set(wanted.map((i) => i.variant).filter(Boolean))] } },
      limit: 100,
      depth: 1,
      overrideAccess: true,
      draft: false,
    }),
    categoryAncestors(payload),
  ])
  const lines: PricedLine[] = []
  const errors: string[] = []
  if (wanted.length < all.length)
    errors.push(`Не більше ${MAX_LINE_QTY} шт. одного товару в замовленні.`)
  for (const w of wanted) {
    const p = products.find((d) => d.id === w.product) as Product | undefined
    if (!p || p._status !== 'published') {
      errors.push('Один із товарів більше не продається. Оновіть кошик.')
      continue
    }
    const v = w.variant
      ? (variants.find((d) => d.id === w.variant) as Variant | undefined)
      : undefined
    if (p.enableVariants && (!v || idOf(v.product) !== p.id)) {
      errors.push(`Оберіть варіант для «${p.title}».`)
      continue
    }
    // A variant only of this product, and only when it has variants (placeOrder refuses the same)
    if (w.variant && (!p.enableVariants || !v || idOf(v.product) !== p.id)) {
      errors.push('Кошик змінився. Оновіть сторінку.')
      continue
    }
    const price = (v ? v.priceInUAH : p.priceInUAH) ?? 0
    const old = (v ? v.compareAtPriceInUAH : p.compareAtPriceInUAH) ?? 0
    const media = p.gallery?.[0]?.image
    lines.push({
      product: p.id,
      variant: v?.id ?? null,
      price,
      quantity: w.quantity,
      categories: [...new Set(ids(p.categories).flatMap(cats.up))],
      onSale: old > price,
      title: p.title,
      options: (v?.options ?? [])
        .map((o) => (typeof o === 'object' ? o.label : ''))
        .filter(Boolean)
        .join(' / '),
      slug: p.slug ?? '',
      image: media && typeof media === 'object' ? (media.url ?? null) : null,
      inventory: (v ? v.inventory : p.inventory) ?? 0,
      pieces: piecesOf(p),
    })
  }
  return { lines, errors, products: products as Product[], cats }
}

/** The subscribed lines' percent by `product:variant` (only products that allow a subscription; app on). */
export function subscriptionPercents(
  products: Product[],
  settings: { subscriptions?: Parameters<typeof subRulesOf>[0] },
  subscribe: unknown,
  lines: { product: number; variant: number | null }[],
): Record<string, number> {
  const picks = cleanSubs(subscribe)
  if (!picks.length || !featureOn('subscriptions')) return {}
  const rules = subRulesOf(settings.subscriptions)
  const out: Record<string, number> = {}
  for (const s of picks) {
    if (!lines.some((l) => l.product === s.product && l.variant === s.variant)) continue
    const pct = productSubPercent(
      products.find((p) => p.id === s.product),
      rules,
    )
    if (pct !== null) out[subKey(s.product, s.variant)] = pct
  }
  return out
}
