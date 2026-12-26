// The discounts for a cart on the server (docs/DISCOUNTS.md §3 step 1): prices the lines from the database, finds
// the candidates — the active automatic discounts, the entered code (checked: exists, active, dates, usage, the
// buyer's eligibility and limits, a personal e-mail — exact Ukrainian texts of §5.3) and the built-ins
// «Більше — вигідніше» (product tiers / the shop default), «Збери свій набір» (the buyer's set claims) and «Підписка»
// (the lines the buyer subscribes to, lib/subscriptions) — turns
// them into engine discounts and runs lib/discounts/engine. Used by the checkout (lib/checkout/placeOrder.server,
// strict: the buyer's phone and e-mail are known), the cart preview (POST /next/cart/price) and the admin's
// «Перевірити на кошику» (include: a discount as saved, whatever its dates). A typed code is a discount's own code or
// one of its generated one-off codes (collections/DiscountCodes; a discount with generated codes takes only those).
// Its parts: ./lines.server (the cart's lines from the database), ./codeCheck.server (is the code on, may this buyer
// use it), ./toEngine.server (a discount document as the engine reads it). Payload Local API.
import type { Payload } from 'payload'

import { bundleDefs, countingRules } from '@/lib/bundles.server'
import { togetherDefs } from '@/lib/together.server'
import { cleanClaims, givesDiscount, type BundleClaim } from '@/lib/bundles'
import { isPatternCode, normalizeCode } from '@/lib/discount'
import { tiersFor } from '@/lib/quantityBreaks'
import { freeShippingKop } from '@/lib/shipping'
import type { Discount } from '@/payload-types'

import { priceCart, type EngineDiscount, type EngineResult, type Tier } from './engine'
import { eligible, liveError, type Customer } from './codeCheck.server'
import { cartDefs, positionsDiscount } from './positions'
import { toEngine } from './toEngine.server'
import {
  idOf,
  priceLines,
  subscriptionPercents,
  type CartLineIn,
  type PricedLine,
} from './lines.server'

export { liveError, type Customer } from './codeCheck.server'
export {
  MAX_LINE_QTY,
  priceLines,
  subscriptionPercents,
  type CartLineIn,
  type PricedLine,
} from './lines.server'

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
  /** What bonuses may still take under the shop's ceiling (null: no ceiling). */
  bonusRoom: number | null
  /** The lines that are a subscription (`product:variant`, products that allow it), whichever discount won on them. */
  subscribed: string[]
  /** «Кухня: ще 2 товари — і знижка −11%», one per kind of goods (./positions). */
  setHints: string[]
}

/** Bonuses are a discount too: the ceiling's percent of the goods not lowered already, minus what the discounts took. */
function bonusRoom(r: EngineResult, percent: number) {
  const own = r.lines.filter((l) => !l.gift)
  const most = own.reduce((s, l) => s + (l.locked ? 0 : l.price * l.quantity), 0)
  const off = own.reduce((s, l) => s + l.discounts.reduce((n, d) => n + d.amount, 0), 0)
  return Math.max(0, Math.floor((most * percent) / 10000) * 100 - off)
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
  // The shop's ceiling for all discounts together; goods with an old price are lowered already
  const maxPercent = Math.max(0, Math.min(100, settings.maxDiscountPercent ?? 0))
  if (maxPercent) for (const l of lines) l.locked = l.onSale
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
    // «Курс закінчується» and «Подяка за фото» name a discount only as the pattern of each buyer's own code: its name
    // isn't a code, even before the first one-off code exists
    if (d) {
      const s = await payload.findGlobal({
        slug: 'checkout-settings',
        depth: 0,
        overrideAccess: true,
        select: { reorder: true, reviewAsk: true },
      })
      if (isPatternCode(typed, [s.reorder?.discountCode, s.reviewAsk?.photoDiscountCode]))
        d = undefined
    }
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
  // «Рахувати весь кошик»: each set and ready set by itself, loose goods fill one of them (./positions)
  const rules = await countingRules(payload)
  const builders = claims.length ? await bundleDefs(payload) : []
  const positions = positionsDiscount(rules, lines, builders, claims)
  if (positions.discount) candidates.push(positions.discount)
  let bundleTitle = ''
  if (claims.length) {
    // «Збери набір» builders and «Купують разом» sets from product pages (lib/together.server)
    const defs = [...cartDefs(builders), ...(await togetherDefs(payload, claims))]
    const used = defs.filter((d) => claims.some((c) => c.slug === d.slug))
    // Named after the builders that give a discount (a 0% set takes nothing off)
    const paying = used.filter((d) => givesDiscount(d.tiers))
    bundleTitle = [...new Set(paying.map((d) => d.title))].join(', ') || 'Збери свій набір'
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
  const result = priceCart({ lines, candidates, codeId, shippingThreshold: threshold, maxPercent })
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
  // The order's note names only the sets that got a discount
  const paidSets = result.sets.filter((s) => s.percent > 0 && !s.counted).map((s) => s.title)
  if (paidSets.length) bundleTitle = [...new Set(paidSets)].join(', ')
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
    bonusRoom: maxPercent ? bonusRoom(result, maxPercent) : null,
    subscribed: Object.keys(subPercents),
    setHints: positions.hints,
  }
}
