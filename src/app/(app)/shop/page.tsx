// /shop: all products (and search via ?q=) in the catalogue view (components/catalog/CatalogView). An old
// /shop?category=<slug> link goes permanently to the category's own address (/catalog/<slug> or /brands/<slug>,
// keeping the filters).
import type { Metadata } from 'next'
import { permanentRedirect } from 'next/navigation'
import React from 'react'

import { CatalogView, type SearchParams } from '@/components/catalog/CatalogView'
import { categoryPath } from '@/lib/categoryPath'
import { getCategoryTree } from '@/lib/categoryTree'
import { absUrl, defaultOgImage, listingRobots } from '@/lib/seo'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'

type Props = { searchParams: Promise<SearchParams> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams
  const q = sp.q
  const description =
    'Каталог натуральних продуктів для здоров’я, краси й дому з доставкою по Україні.'
  const robots = listingRobots(sp)
  return {
    title: typeof q === 'string' && q ? `Пошук: ${q}` : 'Усі товари',
    description,
    alternates: { canonical: '/shop' },
    ...(robots ? { robots } : {}),
    openGraph: mergeOpenGraph({
      title: 'Усі товари',
      description,
      url: absUrl('/shop'),
      images: await defaultOgImage('Усі товари'),
    }),
  }
}

export default async function ShopPage({ searchParams }: Props) {
  const params = await searchParams
  const slug = typeof params.category === 'string' ? params.category : ''
  if (slug) {
    const node = (await getCategoryTree()).bySlug.get(slug)
    const rest = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) {
      if (k === 'category') continue
      for (const x of Array.isArray(v) ? v : v ? [v] : []) rest.append(k, x)
    }
    const qs = rest.toString()
    permanentRedirect(`${categoryPath(slug, node?.kind)}${qs ? `?${qs}` : ''}`)
  }
  return <CatalogView basePath="/shop" params={params} />
}
