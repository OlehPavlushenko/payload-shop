// The discounts engine (docs/DISCOUNTS.md §3): a pure function from a cart and the candidate discounts to the
// discounts that apply, spread over the cart's lines in kopecks. Same code for the cart preview (POST /next/cart/
// price), the checkout and the order (lib/checkout/placeOrder.server), so everyone sees the same numbers.
// - candidates: the active automatic discounts, the one entered code and the built-ins «Більше — вигідніше»
//   (volume), «Збери свій набір» (bundle) and «Підписка» (subscription) — all of them «Знижки» with a class (product / order / shipping);
// - the best set for the buyer: every combination where each pair allows the other's class (combinesWith),
//   evaluated in full, the one with the biggest benefit wins (≤ 12 candidates: all subsets; more: greedy);
// - product discounts go unit by unit: one product discount per unit; the biggest discount takes its units
//   first, the next ones are recounted on the units left (BXGY / «N-й товар»: the cheapest units are the
//   free ones — that's the sum — and the sum is spread over all the units of the set, so no line is 0 ₴);
// - order discounts on what is left after the product ones, shipping after both (the free-delivery threshold
//   counts after discounts); a gift goes in as its own line at 1 ₴ (cash registers don't take 0 ₴ lines);
// - every amount is spread over the lines by the largest remainder, so the lines always add up exactly.
// Also explains itself: why a code didn't apply (exact Ukrainian texts of §5.3), notes when a discount lost to a
// better one, and progress hints («2+1 на зубні пасти: додайте ще 1 товар з акції — і найдешевший безкоштовно»). Plain TypeScript, no I/O.

import { claimItems, lineFits, type BundleClaim } from '../bundles'

export type DClass = 'product' | 'order' | 'shipping'
export type Combines = { product: boolean; order: boolean; shipping: boolean }

export type Scope = {
  /** The whole cart (appliesTo «order» or «all products»). */
  all: boolean
  products: number[]
  /** Category ids (brands are categories too); a product in a sub-category counts (EngineLine.categories has its ancestors). */
  categories: number[]
  excludeProducts: number[]
  excludeCategories: number[]
  /** «Не застосовувати до товарів зі старою ціною». */
  skipSale: boolean
}

export type Tier = { quantity: number; percent: number }
export type BundleTier = { count: number; percent: number }

export type Benefit =
  | { type: 'percent'; percent: number }
  | { type: 'fixedPerItem'; amount: number }
  | { type: 'fixedPerOrder'; amount: number }
  | { type: 'fixedPrice'; price: number }
  | { type: 'bxgy'; buyQty: number; getQty: number; getPercent: number; maxUses: number }
  | { type: 'nthItem'; nth: number; percent: number }
  | {
      type: 'gift'
      product: number
      variant: number | null
      price: number
      title: string
      options: string
      available: boolean
    }
  | { type: 'freeShipping' }
  | { type: 'volume'; tiers: Record<number, Tier[]> }
  /** «Підписка» (lib/subscriptions): the subscribed lines' percent by `product:variant`. */
  | { type: 'subscription'; percents: Record<string, number> }
  | {
      type: 'bundle'
      defs: {
        slug: string
        title: string
        tiers: BundleTier[]
        productIds: number[]
        max: number
        repeat?: number
        /** A gift line (1 ₴) for each set that reaches the last tier; `available` = in stock. */
        gift?: { product: number; price: number; title: string; available: boolean; left?: number }
      }[]
      claims: BundleClaim[]
    }

export type EngineDiscount = {
  id: string
  code?: string | null
  title: string
  automatic: boolean
  /** order class when the scope is the whole order and the benefit is percent / a fixed sum for the order */
  appliesToOrder: boolean
  scope: Scope
  benefit: Benefit
  minSubtotal: number
  minQuantity: number
  combines: Combines
  priority: number
  builtin?: Builtin
  /** For messages: «категорії «Краса»», «бренду Biox». */
  scopeLabel?: string
}

