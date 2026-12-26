// «Рахувати весь кошик» (globals/Bundles countCart): set builders (kitchen toys, sorters) whose tiers also count goods
// the buyer didn't pick in a builder. Each such builder counts its own goods apart and has its own hint.
// - Every set counts by itself: one put together in a builder, a ready set (products.setPieces things inside).
// - Goods put in the cart one by one fill the sets so that the buyer pays least: with two sets of 5 (−7% each) two
//   burgers make ONE of them 7 → −11%, the other stays −7% (the user, 2026-12-26). Without any set they count together.
// - Goods with an old price count but get nothing more; goods under the shop's «Не рахувати товари, дешевші за» don't
//   count at all.
// For the engine it is one automatic product discount (benefit «groups»), each group with its own percent; a builder
// whose goods the rule covers gives none of its own (cartDefs). Used by lib/discounts/server (cart, checkout, order),
// promoBadges.server (a ready set's own price), GET /next/bundles. Pure.
import { pluralUk } from '@/lib/plural'

import {
  bundlePercent,
  claimItems,
  lineFits,
  nextTier,
  type BundleClaim,
  type BundleDef,
  type BundleTier,
} from '../bundles'

import type { EngineDiscount, UnitGroup } from './engineTypes'

export type CountingRule = {
  slug: string
  /** The builder's short name («Кухня»). */
  name: string
  tiers: BundleTier[]
  category: number | null
  products: number[]
  /** Cheaper goods (kopecks) neither count nor get the discount: a few trifles would lift it on dear goods. */
  minPrice?: number
}
type Counted = {
  product: number
  variant?: number | null
  title?: string
  price: number
  quantity: number
  categories: number[]
  pieces: number
  onSale?: boolean
}
/** A set in the cart (or the loose goods when there is none) while it is being filled. */
type Pool = {
  /** For the hint: «набір «Своє кафе»», «готовий набір» or the rule's name; `title` = the set's own. */
  name: string
  title?: string
  /** Things in it, and what its own goods cost (the percent works on it). */
  n: number
  worth: number
  own: { index: number; quantity: number }[]
  extra: number[]
  kind: 'claim' | 'ready' | 'loose'
  claim?: UnitGroup['set']
  /** Copies past MAX_READY: they keep their own tier, nothing is added to them. */
  closed?: boolean
}

/** Copies of one ready set filled each by itself; more than that is a wholesale cart. */
const MAX_READY = 10
/** Sets the loose goods may fill (the dearest ones): every choice of tiers is weighed. */
const MAX_FILLED = 5
const word = (n: number) => pluralUk(n, ['товар', 'товари', 'товарів'])
const said = (n: number, percent: number) => `${n} ${word(n)}, −${percent}%`

/** How many things one unit of a product is: a ready set as its contents, anything else 1. */
export const piecesOf = (p: { setPieces?: number | null }) =>
  Math.max(1, Math.min(50, Math.floor(p.setPieces ?? 1)))

/** The counting builder that covers all goods of this one (itself for a counting one): its sets count there. */
const coverOf = (defs: BundleDef[], d: BundleDef) =>
  d.countCart
    ? d
    : defs.find((m) => m.countCart && d.productIds.every((p) => m.productIds.includes(p)))

/** A product counts under one rule: the first with it among its goods; a ready set of nobody's goods, the first one. */
const ruleOf = (rules: CountingRule[], l: Counted) => {
  const rule =
    rules.find(
      (r) =>
        r.products.includes(l.product) ||
        (r.category !== null && l.categories.includes(r.category)),
    ) ?? (l.pieces > 1 ? rules[0] : undefined)
  return rule && l.price >= (rule.minPrice ?? 0) ? rule : undefined
}

