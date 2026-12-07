// GET /next/search: data for the header search panel (components/SearchPanel).
// - without ?q: the start state — «Часто купують» products, the categories list and quick links (Promo global → search);
// - with ?q=<text>: live results — up to 10 products, matching categories and popular-term suggestions, and
//   `smart` when the /search page would ask the AI for this query (the panel then offers «Підібрати за змістом»).
// Product gallery is trimmed to two small images so the JSON stays light. Uses the Payload Local API
// (published products only) and the cached Header/Promo globals.
import { categoryPath } from '@/lib/categoryPath'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import type { NextRequest } from 'next/server'

import {
  cardSelect,
  caseVariants,
  matchingCategories,
  productWhere,
  trimCard,
} from '@/components/SearchPanel/query'
import type { Category } from '@/payload-types'
import { smartSearchOn, wantsSmartSearch } from '@/lib/ai/search.server'
import { getCachedGlobal } from '@/utilities/getGlobals'

const LIVE_LIMIT = 10



export async function GET(req: NextRequest): Promise<Response> {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 80)
  const payload = await getPayload({ config: configPromise })

  if (!q) {
    const promo = await getCachedGlobal('promo', 1)()
    const s = promo.search ?? {}
    const category =
      s.productsCategory && typeof s.productsCategory === 'object' ? s.productsCategory : null
    const products = category
      ? (
          await payload.find({
            collection: 'products',
            depth: 1,
            limit: s.productsLimit ?? 6,
            pagination: false,
            overrideAccess: false,
            where: {
              and: [{ _status: { equals: 'published' } }, { categories: { in: [category.id] } }],
            },
            select: cardSelect,
          })
        ).docs
      : []
    const categories = (s.categories ?? [])
      .filter((c): c is Category => !!c && typeof c === 'object')
      .map((c) => ({ id: c.id, title: c.title, slug: c.slug, href: categoryPath(c.slug ?? '', c.kind) }))
    return Response.json(
      {
        quickLinks: (s.quickLinks ?? []).map((l) => ({ label: l.label, url: l.url })),
        productsHeading: s.productsHeading || 'Часто купують',
        productsHref: category?.slug ? categoryPath(category.slug, category.kind) : '/shop',
        products: products.map(trimCard),
        categoriesHeading: s.categoriesHeading || 'Категорії',
        categories,
      },
      { headers: { 'Cache-Control': 'public, max-age=60' } },
    )
  }

  const categories = await matchingCategories(payload, q)
  const [{ docs, totalDocs }, header] = await Promise.all([
    payload.find({
      collection: 'products',
      depth: 1,
      limit: LIVE_LIMIT,
      overrideAccess: false,
      sort: 'title',
      where: productWhere(
        q,
        categories.map((c) => c.id),
      ),
      select: cardSelect,
    }),
    getCachedGlobal('header', 0)(),
  ])
  const variants = caseVariants(q).map((v) => v.toLocaleLowerCase('uk'))
  const suggestions = (header.searchTerms ?? [])
    .map((t) => t.term)
    .filter(
      (t) =>
        variants.some((v) => t.toLocaleLowerCase('uk').includes(v)) &&
        t.toLocaleLowerCase('uk') !== q.toLocaleLowerCase('uk'),
    )
    .slice(0, 5)

  return Response.json({
    q,
    total: totalDocs,
    products: docs.map(trimCard),
    categories: categories.map((c) => ({ id: c.id, title: c.title, slug: c.slug, href: categoryPath(c.slug ?? '', c.kind) })),
    suggestions,
    smart: wantsSmartSearch(q, totalDocs) && (await smartSearchOn()),
  })
}