export type EngineLine = {
  product: number
  variant: number | null
  price: number
  quantity: number
  /** The product's categories with all their ancestors. */
  categories: number[]
  onSale: boolean
}

export type LineDiscount = {
  id: string
  code?: string
  title: string
  class: DClass
  amount: number
}
export type ResultLine = {
  index: number
  product: number
  variant: number | null
  price: number
  quantity: number
  gift: boolean
  title?: string
  options?: string
  discounts: LineDiscount[]
  total: number
}
/** A «Збери свій набір» set as the engine counted it: which cart lines gave it a unit and what each unit got off
 * (the cart draws the set as a card from this, so it always matches the prices). */
export type BundleSet = {
  claim: number
  slug: string
  title: string
  percent: number
  lines: { index: number; amount: number }[]
}
export type Builtin = 'volume' | 'bundle' | 'subscription'
export type Applied = {
  id: string
  code?: string
  title: string
  class: DClass
  amount: number
  builtin?: Builtin
  freeShipping?: boolean
}

export type EngineInput = {
  lines: EngineLine[]
  candidates: EngineDiscount[]
  /** The id of the entered code's discount, if any (for its status message). */
  codeId?: string | null
  /** The shop's free-delivery threshold in kopecks (0 = none). */
  shippingThreshold: number
}

export type EngineResult = {
  lines: ResultLine[]
  applied: Applied[]
  subtotal: number
  productDiscount: number
  orderDiscount: number
  discountTotal: number
  /** The goods after all discounts (gift lines included at their 1 ₴). */
  goods: number
  freeShipping: boolean
  /** The entered code: applied, or why not (exact text for the buyer). `info` = not an error (lost to a better one). */
  code?: { ok: boolean; info?: boolean; message?: string }
  notes: string[]
  hints: string[]
  /** Whole-cart goals for the cart's progress bar (./goals): automatic gifts and order discounts from a sum. */
  goals: CartGoal[]
  /** «Збери свій набір» sets that got their discount. */
  sets: BundleSet[]
}

/** The class a discount belongs to. */
export function classOf(d: Pick<EngineDiscount, 'benefit' | 'appliesToOrder'>): DClass {
  if (d.benefit.type === 'freeShipping') return 'shipping'
  if ((d.benefit.type === 'percent' || d.benefit.type === 'fixedPerOrder') && d.appliesToOrder)
    return 'order'
  return 'product'
}

/** Two discounts may stand together only when each allows the other's class. */
export const combinable = (a: EngineDiscount, b: EngineDiscount) =>
  a.combines[classOf(b)] && b.combines[classOf(a)]

/** A gift line costs the buyer 1 ₴ (registers refuse 0 ₴ lines). */
export const GIFT_PRICE = 100
/** What free delivery is worth when comparing sets (the carrier's price isn't known before the order). */
export const SHIPPING_VALUE = 7000

// ── Money in messages: «1 000 ₴», «57,80 ₴» ──
const whole = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 })
const cents = new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const money = (kop: number) =>
  `${kop % 100 === 0 ? whole.format(kop / 100) : cents.format(kop / 100)} ₴`
const items = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'товар'
    : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)
      ? 'товари'
      : 'товарів'

/** Spread `total` over `weights` by the largest remainder: the parts are whole kopecks and add up to `total`. */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((s, w) => s + Math.max(0, w), 0)
  if (total <= 0 || sum <= 0) return weights.map(() => 0)
  const raw = weights.map((w) => (Math.max(0, w) * total) / sum)
  const parts = raw.map(Math.floor)
  let rest = total - parts.reduce((s, p) => s + p, 0)
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r), w: weights[i] }))
    .filter((x) => x.w > 0)
    .sort((a, b) => b.frac - a.frac || b.w - a.w || a.i - b.i)
  for (let k = 0; rest > 0 && order.length; k = (k + 1) % order.length, rest--) parts[order[k].i]++
  return parts
}

