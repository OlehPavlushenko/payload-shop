// The page and metadata behind /catalog/<slug> and /brands/<slug>: the category's catalogue view
// (CatalogView with params.category = slug). A brand opened under /catalog, or another category under /brands,
// goes permanently to its right address; an unknown slug → 404. Uses lib/categoryTree and lib/categoryPath.
import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import React from 'react'

import { categoryPath } from '@/lib/categoryPath'
import { getCategoryTree } from '@/lib/categoryTree'

import { CatalogView, findCategory, type SearchParams } from './CatalogView'

export type CategoryPageProps = { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }

export async function categoryMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params
  const category = await findCategory(slug)
  if (!category) return {}
  return {
    title: category.title,
    description: category.description || `${category.title}: натуральні продукти з доставкою по Україні.`,
    alternates: { canonical: categoryPath(slug, category.kind) },
  }
}

export async function categoryPage({ params, searchParams }: CategoryPageProps, prefix: '/catalog' | '/brands') {
  const { slug } = await params
  const node = (await getCategoryTree()).bySlug.get(slug)
  if (!node) notFound()
  const path = categoryPath(slug, node.kind)
  const sp = await searchParams
  if (!path.startsWith(`${prefix}/`)) {
    const qs = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => [k, x]))).toString()
    permanentRedirect(`${path}${qs ? `?${qs}` : ''}`)
  }
  return <CatalogView basePath={path} params={{ ...sp, category: slug }} />
}