/** The sets in the cart and the units left loose (a line index per unit). */
function poolsOf(
  r: CountingRule,
  rules: CountingRule[],
  lines: Counted[],
  defs: BundleDef[],
  claims: BundleClaim[],
) {
  const left = lines.map((l) => (ruleOf(rules, l) === r ? l.quantity : 0))
  const pools: Pool[] = []
  const worthOf = (i: number) => (lines[i].onSale ? 0 : lines[i].price)
  claims.slice(0, 10).forEach((c, claim) => {
    const def = defs.find((d) => d.slug === c.slug)
    if (!def || coverOf(defs, def)?.slug !== r.slug) return
    // The cheapest fitting line gives the unit, as everywhere for sets (lib/bundles applyBundles)
    const take = left.slice()
    const picked: number[] = []
    for (const item of claimItems(c, def)) {
      const i = lines
        .map((_, k) => k)
        .filter((k) => take[k] > 0 && lines[k].pieces === 1 && lineFits(lines[k], item))
        .sort((a, b) => lines[a].price - lines[b].price)[0]
      if (i === undefined) continue
      take[i]--
      picked.push(i)
    }
    // Below its first tier it is no set (the cart says «ще N»): its goods are loose
    if (picked.length < (def.tiers[0]?.count ?? Infinity)) return
    picked.forEach((i) => left[i]--)
    pools.push({
      name: `набір «${def.title}»`,
      title: def.title,
      n: picked.length,
      worth: picked.reduce((s, i) => s + worthOf(i), 0),
      own: picked.map((index) => ({ index, quantity: 1 })),
      extra: [],
      kind: 'claim',
      claim: { claim, slug: def.slug, title: def.title },
    })
  })
  const loose: number[] = []
  lines.forEach((l, index) => {
    if (l.pieces === 1) return void loose.push(...new Array<number>(left[index]).fill(index))
    const ready = (quantity: number, closed = false) =>
      pools.push({
        name: 'готовий набір',
        title: l.title ?? r.name,
        n: l.pieces,
        worth: worthOf(index) * quantity,
        own: [{ index, quantity }],
        extra: [],
        kind: 'ready',
        closed,
      })
    for (let k = 0; k < Math.min(left[index], MAX_READY); k++) ready(1)
    if (left[index] > MAX_READY) ready(left[index] - MAX_READY, true)
  })
  return { pools, loose }
}

/** A filled set for the engine, with what its lines say in the cart. */
function groupOf(p: Pool, r: CountingRule, percent: number): UnitGroup {
  const what = said(p.n, percent)
  return {
    percent,
    count: p.n,
    own: p.own,
    extra: [...new Set(p.extra)].map((index) => ({
      index,
      quantity: p.extra.filter((i) => i === index).length,
    })),
    ownTitle:
      p.kind !== 'ready'
        ? `${p.name}: ${what}`
        : p.extra.length
          ? `Набір і товари поруч: ${what}`
          : `У наборі ${what}`,
    extraTitle: p.kind === 'loose' ? `${r.name}: ${what}` : `Разом із «${p.title}»: ${what}`,
    ...(p.claim ? { set: p.claim } : {}),
  }
}

/** How the loose units are shared out: a unit's place in `units` (dearest first) → the sets' extra units. Every choice
 * of tiers to reach is tried for the dearest sets (at most 4^MAX_FILLED), the one with the biggest discount wins, so one more
 * toy never makes the discount smaller. */
function share(r: CountingRule, pools: Pool[], units: { index: number; worth: number }[]) {
  const open = pools
    .filter((p) => !p.closed)
    .sort((a, b) => b.worth - a.worth)
    .slice(0, MAX_FILLED)
  const extra = new Map<Pool, number[]>(open.map((p) => [p, []]))
  if (!open.length || !units.length) return extra
  const pct = (n: number) => bundlePercent(r.tiers, n)
  let best: { off: number; moved: number; given: number[] } | null = null
  const given = open.map(() => 0)
  const weigh = (moved: number) => {
    // The rest joins the highest percent (among equals: the set nearest to its next tier)
    const own = open.map((p, k) => p.n + given[k])
    const missing = (n: number) => (nextTier(r.tiers, n)?.count ?? n + 99) - n
    const byPercent = open
      .map((_, k) => k)
      .sort((a, b) => pct(own[b]) - pct(own[a]) || missing(own[a]) - missing(own[b]) || a - b)
    const all = given.slice()
    all[byPercent[0]] += units.length - moved
    // Dear units go to the higher percent
    let at = 0
    let off = 0
    for (const k of [...byPercent].sort(
      (a, b) => pct(open[b].n + all[b]) - pct(open[a].n + all[a]),
    )) {
      const percent = pct(open[k].n + all[k])
      const taken = units.slice(at, at + all[k])
      at += all[k]
      off += percent * (open[k].worth + taken.reduce((x, u) => x + u.worth, 0))
    }
    if (!best || off > best.off || (off === best.off && moved < best.moved))
      best = { off, moved, given: all }
  }
  const tryFrom = (k: number, moved: number) => {
    if (k === open.length) return weigh(moved)
    tryFrom(k + 1, moved)
    for (const t of r.tiers) {
      const need = t.count - open[k].n
      if (need <= 0 || moved + need > units.length) continue
      given[k] = need
      tryFrom(k + 1, moved + need)
      given[k] = 0
    }
  }
  tryFrom(0, 0)
  const won = (best as { given: number[] } | null)?.given ?? given
  let at = 0
  for (const k of open
    .map((_, i) => i)
    .sort((a, b) => pct(open[b].n + won[b]) - pct(open[a].n + won[a]))) {
    extra.set(
      open[k],
      units.slice(at, at + won[k]).map((u) => u.index),
    )
    at += won[k]
  }
  return extra
}