/** Is the line in the discount's scope? */
export function inScope(s: Scope, l: EngineLine) {
  if (s.excludeProducts.includes(l.product)) return false
  if (s.excludeCategories.some((c) => l.categories.includes(c))) return false
  if (s.skipSale && l.onSale) return false
  if (s.all) return true
  return s.products.includes(l.product) || s.categories.some((c) => l.categories.includes(c))
}

type Proposal = { claims: number[]; amounts: number[]; total: number; sets?: BundleSet[] }

/** Units of the eligible lines left free, one entry per unit (line index, price), cheapest first. */
function unitsOf(lines: EngineLine[], free: number[], ok: (i: number) => boolean) {
  const out: { i: number; price: number }[] = []
  lines.forEach((l, i) => {
    if (!ok(i)) return
    for (let q = 0; q < free[i]; q++) out.push({ i, price: l.price })
  })
  return out.sort((a, b) => a.price - b.price || a.i - b.i)
}

/** A «2+1» / «N-й товар» sum spread over all the units of its sets by price (largest remainder), not put on the
 * free unit alone: a free unit on a line of its own would be a 0 ₴ line, which fiscal registers refuse, and a
 * refund of one unit returns its fair share. The buyer pays the same; each line shows its part. */
function spreadOver(
  units: { i: number; price: number }[],
  off: number,
  claims: number[],
  amounts: number[],
) {
  const parts = allocate(
    off,
    units.map((u) => u.price),
  )
  units.forEach((u, k) => {
    claims[u.i]++
    amounts[u.i] += parts[k]
  })
}

/** A percent of a sum in kopecks, rounded to whole hryvnias (buyers see «−22 ₴», not «−21,95 ₴»), never above the sum. */
export function wholePercent(sum: number, percent: number): number {
  if (percent >= 100) return Math.max(0, sum)
  return Math.min(sum, Math.round((sum * Math.max(0, percent)) / 10000) * 100)
}

