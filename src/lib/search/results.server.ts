// The search page's results (app/(app)/search): everything the query matches (≤ a few hundred, for the filters'
// counts), the chosen filters / category / sort / page applied, the page of product cards (an AI pick keeps its own
// order, out of stock last, unless a sort is chosen) and the filters' data (brands and categories with counts, the
// compact product list the browser counts over, the manager's filter setup). Uses the Payload Local API,
// components/SearchPanel/query, lib/productFilters, lib/variantFacets.server, lib/categoryTree, lib/brandLogos.server,
// lib/discounts/promoBadges.server and the «catalog-filters» global. Server only.
import type { BasePayload, Where } from 'payload'

import type { FiltersData } from '@/components/filters/ProductFilters'
import { cardPopulate, cardSelect } from '@/components/SearchPanel/query'
import { brandLogos } from '@/lib/brandLogos.server'
import { getCategoryTree } from '@/lib/categoryTree'
import { sorting } from '@/lib/constants'
import { getPromoBadges } from '@/lib/discounts/promoBadges.server'
import { resolveFilterConfig } from '@/lib/filterConfig'
import type { FacetProduct } from '@/lib/filters'
import { activeFilterCount, filtersWhere, readFilters, saleProductIds } from '@/lib/productFilters'
import { productsWithOptions, variantFacets, variantTypesOf } from '@/lib/variantFacets.server'
import type { Category } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

export const PER_PAGE = 24

export type SearchParams = { [key: string]: string | string[] | undefined }

export const one = (v: string | string[] | undefined) =>
  typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined
export const many = (v: string | string[] | undefined) => (typeof v === 'string' ? [v] : (v ?? []))

export async function searchResults({
  payload,
  params,
  baseWhere,
  smart,
}: {
  payload: BasePayload
  params: SearchParams
  /** The plain match, or the AI pick's products */
  baseWhere: Where
  /** The AI pick (its slugs, best first), when it replaced the plain match */
  smart: { slugs: string[] } | null
}) {
  // Everything the query matches (≤ a few hundred): counts for the filters.
  const { docs: all } = await payload.find({
    collection: 'products',
    depth: 1,
    pagination: false,
    overrideAccess: false,
    where: baseWhere,
    select: {
      categories: true,
      priceInUAH: true,
      compareAtPriceInUAH: true,
      ratingAvg: true,
      enableVariants: true,
      inventory: true,
      form: true,
      purpose: true,
      features: true,
    },
    populate: cardPopulate,
  })

  const selection = readFilters(params)
  const chosen = many(params.category)
  const explicitSort = sorting.some((s) => s.slug === one(params.sort))
  const sort = explicitSort ? one(params.sort)! : 'title'
  const page = Math.max(1, Number(one(params.page)) || 1)

  // Category counts over the matches; brand categories become the «Бренд» group, the rest «Категорія».
  const counts = new Map<string, { slug: string; title: string; count: number; id: number }>()
  for (const p of all) {
    for (const c of p.categories ?? []) {
      if (!c || typeof c !== 'object') continue
      const cat = c as Category
      const entry = counts.get(cat.slug) ?? {
        slug: cat.slug,
        title: cat.title,
        count: 0,
        id: cat.id,
      }
      entry.count++
      counts.set(cat.slug, entry)
    }
  }
  // Independent reads, side by side
  const [tree, variants, promoBadges, logos, filterSettings] = await Promise.all([
    getCategoryTree(),
    variantFacets(
      payload,
      all.filter((p) => p.enableVariants).map((p) => p.id),
    ),
    getPromoBadges(),
    brandLogos(payload),
    getCachedGlobal('catalog-filters', 0)(),
  ])
  const isBrand = (slug: string) => tree.bySlug.get(slug)?.kind === 'brand'
  // Brand and category choices as product ids (two conditions on «categories» would share one SQL join)
  const slugsOf = (p: (typeof all)[number]) =>
    (p.categories ?? []).map((c) => (c && typeof c === 'object' ? (c as Category).slug : ''))
  const brandProductIds = all
    .filter((p) => slugsOf(p).some((x) => selection.brand.includes(x)))
    .map((p) => p.id)
  const categoryProductIds = all
    .filter((p) => slugsOf(p).some((x) => chosen.includes(x)))
    .map((p) => p.id)

  // «Зі знижкою»: an old price or an automatic promo on the card (the same rule as the card's badge)
  const onSale = saleProductIds(all, promoBadges)
  const where: Where = {
    and: [
      baseWhere,
      ...filtersWhere(
        selection,
        brandProductIds,
        productsWithOptions(variants.byProduct, selection.opt),
        [...onSale],
      ),
      ...(chosen.length
        ? [{ id: { in: categoryProductIds.length ? categoryProductIds : [-1] } }]
        : []),
    ],
  }
  const products = await payload.find({
    collection: 'products',
    depth: 1,
    limit: PER_PAGE,
    page,
    sort,
    overrideAccess: false,
    where,
    select: cardSelect,
    populate: cardPopulate,
  })
  // Without a chosen sort the AI pick keeps its own order (best first; ≤ 12, so one page)
  if (smart && !explicitSort) {
    // …and what's out of stock goes last (the card shows it greyed)
    const rank = (p: (typeof products.docs)[number]) =>
      smart.slugs.indexOf(p.slug ?? '') + (!p.enableVariants && (p.inventory ?? 0) <= 0 ? 100 : 0)
    products.docs.sort((a, b) => rank(a) - rank(b))
  }

  const filtered = activeFilterCount(selection) > 0 || chosen.length > 0
  // The filters' compact product list: counts and the price range are computed in the browser
  const facetProducts: FacetProduct[] = all.map((p) => {
    const cats = (p.categories ?? []).filter((c): c is Category => !!c && typeof c === 'object')
    return {
      opts: variants.byProduct.get(p.id) ?? [],
      form: p.form ?? null,
      purpose: (p.purpose ?? []) as string[],
      features: (p.features ?? []) as string[],
      brands: cats.filter((c) => isBrand(c.slug)).map((c) => c.slug),
      cats: cats.filter((c) => !isBrand(c.slug)).map((c) => c.slug),
      price: p.priceInUAH != null ? Math.round(p.priceInUAH / 100) : null,
      available: !!p.enableVariants || (p.inventory ?? 0) > 0,
      sale: onSale.has(p.id),
      rating: p.ratingAvg ?? 0,
    }
  })
  const filterData: FiltersData = {
    products: facetProducts,
    brands: [...counts.values()]
      .filter((c) => isBrand(c.slug))
      .sort((a, b) => b.count - a.count)
      .map((c) => ({ value: c.slug, label: c.title, image: logos.get(c.slug) })),
    categories: [...counts.values()]
      .filter((c) => !isBrand(c.slug))
      .sort((a, b) => b.count - a.count)
      .map((c) => ({ value: c.slug, label: c.title })),
    noun: ['результат', 'результати', 'результатів'],
    config: resolveFilterConfig(filterSettings, variantTypesOf(variants.options)),
    variantOptions: variants.options,
  }
  return { all, products, filterData, filtered }
}
