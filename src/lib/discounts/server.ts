// The discounts for a cart on the server (docs/DISCOUNTS.md §3 step 1): prices the lines from the database, finds
// the candidates — the active automatic discounts, the entered code (checked: exists, active, dates, usage, the
// buyer's eligibility and limits, a personal e-mail — exact Ukrainian texts of §5.3) and the built-ins
// «Більше — вигідніше» (product tiers / the shop default), «Збери свій набір» (the buyer's set claims) and «Підписка»
// (the lines the buyer subscribes to, lib/subscriptions) — turns
// them into engine discounts and runs lib/discounts/engine. Used by the checkout (lib/checkout/placeOrder.server,
// strict: the buyer's phone and e-mail are known), the cart preview (POST /next/cart/price) and the admin's
// «Перевірити на кошику» (include: a discount as saved, whatever its dates). A typed code is a discount's own code or
// one of its generated one-off codes (collections/DiscountCodes; a discount with generated codes takes only those).
// Payload Local API.
import { KYIV_TZ } from '@/lib/dates'
import type { Payload, Where } from 'payload'

import { bundleDefs } from '@/lib/bundles.server'
import { togetherDefs } from '@/lib/together.server'
import { cleanClaims, type BundleClaim } from '@/lib/bundles'
import { normalizeCode } from '@/lib/discount'
import { tiersFor } from '@/lib/quantityBreaks'
import { featureOn } from '@/lib/features'
import { cleanSubs, productSubPercent, subKey, subRulesOf } from '@/lib/subscriptions'
import { freeShippingKop } from '@/lib/shipping'
import type { Discount, Product, Variant } from '@/payload-types'

import {
  priceCart,
  type Benefit,
  type EngineDiscount,
  type EngineLine,
  type EngineResult,
  type Tier,
} from './engine'

export type CartLineIn = { product: number; variant: number | null; quantity: number }
export type PricedLine = EngineLine & {
  title: string
  options: string
  slug: string
  image: string | null
  inventory: number
}
export type Customer = { userId?: number | null; email?: string | null; phone?: string | null }

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))
const ids = (v: unknown) =>
  Array.isArray(v) ? v.map(idOf).filter((x): x is number => typeof x === 'number') : []
const dateUk = (iso: string) =>
  new Date(iso).toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    timeZone: KYIV_TZ,
  })