/** What a product discount gives on the units still free (before it is accepted). */
function propose(d: EngineDiscount, lines: EngineLine[], free: number[]): Proposal {
  const n = lines.length
  const claims = new Array(n).fill(0)
  const amounts = new Array(n).fill(0)
  const eligible = (i: number) => free[i] > 0 && inScope(d.scope, lines[i])
  const b = d.benefit
  switch (b.type) {
    case 'percent':
      lines.forEach((l, i) => {
        if (!eligible(i)) return
        claims[i] = free[i]
        amounts[i] = wholePercent(l.price * free[i], b.percent)
      })
      break
    case 'fixedPerItem':
      lines.forEach((l, i) => {
        if (!eligible(i)) return
        claims[i] = free[i]
        amounts[i] = Math.min(b.amount, l.price) * free[i]
      })
      break
    case 'fixedPrice':
      lines.forEach((l, i) => {
        if (!eligible(i) || l.price <= b.price) return
        claims[i] = free[i]
        amounts[i] = (l.price - b.price) * free[i]
      })
      break
    case 'fixedPerOrder': {
      const weights = lines.map((l, i) => (eligible(i) ? l.price * free[i] : 0))
      const base = weights.reduce((s, w) => s + w, 0)
      allocate(Math.min(b.amount, base), weights).forEach((a, i) => (amounts[i] = a))
      lines.forEach((_, i) => eligible(i) && (claims[i] = free[i]))
      break
    }
    case 'bxgy': {
      const set = b.buyQty + b.getQty
      const units = unitsOf(lines, free, (i) => inScope(d.scope, lines[i]))
      const uses = Math.min(b.maxUses > 0 ? b.maxUses : Infinity, Math.floor(units.length / set))
      if (!uses) break
      // The cheapest units are the ones given away (that's the sum); the next ones are the «bought» ones
      const given = units.slice(0, uses * b.getQty)
      const bought = units.slice(uses * b.getQty, uses * set)
      const off = wholePercent(
        given.reduce((s, u) => s + u.price, 0),
        b.getPercent,
      )
      spreadOver([...given, ...bought], off, claims, amounts)
      break
    }
    case 'nthItem': {
      const units = unitsOf(lines, free, (i) => inScope(d.scope, lines[i]))
      const k = Math.floor(units.length / Math.max(2, b.nth))
      if (!k) break
      const cheap = units.slice(0, k)
      const rest = units.slice(k, k * Math.max(2, b.nth))
      const off = wholePercent(
        cheap.reduce((s, u) => s + u.price, 0),
        b.percent,
      )
      spreadOver([...cheap, ...rest], off, claims, amounts)
      break
    }
    case 'volume': {
      // Per product, its tier by the product's free units (variants together)
      const byProduct = new Map<number, number[]>()
      lines.forEach(
        (l, i) => eligible(i) && byProduct.set(l.product, [...(byProduct.get(l.product) ?? []), i]),
      )
      for (const [product, idx] of byProduct) {
        const tiers = b.tiers[product] ?? []
        const qty = idx.reduce((s, i) => s + free[i], 0)
        const pct = tiers.reduce((p, t) => (qty >= t.quantity ? t.percent : p), 0)
        if (!pct) continue
        const sum = idx.reduce((s, i) => s + lines[i].price * free[i], 0)
        // Whole hryvnias, like the sets (no «−18,90 ₴» next to whole prices)
        const part = allocate(
          Math.round((sum * pct) / 10000) * 100,
          idx.map((i) => lines[i].price * free[i]),
        )
        idx.forEach((i, k) => {
          claims[i] = free[i]
          amounts[i] = part[k]
        })
      }
      break
    }
    case 'subscription': {
      // Every free unit of a subscribed line, whole hryvnias per line (like «Більше — вигідніше»)
      lines.forEach((l, i) => {
        const pct = b.percents[`${l.product}:${l.variant ?? ''}`] ?? 0
        if (!eligible(i) || pct <= 0) return
        claims[i] = free[i]
        amounts[i] = Math.round((l.price * free[i] * Math.min(50, pct)) / 10000) * 100
      })
      break
    }
    case 'bundle': {
      // Each unit of a claimed set (lib/bundles claimItems: product + variant, repeats as the builder allows) takes one
      // free unit of a fitting line (the cheapest); below the first tier, nothing
      const left = free.slice()
      const sets: BundleSet[] = []
      for (const [k, c] of b.claims.slice(0, 10).entries()) {
        const def = b.defs.find((x) => x.slug === c.slug)
        if (!def) continue
        const picked: number[] = []
        const take = left.slice()
        for (const item of claimItems(c, def)) {
          const cands = lines
            .map((l, i) => i)
            .filter((i) => lineFits(lines[i], item) && take[i] > 0 && inScope(d.scope, lines[i]))
          if (!cands.length) continue
          const i = cands.sort((x, y) => lines[x].price - lines[y].price)[0]
          take[i]--
          picked.push(i)
        }
        const pct = def.tiers.reduce((p, t) => (picked.length >= t.count ? t.percent : p), 0)
        if (!pct) continue
        const sum = picked.reduce((s, i) => s + lines[i].price, 0)
        // Whole hryvnias, as the builder shows it (lib/bundles bundleDiscount)
        const part = allocate(
          Math.round((sum * pct) / 10000) * 100,
          picked.map((i) => lines[i].price),
        )
        picked.forEach((i, n) => {
          left[i]--
          claims[i]++
          amounts[i] += part[n]
        })
        sets.push({
          claim: k,
          slug: def.slug,
          title: def.title,
          percent: pct,
          lines: picked.map((index, n) => ({ index, amount: part[n] })),
        })
      }
      return { claims, amounts, total: amounts.reduce((s, a) => s + a, 0), sets }
    }
    default:
      break
  }
  return { claims, amounts, total: amounts.reduce((s, a) => s + a, 0) }
}

/** The eligible lines' subtotal and quantity before any discount (product-class conditions). */
function eligibleTotals(d: EngineDiscount, lines: EngineLine[]) {
  let sum = 0
  let qty = 0
  for (const l of lines)
    if (inScope(d.scope, l)) {
      sum += l.price * l.quantity
      qty += l.quantity
    }
  return { sum, qty }
}

