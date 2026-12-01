// Search results page /search?q= (like the theme's templates/search.json): a light-green band with breadcrumbs,
// h1 («Результати для «…»» or «Пошук»), the search field + «Шукати» and, before a search, chips of popular
// categories; then a filters sidebar (./Filters; price, stock, brand, form, purpose, features from
// lib/productFilters — the same URL format as the shop page — plus category), the result count, sort and a
// grid of ProductCards with page links (24 per page). Nothing found / no query: a message box and
// «Популярне зараз» (best sellers). Matching: components/SearchPanel/query. Uses the Payload Local API.
import configPromise from '@payload-config'
import { SearchIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload, type Where } from 'payload'
import React, { Suspense } from 'react'

import { SortSelect } from '@/components/layout/search/SortSelect'
import { ProductCard } from '@/components/ProductCard'
import { PopularNow } from '@/components/Search/PopularNow'
import { cardSelect, matchingCategories, productWhere } from '@/components/SearchPanel/query'
import { Button } from '@/components/ui/button'
import { sorting } from '@/lib/constants'
import {
  activeFilterCount,
  BRAND_CATEGORIES,
  facetCounts,
  FEATURE_OPTIONS,
  filtersWhere,
  FORM_OPTIONS,
  PURPOSE_OPTIONS,
  readFilters,
  type Option,
} from '@/lib/productFilters'
import { pluralUk } from '@/lib/plural'
import type { Category } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { getCachedGlobal } from '@/utilities/getGlobals'

import { Filters, type FilterGroup } from './Filters'

const PER_PAGE = 24

type SearchParams = { [key: string]: string | string[] | undefined }
type Props = { searchParams: Promise<SearchParams> }

const one = (v: string | string[] | undefined) =>
  typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined
const many = (v: string | string[] | undefined) => (typeof v === 'string' ? [v] : (v ?? []))

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = one((await searchParams).q)?.trim()
  return { title: q ? `Пошук: ${q}` : 'Пошук', robots: { index: false } }
}

