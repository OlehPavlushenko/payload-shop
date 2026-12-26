// The promo badges list for the storefront (lib/discounts/promoBadges): the automatic discounts that are on now
// and give something on products — percent, a sum per item, a fixed price, buy X get Y, every N-th — with their
// scope (categories expanded to their subcategories) and «до неділі» from the end date. Cached for 2 minutes and
// dropped when a discount changes (PROMO_BADGES_TAG, collections/Discounts). Payload Local API, next/cache.
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload, type Payload } from 'payload'

import { bundlePercent } from '@/lib/bundles'
import { bigEnough, countingRules } from '@/lib/bundles.server'
import { pluralUk } from '@/lib/plural'

import { badgeOf, type Benefit } from './engine'
import { piecesOf } from './positions'
import { untilText, type PromoBadge } from './promoBadges'

export const PROMO_BADGES_TAG = 'promo-badges'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))
const ids = (v: unknown) =>
  Array.isArray(v) ? v.map(idOf).filter((x): x is number => typeof x === 'number') : []

/** Ready sets under «Рахувати весь кошик» (lib/discounts/positions): bought alone each gets the tier of what is inside,
 * so its card and page show that price at once («У наборі 6 товарів: −10%»). */
async function readySetBadges(payload: Payload): Promise<PromoBadge[]> {
  // The first rule counts the ready sets of nobody's goods (./positions)
  const [rule] = await countingRules(payload)
  if (!rule) return []
  const { docs } = await payload.find({
    collection: 'products',
    where: { and: [{ setPieces: { greater_than: 1 } }, ...bigEnough(rule.minPrice ?? 0)] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { setPieces: true },
  })
  const byPieces = new Map<number, number[]>()
  for (const p of docs) byPieces.set(piecesOf(p), [...(byPieces.get(piecesOf(p)) ?? []), p.id])
  return [...byPieces].flatMap(([n, products]): PromoBadge[] => {
    const percent = bundlePercent(rule.tiers, n)
    if (!percent) return []
    return [
      {
        // Not a discount document: its own id range
        id: -n,
        short: `−${percent}%`,
        text: `У наборі ${n} ${pluralUk(n, ['товар', 'товари', 'товарів'])}: −${percent}%`,
        all: false,
        products,
        categories: [],
        excludeProducts: [],
        excludeCategories: [],
        skipSale: true,
        priority: 0,
        unit: { percent },
      },
    ]
  })
}

export const getPromoBadges = unstable_cache(
  async (): Promise<PromoBadge[]> => {
    const payload = await getPayload({ config: configPromise })
    const now = Date.now()
    const { docs } = await payload.find({
      collection: 'discounts',
      where: {
        and: [
          { trigger: { equals: 'automatic' } },
          { active: { equals: true } },
          { appliesTo: { in: ['all', 'products', 'categories'] } },
        ],
      },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    const live = docs.filter(
      (d) =>
        !(d.startsAt && Date.parse(d.startsAt) > now) &&
        !(d.endsAt && Date.parse(d.endsAt) < now) &&
        !(d.usageLimit && (d.timesUsed ?? 0) >= d.usageLimit) &&
        (d.eligibility ?? 'all') === 'all' &&
        !d.onlyEmail,
    )
    const sets = await readySetBadges(payload)
    if (!live.length) return sets

    // Each category with all its subcategories
    const { docs: cats } = await payload.find({
      collection: 'categories',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { parent: true },
    })
    const children = new Map<number, number[]>()
    for (const c of cats) {
      const p = c.parent ? idOf(c.parent) : null
      if (p) children.set(p, [...(children.get(p) ?? []), c.id])
    }
    const down = (list: number[]) => {
      const out = new Set<number>()
      const walk = (id: number) => {
        if (out.has(id)) return
        out.add(id)
        for (const k of children.get(id) ?? []) walk(k)
      }
      list.forEach(walk)
      return [...out]
    }

    const badges: PromoBadge[] = []
    for (const d of live) {
      const benefit: Benefit | null =
        d.type === 'percentage'
          ? { type: 'percent', percent: d.percent ?? 0 }
          : d.type === 'fixedPerItem'
            ? { type: 'fixedPerItem', amount: d.amount ?? 0 }
            : d.type === 'fixedPrice'
              ? { type: 'fixedPrice', price: d.fixedPrice ?? 0 }
              : d.type === 'bxgy'
                ? {
                    type: 'bxgy',
                    buyQty: d.buyQty ?? 2,
                    getQty: d.getQty ?? 1,
                    getPercent: d.getPercent ?? 100,
                    maxUses: d.maxUses ?? 0,
                  }
                : d.type === 'nthItem'
                  ? { type: 'nthItem', nth: d.nth ?? 2, percent: d.percent ?? 0 }
                  : null
      const short = benefit ? badgeOf({ benefit }) : null
      if (!short) continue
      const until = untilText(d.endsAt)
      badges.push({
        id: d.id,
        short,
        text: [d.title || short, until].filter(Boolean).join(' '),
        all: d.appliesTo === 'all',
        products: d.appliesTo === 'products' ? ids(d.products) : [],
        categories: d.appliesTo === 'categories' ? down(ids(d.categories)) : [],
        excludeProducts: ids(d.excludeProducts),
        excludeCategories: down(ids(d.excludeCategories)),
        skipSale: !!d.skipSaleItems,
        priority: d.priority ?? 0,
        ...(benefit?.type === 'percent'
          ? { unit: { percent: benefit.percent } }
          : benefit?.type === 'fixedPerItem'
            ? { unit: { amount: benefit.amount } }
            : benefit?.type === 'fixedPrice'
              ? { unit: { price: benefit.price } }
              : {}),
        ...(d.minSubtotal || d.minQuantity
          ? {}
          : benefit?.type === 'bxgy'
            ? {
                group: {
                  size: benefit.buyQty + benefit.getQty,
                  given: benefit.getQty,
                  percent: benefit.getPercent,
                  maxUses: benefit.maxUses,
                },
              }
            : benefit?.type === 'nthItem'
              ? {
                  group: {
                    size: Math.max(2, benefit.nth),
                    given: 1,
                    percent: benefit.percent,
                    maxUses: 0,
                  },
                }
              : {}),
      })
    }
    return [...badges, ...sets].sort((a, b) => b.priority - a.priority || a.id - b.id)
  },
  ['promo-badges'],
  { tags: [PROMO_BADGES_TAG], revalidate: 120 },
)