/** «Кухня: ще 2 товари — і знижка −11% на набір «Кафе»»: tried out with one and two more goods of a usual price, so it
 * names the set that will really grow. Further away it would be noise. */
function hintFor(
  r: CountingRule,
  pools: Pool[],
  units: { index: number; worth: number }[],
  usual: number,
) {
  const count = (more: number) => {
    const extra = share(r, pools, [...units, ...new Array(more).fill({ index: -1, worth: usual })])
    return pools.map((p) => p.n + (extra.get(p)?.length ?? 0))
  }
  const now = count(0)
  for (const more of [1, 2]) {
    const then = count(more)
    const grown = pools
      .map((p, k) => ({
        p,
        percent: bundlePercent(r.tiers, then[k]),
        was: bundlePercent(r.tiers, now[k]),
      }))
      .filter((x) => x.percent > x.was)
      .sort((a, b) => b.percent - a.percent)[0]
    if (!grown) continue
    const which = pools.length > 1 ? ` на ${grown.p.name}` : ''
    return `${r.name}: ще ${more} ${word(more)} — і знижка −${grown.percent}%${which}`
  }
  return null
}

/** The rules' discount for this cart (null below the first tier) and, for each rule, what is missing to its next tier:
 * «Кухня: ще 2 товари — і знижка −11%» (named after the set they would fill when there is a choice). */
export function positionsDiscount(
  rules: CountingRule[],
  lines: Counted[],
  defs: BundleDef[] = [],
  claims: BundleClaim[] = [],
): { discount: EngineDiscount | null; hints: string[] } {
  const groups: UnitGroup[] = []
  const hints: string[] = []
  let single = ''
  for (const r of rules) {
    const { pools, loose } = poolsOf(r, rules, lines, defs, claims)
    if (!pools.length && loose.length)
      pools.push({ name: r.name, n: 0, worth: 0, own: [], extra: [], kind: 'loose' })
    if (!pools.length) continue
    // Dearest first; lowered goods last: they count but get nothing
    const units = loose
      .map((index) => ({ index, worth: lines[index].onSale ? 0 : lines[index].price }))
      .sort((a, b) => b.worth - a.worth)
    const priced = lines.filter((l) => l.pieces === 1 && ruleOf(rules, l) === r)
    const usual = priced.reduce((x, l) => x + l.price, 0) / (priced.length || 1)
    const hint = hintFor(r, pools, units, usual)
    if (hint) hints.push(hint)
    for (const [p, extra] of share(r, pools, units)) {
      p.extra = extra
      p.n += extra.length
    }
    for (const p of pools) {
      const percent = bundlePercent(r.tiers, p.n)
      if (!percent) continue
      single = `${r.name}: ${said(p.n, percent)}`
      groups.push(groupOf(p, r, percent))
    }
  }
  if (!groups.length) return { discount: null, hints }
  const inGroups = groups.flatMap((g) => [...g.own, ...g.extra]).map((u) => lines[u.index].product)
  return {
    discount: {
      id: 'positions',
      title: groups.length > 1 ? 'Знижка за кількість' : single,
      automatic: true,
      appliesToOrder: false,
      scope: {
        all: false,
        products: [...new Set(inGroups)],
        categories: [],
        excludeProducts: [],
        excludeCategories: [],
        skipSale: true,
      },
      benefit: { type: 'groups', groups },
      minSubtotal: 0,
      minQuantity: 0,
      combines: { product: true, order: true, shipping: true },
      priority: 0,
    },
    hints,
  }
}

/** The builders for the engine's own sets: those whose goods the counting builder covers get their percent from
 * positionsDiscount, so here they only keep the set together. */
export function cartDefs(defs: BundleDef[]): BundleDef[] {
  return defs.map((d) =>
    coverOf(defs, d)
      ? { ...d, gift: undefined, tiers: d.tiers.map((t) => ({ ...t, percent: 0 })) }
      : d,
  )
}

/** For the browser: builders whose sets count with loose goods (their sets below the first tier are loose goods). */
export const markCounted = (defs: BundleDef[]): BundleDef[] =>
  defs.map((d) => (coverOf(defs, d) ? { ...d, counted: true } : d))