export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams
  const q = (one(params.q) ?? '').trim().slice(0, 80)
  const payload = await getPayload({ config: configPromise })

  let body: React.ReactNode
  let popular = false

  if (!q) {
    popular = true
    body = (
      <div className="flex flex-col items-center rounded-[var(--radius)] bg-muted px-6 py-12 text-center">
        <SearchIcon aria-hidden className="size-7 text-heading" strokeWidth={1.6} />
        <p className="mt-4 text-lg font-bold text-heading">Що ви шукаєте?</p>
        <p className="mt-2 text-muted-foreground">
          Введіть назву продукту, категорію чи бренд або почніть з популярної категорії.
        </p>
      </div>
    )
  } else {
    const matchedCategories = await matchingCategories(payload, q, 10)
    const baseWhere = productWhere(
      q,
      matchedCategories.map((c) => c.id),
    )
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
        enableVariants: true,
        inventory: true,
        form: true,
        purpose: true,
        features: true,
      },
    })

    const selection = readFilters(params)
    const chosen = many(params.category)
    const sort = sorting.some((s) => s.slug === one(params.sort)) ? one(params.sort)! : 'title'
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
    const brandIds: Record<string, number> = {}
    if (selection.brand.length) {
      const { docs: brands } = await payload.find({
        collection: 'categories',
        where: { slug: { in: BRAND_CATEGORIES } },
        pagination: false,
        depth: 0,
        select: { slug: true },
      })
      for (const b of brands) brandIds[b.slug] = b.id
    }
    const chosenIds = chosen.map((s) => counts.get(s)?.id).filter((id): id is number => !!id)

    const where: Where = {
      and: [
        baseWhere,
        ...filtersWhere(selection, brandIds),
        ...(chosen.length ? [{ categories: { in: chosenIds.length ? chosenIds : [-1] } }] : []),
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
    })

    const maxPrice = Math.ceil(Math.max(0, ...all.map((p) => p.priceInUAH ?? 0)) / 100)
    const inStockCount = all.filter((p) => p.enableVariants || (p.inventory ?? 0) > 0).length
    const filtered = activeFilterCount(selection) > 0 || chosen.length > 0
    const facets = facetCounts(all)
    const fromOptions = (
      name: string,
      title: string,
      options: Option[],
      m: Map<string, number>,
    ): FilterGroup => ({
      name,
      title,
      options: options
        .map((o) => ({ ...o, count: m.get(o.value) ?? 0 }))
        .filter((o) => o.count > 0 || many(params[name]).includes(o.value)),
    })
    const groups: FilterGroup[] = [
      {
        name: 'brand',
        title: 'Бренд',
        options: [...counts.values()]
          .filter((c) => BRAND_CATEGORIES.includes(c.slug))
          .map((c) => ({ value: c.slug, label: c.title, count: c.count })),
      },
      fromOptions('form', 'Форма випуску', FORM_OPTIONS, facets.form),
      fromOptions('purpose', 'Для чого', PURPOSE_OPTIONS, facets.purpose),
      fromOptions('features', 'Особливості', FEATURE_OPTIONS, facets.features),
      {
        name: 'category',
        title: 'Категорія',
        options: [...counts.values()]
          .filter((c) => !BRAND_CATEGORIES.includes(c.slug))
          .sort((a, b) => b.count - a.count)
          .slice(0, 12)
          .map((c) => ({ value: c.slug, label: c.title, count: c.count })),
      },
    ].filter((g) => g.options.length > 0)

    const pageHref = (n: number) => {
      const next = new URLSearchParams()
      for (const [k, v] of Object.entries(params))
        for (const x of many(v)) if (k !== 'page') next.append(k, x)
      if (n > 1) next.set('page', String(n))
      return `/search?${next.toString()}`
    }

    if (!all.length) {
      popular = true
      body = (
        <div className="flex flex-col items-center rounded-[var(--radius)] bg-muted px-6 py-12 text-center">
          <SearchIcon aria-hidden className="size-7 text-heading" strokeWidth={1.6} />
          <p className="mt-4 max-w-md text-lg font-bold text-heading">
            Нічого не знайшли за запитом «{q}». Перевірте написання або спробуйте інше слово.
          </p>
          <Button asChild className="mt-6">
            <Link href="/shop">Усі товари</Link>
          </Button>
        </div>
      )
    } else {
      body = (
        <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
          <aside aria-label="Фільтри">
            <Suspense fallback={null}>
              <Filters groups={groups} inStockCount={inStockCount} maxPrice={maxPrice} />
            </Suspense>
          </aside>
          <div className="min-w-0">
            <div className="mb-6 flex min-h-10 items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {products.totalDocs}{' '}
                {pluralUk(products.totalDocs, ['результат', 'результати', 'результатів'])}
              </p>
              <Suspense fallback={<div className="h-10" />}>
                <SortSelect />
              </Suspense>
            </div>
            {products.docs.length > 0 ? (
              <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
                {products.docs.map((product, i) => (
                  <li key={product.id}>
                    <ProductCard priority={i < 4} product={product} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-[var(--radius)] bg-muted px-6 py-12 text-center">
                <p className="font-semibold text-heading">
                  {filtered
                    ? 'З такими фільтрами нічого немає. Спробуйте послабити їх.'
                    : 'Нічого не знайдено.'}
                </p>
              </div>
            )}
            {products.totalPages > 1 && (
              <nav aria-label="Сторінки" className="mt-12 flex justify-center">
                <ul className="flex flex-wrap items-center gap-2">
                  {Array.from({ length: products.totalPages }, (_, i) => i + 1).map((n) => (
                    <li key={n}>
                      <Link
                        aria-current={n === products.page ? 'page' : undefined}
                        aria-label={`Сторінка ${n}`}
                        className={cn(
                          'flex size-10 items-center justify-center rounded-[var(--radius)] border text-sm font-semibold transition-colors',
                          n === products.page
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'bg-card text-heading hover:border-primary hover:text-primary',
                        )}
                        href={pageHref(n)}
                      >
                        {n}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </div>
      )
    }
  }

  // Chips before a search: the search panel's categories (Promo global → search).
  const promo = q ? null : await getCachedGlobal('promo', 1)()
  const chips = (promo?.search?.categories ?? []).filter(
    (c): c is Category => !!c && typeof c === 'object',
  )

  return (
    <>
      <section className="bg-secondary" data-section="search-header">
        <div className="container py-10 md:py-16">
          <nav aria-label="Хлібні крихти" className="text-sm text-muted-foreground">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link className="hover:text-heading" href="/">
                  Головна
                </Link>
              </li>
              <li aria-hidden>/</li>
              <li aria-current="page" className="text-heading">
                Пошук
              </li>
            </ol>
          </nav>
          <h1 className="mt-4 text-3xl leading-[1.1] md:text-[40px]">
            {q ? `Результати для «${q}»` : 'Пошук'}
          </h1>
          <form action="/search" className="mt-6 flex max-w-2xl gap-3" role="search">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Пошук товарів</span>
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                autoComplete="off"
                className="h-11 w-full rounded-[var(--radius)] border border-input bg-card pr-4 pl-10 text-[15px] text-heading placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                defaultValue={q}
                key={q}
                name="q"
                placeholder="Знайти продукт"
                type="search"
              />
            </label>
            <button
              className="h-11 shrink-0 rounded-[var(--radius)] bg-heading px-6 text-sm font-medium text-background transition-colors hover:bg-primary hover:text-primary-foreground"
              type="submit"
            >
              Шукати
            </button>
          </form>
          {chips.length > 0 && (
            <div className="mt-6">
              <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                Популярні категорії
              </p>
              <ul className="flex flex-wrap gap-2">
                {chips.map((c) => (
                  <li key={c.id}>
                    <Link
                      className="inline-flex h-9 items-center rounded-full border bg-card px-4 text-sm text-heading transition-colors hover:border-primary hover:text-primary"
                      href={`/shop?category=${c.slug}`}
                    >
                      {c.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <div className="container py-10 md:py-14" data-section="search-results">
        {body}
      </div>
      {popular && <PopularNow />}
    </>
  )
}
