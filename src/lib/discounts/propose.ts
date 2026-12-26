// What one product discount gives on the units still free (lib/discounts/engine propose): percent, fixed per item,
// fixed price, «2+1» / «N-й товар» (the cheapest units, the sum spread over the set's units so no line is 0 ₴),
// «Більше — вигідніше» tiers, «Збери свій набір» sets, sets counted with loose goods (groups) and «Підписка». Plain TypeScript.
import { claimItems, lineFits } from '../bundles'
import type { BundleSet, EngineDiscount, EngineLine } from './engineTypes'
import { allocate, inScope, wholePercent } from './engineMath'

/** titles: what a line says instead of the discount's name. */
export type Proposal = {
  claims: number[]
  amounts: number[]
  total: number
  sets?: BundleSet[]
  titles?: (string | undefined)[]
}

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

/** What a product discount gives on the units still free (before it is accepted). */
export function propose(d: EngineDiscount, lines: EngineLine[], free: number[]): Proposal {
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
    case 'groups': {
      // Each group at its percent, whole hryvnias: a set as one sum (the builder's page shows the same), the rest by line
      const left = free.map((f, i) => (inScope(d.scope, lines[i]) && !lines[i].locked ? f : 0))
      const sets: BundleSet[] = []
      const own: (string | undefined)[] = new Array(n).fill(undefined)
      const joined: (string | undefined)[] = new Array(n).fill(undefined)
      // Units of one line in groups of different percents: both are named
      const say = (list: (string | undefined)[], i: number, text: string) => {
        const old = list[i]
        list[i] = !old ? text : old.includes(text) ? old : `${old}; ${text}`
      }
      for (const g of b.groups) {
        const got = g.own.map((u) => {
          const units = Math.min(u.quantity, left[u.index])
          left[u.index] -= units
          claims[u.index] += units
          if (units) say(own, u.index, g.ownTitle)
          return units * lines[u.index].price
        })
        const part = allocate(
          wholePercent(
            got.reduce((s, x) => s + x, 0),
            g.percent,
          ),
          got,
        )
        g.own.forEach((u, k) => (amounts[u.index] += part[k]))
        if (g.set && part.some((x) => x > 0))
          sets.push({
            ...g.set,
            percent: g.percent,
            lines: g.own.map((u, k) => ({ index: u.index, amount: part[k] })),
            counted: true,
            ...(g.extra.length
              ? { beside: g.extra.reduce((x, u) => x + u.quantity, 0), count: g.count }
              : {}),
          })
        for (const u of g.extra) {
          const units = Math.min(u.quantity, left[u.index])
          if (!units) continue
          left[u.index] -= units
          claims[u.index] += units
          amounts[u.index] += wholePercent(units * lines[u.index].price, g.percent)
          say(joined, u.index, g.extraTitle)
        }
      }
      // A line partly in a set shows the rest: the title is the rest's
      const titles = own.map((t, i) => joined[i] ?? t)
      return { claims, amounts, total: amounts.reduce((s, a) => s + a, 0), sets, titles }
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
        // Goods lowered already count in the set but get nothing more
        const worth = picked.map((i) => (lines[i].locked ? 0 : lines[i].price))
        const sum = worth.reduce((s, w) => s + w, 0)
        // Whole hryvnias, as the builder shows it (lib/bundles bundleDiscount)
        const part = allocate(Math.round((sum * pct) / 10000) * 100, worth)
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