/** Categories with their ancestors (a product in «Фітокомплекси» is in «Здоров’я» too). */
async function categoryAncestors(payload: Payload) {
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

/** How a discount document reads in the engine. */
async function toEngine(
  payload: Payload,
  d: Discount,
  cats: Awaited<ReturnType<typeof categoryAncestors>>,
  cart: PricedLine[],
): Promise<EngineDiscount | null> {
  const appliesTo = d.appliesTo ?? 'order'
  const all = appliesTo === 'order' || appliesTo === 'all'
  const catIds = ids(d.categories)
  let benefit: Benefit
  switch (d.type) {
    case 'percentage':
      benefit = { type: 'percent', percent: d.percent ?? 0 }
      break
    case 'fixed':
      benefit = { type: 'fixedPerOrder', amount: d.amount ?? 0 }
      break
    case 'fixedPerItem':
      benefit = { type: 'fixedPerItem', amount: d.amount ?? 0 }
      break
    case 'fixedPrice':
      benefit = { type: 'fixedPrice', price: d.fixedPrice ?? 0 }
      break
    case 'bxgy':
      benefit = {
        type: 'bxgy',
        buyQty: Math.max(1, d.buyQty ?? 2),
        getQty: Math.max(1, d.getQty ?? 1),
        getPercent: d.getPercent ?? 100,
        maxUses: d.maxUses ?? 0,
      }
      break
    case 'nthItem':
      benefit = { type: 'nthItem', nth: Math.max(2, d.nth ?? 2), percent: d.percent ?? 0 }
      break
    case 'freeShipping':
      benefit = { type: 'freeShipping' }
      break
    case 'gift': {
      const pid = ids(d.giftProduct)[0]
      const vid = ids(d.giftVariant)[0] ?? null
      if (!pid) return null
      const p = (await payload
        .findByID({ collection: 'products', id: pid, depth: 0, overrideAccess: true, draft: false })
        .catch(() => null)) as Product | null
      const v = vid
        ? ((await payload
            .findByID({ collection: 'variants', id: vid, depth: 1, overrideAccess: true })
            .catch(() => null)) as Variant | null)
        : null
      if (!p || p._status !== 'published' || (p.enableVariants && !v)) return null
      const inCart = cart
        .filter((l) => l.product === p.id && l.variant === (v?.id ?? null))
        .reduce((s, l) => s + l.quantity, 0)
      const stock = (v ? v.inventory : p.inventory) ?? 0
      benefit = {
        type: 'gift',
        product: p.id,
        variant: v?.id ?? null,
        price: (v ? v.priceInUAH : p.priceInUAH) ?? 0,
        title: p.title,
        options: (v?.options ?? [])
          .map((o) => (typeof o === 'object' ? o.label : ''))
          .filter(Boolean)
          .join(' / '),
        available: stock > inCart,
      }
      break
    }
    default:
      return null
  }
  const names =
    appliesTo === 'categories' ? catIds.map((c) => cats.titles.get(c)).filter(Boolean) : []
  const brands = appliesTo === 'categories' && catIds.every((c) => cats.kinds.get(c) === 'brand')
  return {
    id: `d${d.id}`,
    code: d.code,
    title: d.title || d.code,
    automatic: d.trigger === 'automatic',
    appliesToOrder: appliesTo === 'order',
    scope: {
      all,
      products: appliesTo === 'products' ? ids(d.products) : [],
      categories: appliesTo === 'categories' ? catIds : [],
      excludeProducts: ids(d.excludeProducts),
      excludeCategories: ids(d.excludeCategories),
      skipSale: !!d.skipSaleItems,
    },
    benefit,
    minSubtotal: d.minSubtotal ?? 0,
    minQuantity: d.minQuantity ?? 0,
    combines: {
      product: d.combinesWith?.product !== false,
      order: d.combinesWith?.order !== false,
      shipping: d.combinesWith?.shipping !== false,
    },
    priority: d.priority ?? 0,
    ...(names.length
      ? {
          scopeLabel: `${brands ? (names.length > 1 ? 'брендів' : 'бренду') : names.length > 1 ? 'категорій' : 'категорії'} ${names.map((n) => `«${n}»`).join(', ')}`,
        }
      : {}),
  }
}

/** «o***@gmail.com»: enough for the buyer to recognise their own address, not the whole of it. */
function maskEmail(email: string): string {
  const [name, domain] = email.trim().split('@')
  return domain ? `${name.slice(0, 1)}***@${domain}` : '***'
}

/** Orders of this buyer that count (not cancelled, not refunded). */
function buyerWhere(c: Customer): Where[] {
  return [
    ...(c.userId ? [{ customer: { equals: c.userId } }] : []),
    ...(c.phone ? [{ 'contact.phone': { equals: c.phone } }] : []),
    ...(c.email ? [{ customerEmail: { equals: c.email.toLowerCase() } }] : []),
  ]
}

/** Can this buyer use the discount? (null = yes, else the text for the buyer). Without strict, unknown contacts pass. */
async function eligible(
  payload: Payload,
  d: Discount,
  c: Customer,
  strict: boolean,
): Promise<string | null> {
  const code = d.code
  const who = buyerWhere(c)
  if (d.onlyEmail) {
    const mail = (c.email ?? '').trim().toLowerCase()
    if ((strict || mail) && mail !== d.onlyEmail.trim().toLowerCase())
      return `Промокод ${code} виданий для пошти ${maskEmail(d.onlyEmail)} — вкажіть її в контактах.`
  }
  if (d.eligibility === 'loggedIn' && !c.userId)
    return `Код ${code} діє для зареєстрованих покупців — увійдіть у кабінет.`
  if (d.eligibility === 'firstOrder' && who.length) {
    const { totalDocs } = await payload.count({
      collection: 'orders',
      overrideAccess: true,
      where: { and: [{ status: { not_in: ['cancelled', 'refunded'] } }, { or: who }] },
    })
    if (totalDocs > 0) return `Код ${code} діє лише на перше замовлення.`
  }
  const limit = d.oncePerCustomer ? 1 : (d.perCustomerLimit ?? 0)
  if (limit > 0 && who.length && d.trigger !== 'automatic') {
    const { totalDocs } = await payload.count({
      collection: 'orders',
      overrideAccess: true,
      where: {
        and: [
          { 'totals.discountCode': { equals: code } },
          { status: { not_in: ['cancelled', 'refunded'] } },
          { or: who },
        ],
      },
    })
    if (totalDocs >= limit) return `Промокод ${code} уже використано з цим телефоном або email.`
  }
  return null
}

/** Is the discount on now (active, dates, usage)? null = yes, else the text (§5.3). */
export function liveError(d: Discount, now = Date.now()) {
  const code = d.code
  if (!d.active || (d.endsAt && Date.parse(d.endsAt) < now)) return `Промокод ${code} уже не діє.`
  if (d.startsAt && Date.parse(d.startsAt) > now)
    return `Промокод ${code} діятиме з ${dateUk(d.startsAt)}.`
  if (d.usageLimit && (d.timesUsed ?? 0) >= d.usageLimit) return `Промокод ${code} вичерпано.`
  return null
}

export type CartPricing = {
  lines: PricedLine[]
  errors: string[]
  result: EngineResult
  /** The entered code: applied, refused before the engine (text), or the engine's verdict. */
  code: { code: string; ok: boolean; info?: boolean; keep?: boolean; message?: string } | null
  /** Discount documents that applied, by engine id (d<id>), for usage counting. */
  used: number[]
  /** The one-off code (collections/DiscountCodes) that applied, to count its use. */
  uniqueCode: number | null
  /** The «Збери свій набір» note for the order («Детокс-набір: 4 шт. −15%»). */
  bundleTitle: string
  /** The claims as the engine saw them (its sets point into this list by index), gifts included. */
  claims: BundleClaim[]
  freeShippingFrom: number
  /** The lines that are a subscription (`product:variant`, products that allow it), whichever discount won on them. */
  subscribed: string[]
}

/** The discounts for a cart. `strict`: at the checkout (the buyer's contacts are final). */
export async function priceCartOnServer(
  payload: Payload,
  input: {
    items: CartLineIn[]
    code?: string | null
    bundles?: unknown
    /** The lines the buyer subscribes to (lib/subscriptions cleanSubs): «Підписка» takes its percent off them. */
    subscribe?: unknown
    customer?: Customer
    strict?: boolean
    include?: Discount
  },
): Promise<CartPricing> {
  const { lines, errors, products, cats } = await priceLines(payload, input.items)
  const settings = await payload.findGlobal({
    slug: 'checkout-settings',
    depth: 0,
    overrideAccess: true,
  })
  const customer = input.customer ?? {}
  const strict = !!input.strict

  // Automatic discounts that are on now
  const { docs: autos } = await payload.find({
    collection: 'discounts',
    where: { and: [{ trigger: { equals: 'automatic' } }, { active: { equals: true } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const candidates: EngineDiscount[] = []
  const docs = new Map<string, Discount>()
  for (const d of autos) {
    if (liveError(d) || (await eligible(payload, d, customer, strict))) continue
    const e = await toEngine(payload, d, cats, lines)
    if (e) {
      candidates.push(e)
      docs.set(e.id, d)
    }
  }

  // The entered code (one at a time)
  let code: CartPricing['code'] = null
  let codeId: string | null = null
  let uniqueCode: number | null = null
  const typed = input.code ? normalizeCode(String(input.code)) : ''
  if (typed && typed.length <= 40) {
    const { docs: found } = await payload.find({
      collection: 'discounts',
      where: { code: { equals: typed } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    let d: Discount | undefined = found[0]
    // A discount with generated one-off codes doesn't take its own name as a code
    if (
      d &&
      (
        await payload.count({
          collection: 'discount-codes',
          where: { discount: { equals: d.id } },
          overrideAccess: true,
        })
      ).totalDocs > 0
    )
      d = undefined
    let oneOff: { id: number; timesUsed: number; usageLimit: number } | null = null
    if (!d) {
      const { docs: codes } = await payload.find({
        collection: 'discount-codes',
        where: { code: { equals: typed } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      const c = codes[0]
      if (c) {
        oneOff = {
          id: c.id,
          timesUsed: c.timesUsed ?? 0,
          usageLimit: Math.max(1, c.usageLimit ?? 1),
        }
        d =
          (await payload
            .findByID({
              collection: 'discounts',
              id: idOf(c.discount),
              depth: 0,
              overrideAccess: true,
            })
            .catch(() => null)) ?? undefined
      }
    }
    const refusal =
      !d || d.trigger === 'automatic'
        ? 'Такого промокоду немає. Перевірте написання.'
        : oneOff && oneOff.timesUsed >= oneOff.usageLimit
          ? `Промокод ${typed} уже використано.`
          : (liveError(d) ?? (await eligible(payload, d, customer, strict)))
    if (refusal || !d)
      code = {
        code: typed,
        ok: false,
        message: refusal || 'Такого промокоду немає. Перевірте написання.',
      }
    else {
      const e = await toEngine(payload, d, cats, lines)
      if (e) {
        if (oneOff) {
          e.code = typed
          uniqueCode = oneOff.id
        }
        candidates.push(e)
        docs.set(e.id, d)
        codeId = e.id
      } else code = { code: typed, ok: false, message: `Промокод ${typed} уже не діє.` }
    }
  }

  // The admin's check: the discount as saved joins whatever its dates, limits and buyers say
  if (input.include && !docs.has(`d${input.include.id}`)) {
    const inc = input.include
    const e = await toEngine(payload, inc, cats, lines)
    if (e) {
      const at = candidates.findIndex((c) => c.id === e.id)
      if (at >= 0) candidates.splice(at, 1)
      candidates.push(e)
      docs.set(e.id, inc)
      if (inc.trigger !== 'automatic' && !codeId) {
        codeId = e.id
        code = null
      }
    }
  }

  // Built-ins: «Більше — вигідніше» and «Збери свій набір»
  const tiers: Record<number, Tier[]> = {}
  for (const p of products) {
    const t = tiersFor(p, settings.volumeDefault).tiers
    if (t.length) tiers[p.id] = t
  }
  if (Object.keys(tiers).length)
    candidates.push({
      id: 'volume',
      title: 'Більше — вигідніше',
      automatic: true,
      appliesToOrder: false,
      builtin: 'volume',
      scope: {
        all: true,
        products: [],
        categories: [],
        excludeProducts: [],
        excludeCategories: [],
        skipSale: false,
      },
      benefit: { type: 'volume', tiers },
      minSubtotal: 0,
      minQuantity: 0,
      combines: { product: true, order: true, shipping: true },
      priority: 0,
    })
  const claims: BundleClaim[] = cleanClaims(input.bundles)
  let bundleTitle = ''
  if (claims.length) {
    // «Збери набір» builders and «Купують разом» sets from product pages (lib/together.server)
    const defs = [...(await bundleDefs(payload)), ...(await togetherDefs(payload, claims))]
    const used = defs.filter((d) => claims.some((c) => c.slug === d.slug))
    bundleTitle = [...new Set(used.map((d) => d.title))].join(', ') || 'Збери свій набір'
    if (used.length)
      candidates.push({
        id: 'bundle',
        title: bundleTitle,
        automatic: true,
        appliesToOrder: false,
        builtin: 'bundle',
        scope: {
          all: true,
          products: [],
          categories: [],
          excludeProducts: [],
          excludeCategories: [],
          skipSale: false,
        },
        benefit: { type: 'bundle', defs: used, claims },
        minSubtotal: 0,
        minQuantity: 0,
        combines: { product: true, order: true, shipping: true },
        priority: 0,
      })
  }

  // «Підписка» (app subscriptions): the subscribed lines of products that allow it, at their percent
  const subPercents = subscriptionPercents(products, settings, input.subscribe, lines)
  if (Object.keys(subPercents).length)
    candidates.push({
      id: 'subscription',
      title: 'Підписка',
      automatic: true,
      appliesToOrder: false,
      builtin: 'subscription',
      scope: {
        all: true,
        products: [],
        categories: [],
        excludeProducts: [],
        excludeCategories: [],
        skipSale: false,
      },
      benefit: { type: 'subscription', percents: subPercents },
      minSubtotal: 0,
      minQuantity: 0,
      combines: { product: true, order: true, shipping: true },
      // On a tie with another product discount the buyer sees «Підписка» (what they chose)
      priority: 1,
    })

  const threshold = freeShippingKop(settings.freeShippingFrom)
  const result = priceCart({ lines, candidates, codeId, shippingThreshold: threshold })
  // A code the engine judged exists and is on: the cart keeps it even when it doesn't apply yet (it may later)
  if (codeId && result.code)
    code = { code: typed || (docs.get(codeId)?.code ?? ''), keep: true, ...result.code }
  const used = result.applied
    .map((a) => docs.get(a.id)?.id)
    .filter((x): x is number => typeof x === 'number')
  // The lowest free-delivery threshold the buyer can reach: the shop's or an automatic free-shipping discount's
  const autoShip = candidates
    .filter((c) => c.automatic && c.benefit.type === 'freeShipping' && c.scope.all)
    .map((c) => c.minSubtotal)
  const freeShippingFrom = Math.min(...[threshold || Infinity, ...autoShip.filter((x) => x > 0)])
  const codeApplied = !!codeId && result.applied.some((a) => a.id === codeId)
  return {
    lines,
    errors,
    result,
    code,
    used,
    uniqueCode: codeApplied ? uniqueCode : null,
    bundleTitle,
    claims,
    freeShippingFrom: Number.isFinite(freeShippingFrom) ? freeShippingFrom : 0,
    subscribed: Object.keys(subPercents),
  }
}