type Evaluation = {
  perLine: LineDiscount[][]
  gifts: ResultLine[]
  applied: Applied[]
  freeShipping: boolean
  benefit: number
  goods: number
  productDiscount: number
  orderDiscount: number
  sets: BundleSet[]
}

const entry = (d: EngineDiscount, cls: DClass, amount: number): LineDiscount => ({
  id: d.id,
  ...(d.code && !d.automatic ? { code: d.code } : {}),
  title: d.title,
  class: cls,
  amount,
})

/** One set of discounts in full: product (unit by unit) → gifts → order → shipping. */
function evaluate(set: EngineDiscount[], lines: EngineLine[], threshold: number): Evaluation {
  const perLine: LineDiscount[][] = lines.map(() => [])
  const free = lines.map((l) => l.quantity)
  const totals = new Map<string, number>()
  let sets: BundleSet[] = []
  const add = (d: EngineDiscount, cls: DClass, amounts: number[]) =>
    amounts.forEach((a, i) => {
      if (a <= 0) return
      perLine[i].push(entry(d, cls, a))
      totals.set(d.id, (totals.get(d.id) ?? 0) + a)
    })

  // Product discounts: the biggest on all the units goes first, the others are recounted on what is left
  const products = set.filter((d) => classOf(d) === 'product' && d.benefit.type !== 'gift')
  const met = (d: EngineDiscount) => {
    const t = eligibleTotals(d, lines)
    return t.qty > 0 && t.sum >= d.minSubtotal && t.qty >= d.minQuantity
  }
  const ranked = products
    .filter(met)
    .map((d) => ({ d, first: propose(d, lines, free).total }))
    .sort(
      (a, b) => b.first - a.first || b.d.priority - a.d.priority || a.d.id.localeCompare(b.d.id),
    )
  for (const { d } of ranked) {
    const p = propose(d, lines, free)
    if (p.total <= 0) continue
    p.claims.forEach((c, i) => (free[i] -= c))
    add(d, 'product', p.amounts)
    if (p.sets) sets = p.sets
  }

  // Gifts: a line of its own at 1 ₴ when the condition holds and the gift is in stock
  const gifts: ResultLine[] = []
  for (const d of set) {
    const b = d.benefit
    if (b.type !== 'gift' || !b.available || !met(d)) continue
    const amount = Math.max(0, b.price - GIFT_PRICE)
    const disc = entry(d, 'product', amount)
    gifts.push({
      index: lines.length + gifts.length,
      product: b.product,
      variant: b.variant,
      price: b.price,
      quantity: 1,
      gift: true,
      title: b.title,
      options: b.options,
      discounts: amount ? [disc] : [],
      total: b.price - amount,
    })
    totals.set(d.id, (totals.get(d.id) ?? 0) + amount)
  }
  // «Збери свій набір»: a set at its builder's last tier brings the builder's gift (one per such set)
  const bundle = set.find((d) => d.benefit.type === 'bundle' && totals.has(d.id))
  // One gift per such set while the stock lasts (units of the same product bought in the cart count against it)
  const givenTop = new Map<number, number>()
  if (bundle && bundle.benefit.type === 'bundle')
    for (const s of sets) {
      const def = bundle.benefit.defs.find((x) => x.slug === s.slug)
      const top = def?.tiers[def.tiers.length - 1]
      if (!def?.gift?.available || !top || s.percent < top.percent) continue
      const given = givenTop.get(def.gift.product) ?? 0
      const bought = lines
        .filter((l) => l.product === def.gift!.product)
        .reduce((n, l) => n + l.quantity, 0)
      if (def.gift.left !== undefined && given + bought >= def.gift.left) continue
      givenTop.set(def.gift.product, given + 1)
      const amount = Math.max(0, def.gift.price - GIFT_PRICE)
      gifts.push({
        index: lines.length + gifts.length,
        product: def.gift.product,
        variant: null,
        price: def.gift.price,
        quantity: 1,
        gift: true,
        title: def.gift.title,
        options: '',
        discounts: amount ? [entry(bundle, 'product', amount)] : [],
        total: def.gift.price - amount,
      })
      totals.set(bundle.id, (totals.get(bundle.id) ?? 0) + amount)
    }

  // Order discounts on what is left of the lines (gift lines aside)
  const left = () =>
    lines.map((l, i) => l.price * l.quantity - perLine[i].reduce((s, x) => s + x.amount, 0))
  for (const d of set
    .filter((x) => classOf(x) === 'order')
    .sort((a, b) => b.priority - a.priority)) {
    const weights = left().map((w, i) => (inScope(d.scope, lines[i]) ? w : 0))
    const base = weights.reduce((s, w) => s + w, 0)
    if (base <= 0 || base < d.minSubtotal) continue
    const b = d.benefit
    const amount =
      b.type === 'percent'
        ? wholePercent(base, b.percent)
        : b.type === 'fixedPerOrder'
          ? Math.min(b.amount, base)
          : 0
    if (amount <= 0) continue
    add(d, 'order', allocate(amount, weights))
  }

  const goodsLeft = left().reduce((s, x) => s + x, 0)
  // Shipping: the shop's threshold or a free-shipping discount, counted after the discounts
  let freeShipping = threshold > 0 && goodsLeft >= threshold
  const shipping = set.filter(
    (d) => classOf(d) === 'shipping' && goodsLeft >= d.minSubtotal && goodsLeft > 0,
  )
  if (shipping.length) freeShipping = true

  const applied: Applied[] = []
  for (const d of set) {
    const amount = totals.get(d.id) ?? 0
    const ship = classOf(d) === 'shipping' && shipping.includes(d)
    if (!amount && !ship) continue
    applied.push({
      id: d.id,
      ...(d.code && !d.automatic ? { code: d.code } : {}),
      title: d.title,
      class: classOf(d),
      amount,
      ...(d.builtin ? { builtin: d.builtin } : {}),
      ...(ship ? { freeShipping: true } : {}),
    })
  }
  const productDiscount = applied
    .filter((a) => a.class === 'product')
    .reduce((s, a) => s + a.amount, 0)
  const orderDiscount = applied.filter((a) => a.class === 'order').reduce((s, a) => s + a.amount, 0)
  const giftGoods = gifts.reduce((s, g) => s + g.total, 0)
  // A set with a discount that gives nothing isn't better than the same set without it
  const benefit =
    productDiscount +
    orderDiscount +
    (shipping.length && !(threshold > 0 && goodsLeft >= threshold) ? SHIPPING_VALUE : 0)
  return {
    perLine,
    gifts,
    applied,
    freeShipping,
    benefit,
    goods: goodsLeft + giftGoods,
    productDiscount,
    orderDiscount,
    sets,
  }
}

