// The page and metadata behind /catalog/<slug> and /brands/<slug>: the category's catalogue view
// (CatalogView with params.category = slug). A brand opened under /catalog, or another category under /brands,
// goes permanently to its right address; an unknown slug → 404. SEO: canonical = the clean category URL, filtered /
// sorted / later pages noindex,follow, BreadcrumbList JSON-LD (lib/seo). Uses lib/categoryTree and lib/categoryPath.
import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import React from 'react'

import { JsonLd } from '@/components/JsonLd'
import { categoryPath } from '@/lib/categoryPath'
import { absUrl, breadcrumbLd, defaultOgImage, listingRobots, seoTitle } from '@/lib/seo'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { getCategoryTree } from '@/lib/categoryTree'

import { CatalogView, findCategory, type SearchParams } from './CatalogView'

export type CategoryPageProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<SearchParams>
}

export async function categoryMetadata({
  params,
  searchParams,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params
  const category = await findCategory(slug)
  if (!category) return {}
  const path = categoryPath(slug, category.kind)
  const description =
    category.meta?.description ||
    category.description ||
    `${category.title}: натуральні продукти з доставкою по Україні.`
  const title = category.meta?.title || category.title
  const image =
    category.image && typeof category.image === 'object' && category.image.url
      ? category.image
      : null
  // Filters, sorting and «load more» pages repeat this page: kept out of the index, the clean URL is canonical
  const robots = listingRobots(await searchParams)
  return {
    title: seoTitle(category.meta?.title, category.title),
    description,
    alternates: { canonical: path },
    ...(robots ? { robots } : {}),
    openGraph: mergeOpenGraph({
      title,
      description,
      url: absUrl(path),
      images: image
        ? [{ url: absUrl(image.url), alt: image.alt || category.title }]
        : await defaultOgImage(category.title),
    }),
  }
}

export async function categoryPage(
  { params, searchParams }: CategoryPageProps,
  prefix: '/catalog' | '/brands',
) {
  const { slug } = await params
  const node = (await getCategoryTree()).bySlug.get(slug)
  if (!node) notFound()
  const path = categoryPath(slug, node.kind)
  const sp = await searchParams
  if (!path.startsWith(`${prefix}/`)) {
    const qs = new URLSearchParams(
      Object.entries(sp).flatMap(([k, v]) =>
        (Array.isArray(v) ? v : v ? [v] : []).map((x) => [k, x]),
      ),
    ).toString()
    permanentRedirect(`${path}${qs ? `?${qs}` : ''}`)
  }
  const tree = await getCategoryTree()
  const crumbs = [
    ...tree
      .crumbs(slug)
      .filter((c) => c.href)
      .map((c) => ({ name: c.label, path: c.href })),
    { name: node.title, path },
  ]
  return (
    <>
      <JsonLd data={breadcrumbLd(crumbs)} />
      <CatalogView basePath={path} params={{ ...sp, category: slug }} />
    </>
  )
}
