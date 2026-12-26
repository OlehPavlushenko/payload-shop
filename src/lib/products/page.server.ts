// The product page's data (app/(app)/products/[slug]): the product by its slug (draft-aware: draft mode reads the
// latest draft; linked categories / products / variants trimmed to what the page reads), «Вам також сподобається»
// (the product's «Схожі товари», else up to 10 from its categories) and «Часто купують разом» (2 in-stock products
// of lib/recommendations.server boughtTogetherIDs with their in-stock variants). Payload Local API, server only; the product is
// read once per request (React cache).
import configPromise from '@payload-config'
import { draftMode } from 'next/headers'
import { getPayload } from 'payload'
import { cache } from 'react'

import type { BoughtItem } from '@/components/product/BoughtTogether'
import type { ProductCardData } from '@/components/ProductCard'
import { boughtTogetherIDs } from '@/lib/recommendations.server'
import { saleLocked } from '@/lib/together.server'
import type { Product, Variant } from '@/payload-types'

/** product.relatedProducts, or else other products from the same categories (up to 10). */
export async function queryRelatedProducts(product: Product): Promise<ProductCardData[]> {
  const pick = (p: Product): ProductCardData => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    gallery: p.gallery,
    priceInUAH: p.priceInUAH,
    compareAtPriceInUAH: p.compareAtPriceInUAH,
    enableVariants: p.enableVariants,
    inventory: p.inventory,
    categories: p.categories,
  })
  const chosen = (product.relatedProducts ?? []).filter(
    (p): p is Product => typeof p === 'object' && p._status === 'published',
  )
  if (chosen.length) return chosen.map(pick)

  const categoryIDs = (product.categories ?? []).map((c) => (typeof c === 'object' ? c.id : c))
  if (!categoryIDs.length) return []

  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'products',
    overrideAccess: true,
    depth: 1,
    limit: 10,
    pagination: false,
    select: {
      title: true,
      slug: true,
      gallery: true,
      priceInUAH: true,
      compareAtPriceInUAH: true,
      enableVariants: true,
      inventory: true,
      categories: true,
    },
    // Cards read a category's name / slug / kind (brand line, promo badges), not its texts and blocks
    populate: { categories: { title: true, slug: true, kind: true } },
    where: {
      and: [
        { id: { not_equals: product.id } },
        { categories: { in: categoryIDs } },
        { _status: { equals: 'published' } },
      ],
    },
  })
  return result.docs.map((p) => pick(p as Product))
}

/**
 * «Часто купують разом»: the first 2 in-stock products of lib/recommendations.server boughtTogetherIDs (the product's
 * «Купують разом» picks, then what real orders bought with it, then «Схожі товари», then the same categories), with
 * their in-stock variants, cheapest first.
 */
export async function queryBoughtTogether(product: Product): Promise<BoughtItem[]> {
  const ids = await boughtTogetherIDs(product)
  if (!ids.length) return []
  const payload = await getPayload({ config: configPromise })
  const lockSale = await saleLocked(payload)
  const { docs } = await payload.find({
    collection: 'products',
    overrideAccess: true,
    depth: 1,
    limit: ids.length,
    pagination: false,
    where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
    select: {
      title: true,
      slug: true,
      gallery: true,
      priceInUAH: true,
      compareAtPriceInUAH: true,
      enableVariants: true,
      inventory: true,
      variants: true,
      landing: { supply: true },
      noSetDiscount: true,
      categories: true,
    },
    populate: {
      categories: { slug: true },
      variants: { title: true, priceInUAH: true, compareAtPriceInUAH: true, inventory: true },
    },
  })
  const byID = new Map(docs.map((d) => [d.id, d as Product]))

  const items: BoughtItem[] = []
  for (const id of ids) {
    const p = byID.get(id)
    if (!p) continue
    const variants = p.enableVariants
      ? (p.variants?.docs ?? [])
          .filter((v): v is Variant => typeof v === 'object' && (v.inventory ?? 0) > 0)
          .filter((v) => typeof v.priceInUAH === 'number')
          .sort((a, b) => (a.priceInUAH ?? 0) - (b.priceInUAH ?? 0))
          .map((v) => ({
            id: v.id,
            // «Product — 1 місяць — Міні» → «1 місяць / Міні»
            label: (v.title ?? '').replace(`${p.title} — `, '').split(' — ').join(' / '),
            price: v.priceInUAH!,
            compareAt: v.compareAtPriceInUAH,
            inventory: v.inventory ?? 0,
          }))
      : []
    const inStock = p.enableVariants ? variants.length > 0 : (p.inventory ?? 0) > 0
    if (!inStock) continue
    const image = p.gallery?.find((g) => typeof g.image === 'object' && g.image?.url)?.image
    items.push({
      id: p.id,
      title: p.title,
      slug: p.slug,
      image: typeof image === 'object' ? image?.url : null,
      price: p.priceInUAH,
      compareAt: p.compareAtPriceInUAH,
      categories: (p.categories ?? []).map((c) => (typeof c === 'object' ? c.id : c)),
      inventory: p.inventory ?? 0,
      variants,
      supply: p.landing?.supply,
      noDiscount:
        p.noSetDiscount === true ||
        (lockSale && (p.compareAtPriceInUAH ?? 0) > (p.priceInUAH ?? 0)),
    })
    if (items.length === 2) break
  }
  return items
}

/** The product of /products/<slug> (a draft in draft mode), with the linked documents trimmed to what the page reads.
 * Once per request (React cache): generateMetadata and the page share one read. */
export const queryProductBySlug = cache(async (slug: string) => {
  const { isEnabled: draft } = await draftMode()

  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'products',
    depth: 3,
    draft,
    limit: 1,
    overrideAccess: draft,
    pagination: false,
    where: {
      and: [
        {
          slug: {
            equals: slug,
          },
        },
        ...(draft ? [] : [{ _status: { equals: 'published' } }]),
      ],
    },
    // The product goes to client parts (gallery, buy box, sets) whole, so the documents it links carry only what the
    // page reads: categories → breadcrumb / brand / promo badges (not their texts, FAQ and blocks — KBs each in the
    // HTML); linked products → the «Схожі товари» cards (queryRelatedProducts pick); boughtTogether is read as ids.
    populate: {
      categories: { title: true, slug: true, kind: true },
      products: {
        title: true,
        slug: true,
        gallery: true,
        priceInUAH: true,
        compareAtPriceInUAH: true,
        enableVariants: true,
        inventory: true,
        categories: true,
        _status: true,
      },
      variants: {
        title: true,
        priceInUAH: true,
        compareAtPriceInUAH: true,
        inventory: true,
        options: true,
      },
    },
  })

  return result.docs?.[0] || null
})