/** The discounts for a cart. */
export function priceCart(input: EngineInput): EngineResult {
  const { lines, shippingThreshold } = input
  const all = input.candidates.slice(0, 40)
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const code = all.find((d) => d.id === input.codeId) ?? null

  // Alone, what each candidate gives; those giving nothing stay out of the search
  const single = new Map(all.map((d) => [d.id, evaluate([d], lines, shippingThreshold)]))
  const useful = all.filter(
    (d) => (single.get(d.id)?.benefit ?? 0) > 0 || single.get(d.id)?.applied.length,
  )

  let best: { set: EngineDiscount[]; ev: Evaluation } = {
    set: [],
    ev: evaluate([], lines, shippingThreshold),
  }
  const better = (set: EngineDiscount[], ev: Evaluation) => {
    if (ev.benefit !== best.ev.benefit) return ev.benefit > best.ev.benefit
    const pa = set.reduce((s, d) => s + d.priority, 0)
    const pb = best.set.reduce((s, d) => s + d.priority, 0)
    if (pa !== pb) return pa > pb
    return set.length < best.set.length
  }
  if (useful.length <= 12) {
    for (let mask = 1; mask < 1 << useful.length; mask++) {
      const set = useful.filter((_, i) => mask & (1 << i))
      let ok = true
      for (let a = 0; ok && a < set.length; a++)
        for (let b = a + 1; ok && b < set.length; b++) ok = combinable(set[a], set[b])
      if (!ok) continue
      const ev = evaluate(set, lines, shippingThreshold)
      if (better(set, ev)) best = { set, ev }
    }
  } else {
    const order = [...useful].sort(
      (a, b) => single.get(b.id)!.benefit - single.get(a.id)!.benefit || b.priority - a.priority,
    )
    const set: EngineDiscount[] = []
    for (const d of order) if (set.every((x) => combinable(x, d))) set.push(d)
    best = { set, ev: evaluate(set, lines, shippingThreshold) }
  }

  const ev = best.ev
  const out: ResultLine[] = lines.map((l, i) => {
    const disc = ev.perLine[i]
    const sum = l.price * l.quantity
    return {
      index: i,
      product: l.product,
      variant: l.variant,
      price: l.price,
      quantity: l.quantity,
      gift: false,
      discounts: disc,
      total: Math.max(0, sum - disc.reduce((s, x) => s + x.amount, 0)),
    }
  })
  out.push(...ev.gifts)

  // The entered code: applied, or why not
  const notes: string[] = []
  let codeStatus: EngineResult['code']
  if (code) {
    const label = code.code ?? ''
    const used = ev.applied.find((a) => a.id === code.id)
    if (used) {
      codeStatus = { ok: true }
      // Automatic discounts that gave way to the code
      for (const d of all)
        if (d.automatic && !combinable(d, code) && (single.get(d.id)?.benefit ?? 0) > 0)
          notes.push(`«${d.title}» не діє разом із кодом ${label}.`)
    } else if ((single.get(code.id)?.benefit ?? 0) <= 0) {
      codeStatus = { ok: false, message: whyNot(code, lines) }
    } else {
      const winner =
        best.set.find((d) => !combinable(d, code)) ??
        best.set.find((d) => classOf(d) === classOf(code)) ??
        best.set[0]
      codeStatus = {
        ok: false,
        info: true,
        message: winner
          ? `Застосовано вигіднішу знижку: «${winner.title}».`
          : `Код ${label} не дає знижки на цей кошик.`,
      }
    }
  }

  return {
    lines: out,
    applied: ev.applied,
    subtotal,
    productDiscount: ev.productDiscount,
    orderDiscount: ev.orderDiscount,
    discountTotal: ev.productDiscount + ev.orderDiscount,
    goods: ev.goods,
    freeShipping: ev.freeShipping,
    ...(codeStatus ? { code: codeStatus } : {}),
    notes,
    hints: hintsFor(
      all.filter((d) => d.automatic && !best.set.some((x) => x.id === d.id)),
      lines,
    ),
    goals: goalsFor(all, best.set),
    sets: ev.sets,
  }
}

