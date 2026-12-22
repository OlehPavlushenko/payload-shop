// An order's lines from the database (the checkout and the order edit): each wanted item priced from the stored
// product / variant (the browser's prices are never trusted) and checked against stock (plus what an edited order
// already holds), and the discounts engine's split put onto the lines with a gift line taken off stock while one
// is left (splitDiscounts). Uses the Payload Local API, lib/checkout/orderLines, lib/checkout/lines giftInfo.
import type { Payload } from 'payload'

import type { Media, Product, Variant } from '@/payload-types'
import type { priceCartOnServer } from '@/lib/discounts/server'
import { giftInfo } from './lines'
import { stockKey, type OrderItemInput, type OrderLine, type StockLine } from './orderLines'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

/**
 * The wanted items as order lines priced from the database, each checked against stock (plus `held`: pieces an
 * edited order already holds), and what to take off stock. Shared by the checkout and the order edit.
 */
export async function linesFromDb(
  payload: Payload,
  wanted: OrderItemInput[],
  held: Map<string, number> = new Map(),
): Promise<
  | { ok: true; lines: OrderLine[]; stock: StockLine[] }
  | { ok: false; status: number; message: string }
> {
  const fail = (status: number, message: string) => ({ ok: false as const, status, message })
  const products = await payload.find({
    collection: 'products',
    where: { id: { in: [...new Set(wanted.map((i) => i.product))] } },
    limit: 100,
    depth: 1,
    overrideAccess: true,
    draft: false,
  })
  const variantIds = wanted.map((i) => i.variant).filter((v): v is number => !!v)
  const variants = variantIds.length
    ? await payload.find({
        collection: 'variants',
        where: { id: { in: [...new Set(variantIds)] } },
        limit: 100,
        depth: 1,
        overrideAccess: true,
        draft: false,
      })
    : { docs: [] as Variant[] }

  const lines: OrderLine[] = []
  // What to take off stock: quantities, taken off the stored inventory once the order exists
  const stock: StockLine[] = []
  for (const w of wanted) {
    const p = products.docs.find((d) => d.id === w.product) as Product | undefined
    if (!p || p._status !== 'published')
      return fail(409, 'Один із товарів більше не продається. Оновіть кошик.')
    const v = w.variant
      ? (variants.docs.find((d) => d.id === w.variant) as Variant | undefined)
      : undefined
    if (p.enableVariants && (!v || idOf(v.product) !== p.id))
      return fail(409, `Оберіть варіант для «${p.title}».`)
    // A variant only of this product, and only when it has variants: never another product's (cheaper) price
    if (w.variant && (!p.enableVariants || !v || idOf(v.product) !== p.id))
      return fail(409, 'Кошик змінився. Оновіть сторінку.')
    const price = (v ? v.priceInUAH : p.priceInUAH) ?? 0
    if (price <= 0) return fail(409, `«${p.title}» зараз без ціни. Напишіть нам.`)
    const inventory =
      ((v ? v.inventory : p.inventory) ?? 0) +
      (held.get(stockKey(v ? 'variants' : 'products', v ? v.id : p.id)) ?? 0)
    const already = lines
      .filter((l) => l.product === p.id && l.variant === (v?.id ?? null))
      .reduce((s, l) => s + l.quantity, 0)
    if (inventory < already + w.quantity) {
      return fail(
        409,
        inventory > 0
          ? `«${p.title}»: у наявності лише ${inventory} шт.`
          : `«${p.title}» закінчився.`,
      )
    }
    stock.push({ collection: v ? 'variants' : 'products', id: v ? v.id : p.id, qty: w.quantity })
    const media = (m: unknown) => (m && typeof m === 'object' ? (m as Media) : null)
    lines.push({
      product: p.id,
      variant: v?.id ?? null,
      title: p.title,
      options: (v?.options ?? [])
        .map((o) => (typeof o === 'object' ? o.label : ''))
        .filter(Boolean)
        .join(' / '),
      slug: p.slug ?? '',
      image: media(p.gallery?.[0]?.image)?.url ?? null,
      price,
      quantity: w.quantity,
    })
  }

  return { ok: true, lines, stock }
}

type Priced = Awaited<ReturnType<typeof priceCartOnServer>>['result']

/** The engine's split onto the lines (discounts, total); a gift line appended, onto stock while one is left. */
export async function splitDiscounts(
  payload: Payload,
  lines: OrderLine[],
  stock: StockLine[],
  r: Priced,
  held: Map<string, number> = new Map(),
) {
  r.lines.forEach((rl, k) => {
    if (rl.gift) {
      lines.push({
        product: rl.product,
        variant: rl.variant,
        title: rl.title ?? 'Подарунок',
        options: rl.options ?? '',
        slug: '',
        image: null,
        price: rl.price,
        quantity: 1,
        gift: true,
        discounts: rl.discounts,
        total: rl.total,
      })
      return
    }
    lines[k].discounts = rl.discounts
    lines[k].total = rl.total
  })
  // Which set each line is in (the engine's sets; index = the line's place before the gifts). A line holds
  // one tag: the discounted sets come first and keep theirs, or an edit of the order would lose their discount
  for (const set of r.sets ?? []) {
    for (const { index } of set.lines)
      if (lines[index] && !lines[index].gift && !lines[index].set)
        lines[index].set = { key: set.claim, title: set.title, percent: set.percent }
  }
  for (const g of r.lines.filter((l) => l.gift)) {
    // The gift's link and photo for the order page and e-mails
    const gp = await giftInfo(payload, g.product)
    const gl = lines.find((l) => l.gift && l.product === g.product)
    if (gp && gl) {
      gl.slug = gp.slug
      gl.image = gp.image
    }
    const coll = g.variant ? 'variants' : 'products'
    const doc = (await payload
      .findByID({
        collection: coll,
        id: (g.variant ?? g.product) as number,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)) as { inventory?: number | null } | null
    const taken = stock
      .filter((s) => s.collection === coll && s.id === (g.variant ?? g.product))
      .reduce((n, s) => n + s.qty, 0)
    if (
      (doc?.inventory ?? 0) +
        (held.get(stockKey(coll, (g.variant ?? g.product) as number)) ?? 0) -
        taken -
        1 >=
      0
    )
      stock.push({ collection: coll, id: (g.variant ?? g.product) as number, qty: 1 })
  }
}
