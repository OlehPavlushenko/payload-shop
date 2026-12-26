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
// Parts: ./engineTypes (types), ./engineMath (classes, allocate, whole percents), ./propose (one product discount),
// ./explain (code texts, goals, hints, badges); this file evaluates a set of discounts and picks the best one.

import { applyBundles } from '../bundles'

import type {
  Applied,
  BundleSet,
  DClass,
  EngineDiscount,
  EngineInput,
  EngineLine,
  EngineResult,
  LineDiscount,
  ResultLine,
} from './engineTypes'
import {
  combinable,
  classOf,
  GIFT_PRICE,
  SHIPPING_VALUE,
  allocate,
  inScope,
  eligibleTotals,
  wholePercent,
} from './engineMath'
import { propose } from './propose'
import { goalsFor, hintsFor, whyNot } from './explain'

export type * from './engineTypes'
export {
  allocate,
  classOf,
  combinable,
  GIFT_PRICE,
  SHIPPING_VALUE,
  wholePercent,
} from './engineMath'
export { badgeOf } from './explain'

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
function evaluate(
  set: EngineDiscount[],
  lines: EngineLine[],
  threshold: number,
  maxPercent = 0,
): Evaluation {
  const perLine: LineDiscount[][] = lines.map(() => [])
  const free = lines.map((l) => l.quantity)
  const totals = new Map<string, number>()
  let sets: BundleSet[] = []
  // The shop's ceiling: what each line may still lose (each discount takes from it in turn)
  const room = lines.map((l) =>
    l.locked ? 0 : maxPercent > 0 ? wholePercent(l.price * l.quantity, maxPercent) : Infinity,
  )
  const within = (amounts: number[]) =>
    amounts.map((a, i) => {
      const off = Math.min(a, room[i])
      room[i] -= off
      return off
    })
  const add = (
    d: EngineDiscount,
    cls: DClass,
    amounts: number[],
    titles?: (string | undefined)[],
  ) =>
    amounts.forEach((a, i) => {
      if (a <= 0) return
      perLine[i].push({ ...entry(d, cls, a), ...(titles?.[i] ? { title: titles[i] } : {}) })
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
    const amounts = within(p.amounts)
    add(d, 'product', amounts, p.titles)
    if (p.sets) {
      // A set's card shows what its units really got
      const left = amounts.slice()
      sets.push(
        ...p.sets.map((s) => ({
          ...s,
          lines: s.lines.map((x) => {
            const amount = Math.min(x.amount, left[x.index])
            left[x.index] -= amount
            return { ...x, amount }
          }),
        })),
      )
    }
  }

  // A counted set lists the units it had when it was put together: one that another set took is on that card only
  const units = lines.map((l) => l.quantity)
  const keep = (paid: boolean) => (s: BundleSet) =>
    s.lines.filter((x) => x.amount > 0 === paid).filter((x) => units[x.index]-- > 0)
  const kept = new Map(sets.map((s) => [s, keep(true)(s)]))
  for (const s of [...sets].sort((a, b) => Number(!!a.counted) - Number(!!b.counted)))
    kept.get(s)!.push(...keep(false)(s))
  sets = sets.map((s) => ({ ...s, lines: s.lines.filter((x) => kept.get(s)!.includes(x)) }))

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
    // Under the ceiling the sum stays in whole hryvnias too
    const parts = allocate(amount, weights).map((a, i) => Math.min(a, room[i]))
    const fits = parts.reduce((s, a) => s + a, 0)
    add(d, 'order', within(fits < amount ? allocate(Math.floor(fits / 100) * 100, parts) : parts))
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

/** Sets without a discount (a 0% tier) among the units no discounted set took: the cart and the order still show them
 * together. They change no sum and leave their units to every other discount. */
function plainSets(all: EngineDiscount[], lines: EngineLine[], paid: BundleSet[]): BundleSet[] {
  const b = all.find((d) => d.benefit.type === 'bundle')?.benefit
  if (b?.type !== 'bundle') return []
  const taken = (i: number) =>
    paid.reduce((n, s) => n + s.lines.filter((l) => l.index === i).length, 0)
  const free = lines.map((l, i) => ({ ...l, quantity: l.quantity - taken(i) }))
  // A claim keeps its place in the list: the cart edits and removes sets by it
  const open = b.claims.map((c, k) =>
    paid.some((s) => s.claim === k) ? { ...c, products: [], variants: undefined } : c,
  )
  const defs = b.defs.map((d) => ({ ...d, gift: undefined }))
  return applyBundles(defs, open, free)
    .groups.filter((g) => !g.percent)
    .map((g) => ({
      claim: g.claim,
      slug: g.slug,
      title: g.title,
      percent: 0,
      lines: g.products.map((p) => ({ index: p.line!, amount: 0 })),
    }))
}

/** The discounts for a cart. */
export function priceCart(input: EngineInput): EngineResult {
  const { lines, shippingThreshold, maxPercent } = input
  const all = input.candidates.slice(0, 40)
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const code = all.find((d) => d.id === input.codeId) ?? null

  // Alone, what each candidate gives; those giving nothing stay out of the search
  const single = new Map(
    all.map((d) => [d.id, evaluate([d], lines, shippingThreshold, maxPercent)]),
  )
  const useful = all.filter(
    (d) => (single.get(d.id)?.benefit ?? 0) > 0 || single.get(d.id)?.applied.length,
  )

  let best: { set: EngineDiscount[]; ev: Evaluation } = {
    set: [],
    ev: evaluate([], lines, shippingThreshold, maxPercent),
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
      const ev = evaluate(set, lines, shippingThreshold, maxPercent)
      if (better(set, ev)) best = { set, ev }
    }
  } else {
    const order = [...useful].sort(
      (a, b) => single.get(b.id)!.benefit - single.get(a.id)!.benefit || b.priority - a.priority,
    )
    const set: EngineDiscount[] = []
    for (const d of order) if (set.every((x) => combinable(x, d))) set.push(d)
    best = { set, ev: evaluate(set, lines, shippingThreshold, maxPercent) }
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
      ...(l.locked ? { locked: true } : {}),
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
      // The ceiling left the code only a part (without it other discounts take at most the ceiling off its base)
      const whole = single.get(code.id)?.benefit ?? 0
      const cut = !!maxPercent && used.amount > 0 && used.amount < (whole * (95 - maxPercent)) / 100
      codeStatus = cut
        ? {
            ok: true,
            info: true,
            message: `Код додав знижку до межі: разом не більше ${maxPercent}% на кожен товар.`,
          }
        : { ok: true }
      // Automatic discounts that gave way to the code
      for (const d of all)
        if (d.automatic && !combinable(d, code) && (single.get(d.id)?.benefit ?? 0) > 0)
          notes.push(`«${d.title}» не діє разом із кодом ${label}.`)
    } else if ((single.get(code.id)?.benefit ?? 0) <= 0) {
      codeStatus = { ok: false, message: whyNot(code, lines) }
    } else if (maxPercent && best.set.every((d) => combinable(d, code))) {
      codeStatus = {
        ok: false,
        info: true,
        message: `У кошику вже найбільша знижка −${maxPercent}% — код ${label} збережіть на наступну покупку.`,
      }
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
    sets: [...ev.sets, ...plainSets(all, lines, ev.sets)],
  }
}