/** Why a code gives nothing on this cart (§5.3). */
function whyNot(d: EngineDiscount, lines: EngineLine[]) {
  const code = d.code ?? ''
  const t = eligibleTotals(d, lines)
  if (!t.qty)
    return `Код ${code} не діє на товари в кошику.${d.scopeLabel ? ` Діє на: ${d.scopeLabel}.` : ''}`
  const on = d.scope.all ? '' : d.scopeLabel ? ` на товари ${d.scopeLabel}` : ''
  if (t.sum < d.minSubtotal)
    return `Код ${code} діє від ${money(d.minSubtotal)}${on} — додайте ще ${money(d.minSubtotal - t.sum)}.`
  if (t.qty < d.minQuantity)
    return `Код ${code} діє від ${d.minQuantity} шт. — додайте ще ${d.minQuantity - t.qty}.`
  if (d.benefit.type === 'bxgy')
    return `Код ${code} діє, коли в кошику ${d.benefit.buyQty + d.benefit.getQty} ${items(d.benefit.buyQty + d.benefit.getQty)} з акції.`
  return `Код ${code} не дає знижки на цей кошик.`
}

/** A whole-cart goal: «from 2 000 ₴ — a shaker as a gift» / «from 3 000 ₴ — −10%». `at` in kopecks. */
export type CartGoal = { at: number; kind: 'gift' | 'discount'; title: string; reached: boolean }

