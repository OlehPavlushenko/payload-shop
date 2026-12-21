// A discount document as the discounts engine reads it (lib/discounts/server → engine): what it applies to (the
// order, products, categories with their ancestors, exclusions), its benefit (percent, amount, fixed price, gift,
// free shipping, tiers) and its limits. Payload Local API (the gift's product / variant).
import type { Payload } from 'payload'

import type { Discount, Product, Variant } from '@/payload-types'

import type { Benefit, EngineDiscount } from './engine'
import { ids, type categoryAncestors, type PricedLine } from './lines.server'

/** How a discount document reads in the engine. */
export async function toEngine(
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
