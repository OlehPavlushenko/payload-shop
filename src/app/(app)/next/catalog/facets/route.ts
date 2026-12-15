// GET /next/catalog/facets?in=<category slug>&q=<search>&<filters>: the filter counts of a big catalogue page
// (lib/catalog/scope SERVER_FACETS_FROM products and more), counted on the server under the given selection — the
// filters (components/filters/ProductFilters) ask for them while a buyer picks, instead of receiving every product.
// Without ?in: all products (/shop). The selection is the catalogue's URL format (lib/productFilters readFilters).
// Uses the Payload Local API (published products only), lib/catalog/scope.server and lib/filters toFacetCounts.
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import type { NextRequest } from 'next/server'

import { keptScope } from '@/lib/catalog/scope.server'
import { toFacetCounts } from '@/lib/filters'
import { readFilters } from '@/lib/productFilters'

export async function GET(req: NextRequest): Promise<Response> {
  const params = req.nextUrl.searchParams
  const slug = params.get('in')?.slice(0, 120) || undefined
  const q = params.get('q')?.trim().slice(0, 80) || undefined
  const payload = await getPayload({ config: configPromise })

  let categoryId: number | null | undefined
  if (slug) {
    const { docs } = await payload.find({
      collection: 'categories',
      overrideAccess: true,
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      select: { slug: true },
    })
    categoryId = docs[0]?.id ?? null
  }

  const obj: Record<string, string | string[]> = {}
  for (const key of new Set(params.keys())) {
    const all = params.getAll(key)
    obj[key] = all.length > 1 ? all : all[0]
  }
  const scope = await keptScope(payload, categoryId, q)
  return Response.json(toFacetCounts(scope.products, { ...readFilters(obj), category: [] }), {
    headers: { 'Cache-Control': 'private, max-age=15' },
  })
}