/** Automatic discounts on the whole cart from a sum (a gift, a percent or a sum off the order), lowest first, at most
 * two: the milestones of the cart's progress bar beside free delivery. Reached = applied to this cart. */
function goalsFor(all: EngineDiscount[], applied: EngineDiscount[]): CartGoal[] {
  const out: CartGoal[] = []
  for (const d of all) {
    if (!d.automatic || !d.scope.all || d.minSubtotal <= 0) continue
    const b = d.benefit
    const reached = applied.some((x) => x.id === d.id)
    if (b.type === 'gift' && (b.available || reached))
      out.push({ at: d.minSubtotal, kind: 'gift', title: b.title, reached })
    else if (b.type === 'percent' || b.type === 'fixedPerOrder')
      out.push({ at: d.minSubtotal, kind: 'discount', title: d.title, reached })
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 2)
}

/** Progress hints of automatic discounts not reached yet, nearest first. */
function hintsFor(waiting: EngineDiscount[], lines: EngineLine[]) {
  const out: { text: string; gap: number }[] = []
  for (const d of waiting) {
    const t = eligibleTotals(d, lines)
    const b = d.benefit
    if (b.type === 'gift' && b.available && t.qty > 0 && t.sum < d.minSubtotal) {
      out.push({
        text: `Ще ${money(d.minSubtotal - t.sum)} — і ${b.title} у подарунок`,
        gap: (d.minSubtotal - t.sum) / Math.max(1, d.minSubtotal),
      })
    } else if (b.type === 'gift' && b.available && !t.qty && d.scope.all && d.minSubtotal > 0) {
      out.push({ text: `Ще ${money(d.minSubtotal)} — і ${b.title} у подарунок`, gap: 1 })
    } else if (b.type === 'bxgy' && t.qty > 0) {
      const set = b.buyQty + b.getQty
      const need = set - (t.qty % set)
      if (t.qty < set || need < set)
        out.push({
          text: `${d.title}: додайте ще ${need} ${items(need)} з акції — і ${b.getPercent >= 100 ? 'найдешевший безкоштовно' : `найдешевший зі знижкою −${b.getPercent}%`}`,
          gap: need / set,
        })
    } else if (b.type === 'nthItem' && t.qty > 0 && t.qty % b.nth !== 0) {
      const need = b.nth - (t.qty % b.nth)
      out.push({
        text: `${d.title}: додайте ще ${need} ${items(need)} з акції — і найдешевший зі знижкою −${b.percent}%`,
        gap: need / b.nth,
      })
    } else if (
      (b.type === 'percent' || b.type === 'fixedPerOrder') &&
      t.qty > 0 &&
      t.sum < d.minSubtotal
    ) {
      out.push({
        text: `Ще ${money(d.minSubtotal - t.sum)} — і «${d.title}»`,
        gap: (d.minSubtotal - t.sum) / Math.max(1, d.minSubtotal),
      })
    }
  }
  return out.sort((a, b) => a.gap - b.gap).map((h) => h.text)
}

/** A short badge for a product card or page: «−10%», «2+1», «2-й −50%», «Подарунок». */
export function badgeOf(d: Pick<EngineDiscount, 'benefit'>): string | null {
  const b = d.benefit
  switch (b.type) {
    case 'percent':
      return `−${b.percent}%`
    case 'fixedPerItem':
      return `−${money(b.amount)}`
    case 'bxgy':
      return b.getPercent >= 100
        ? `${b.buyQty}+${b.getQty}`
        : `${b.buyQty + b.getQty}-й −${b.getPercent}%`
    case 'nthItem':
      return `${b.nth}-й −${b.percent}%`
    case 'fixedPrice':
      return 'Спецціна'
    case 'gift':
      return 'Подарунок'
    default:
      return null
  }
}
