// Search results page /search?q= (like the theme's templates/search.json): a light-green band with breadcrumbs,
// h1 («Результати для «…»» or «Пошук»), the search field + «Шукати» and, before a search, chips of popular
// categories; then the catalogue's results layout (components/layout/search/CatalogResults with the shared
// filters of components/filters — price, stock, sale, rating, brand, category, form, purpose, features; the
// same URL format as the shop page plus ?category=), the result count, sort and a grid of ProductCards with
// page links (24 per page). Nothing found / no query: a message box and
// «Популярне зараз» (best sellers). Matching: components/SearchPanel/query. Uses the Payload Local API.
import { categoryPath } from '@/lib/categoryPath'
import configPromise from '@payload-config'
import { SearchIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { HomeCrumb } from '@/components/HomeCrumb'
import { getPayload, type Where } from 'payload'
import React, { Suspense } from 'react'

import type { FiltersData } from '@/components/filters/ProductFilters'
import type { FacetProduct } from '@/lib/filters'
import { CatalogResults } from '@/components/layout/search/CatalogResults'
import { ProductCard } from '@/themes/active/ProductCard'
import { PopularNow } from '@/components/Search/PopularNow'
import { cardSelect, matchingCategories, productWhere } from '@/components/SearchPanel/query'
import { Button } from '@/components/ui/button'
import { sorting } from '@/lib/constants'
import { brandLogos } from '@/lib/brandLogos.server'
import { resolveFilterConfig } from '@/lib/filterConfig'
import { productsWithOptions, variantFacets, variantTypesOf } from '@/lib/variantFacets.server'
import { getPromoBadges } from '@/lib/discounts/promoBadges.server'
import { activeFilterCount, filtersWhere, readFilters, saleProductIds } from '@/lib/productFilters'
import { getCategoryTree } from '@/lib/categoryTree'
import type { Category } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { getCachedGlobal } from '@/utilities/getGlobals'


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
        compareAtPriceInUAH: true,
        ratingAvg: true,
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
    const tree = await getCategoryTree()
    const isBrand = (slug: string) => tree.bySlug.get(slug)?.kind === 'brand'
    // Brand and category choices as product ids (two conditions on «categories» would share one SQL join)
    const slugsOf = (p: (typeof all)[number]) => (p.categories ?? []).map((c) => (c && typeof c === 'object' ? (c as Category).slug : ''))
    const brandProductIds = all.filter((p) => slugsOf(p).some((x) => selection.brand.includes(x))).map((p) => p.id)
    const variants = await variantFacets(payload, all.filter((p) => p.enableVariants).map((p) => p.id))
    const categoryProductIds = all.filter((p) => slugsOf(p).some((x) => chosen.includes(x))).map((p) => p.id)

    // «Зі знижкою»: an old price or an automatic promo on the card (the same rule as the card's badge)
    const onSale = saleProductIds(all, await getPromoBadges())
    const where: Where = {
      and: [
        baseWhere,
        ...filtersWhere(selection, brandProductIds, productsWithOptions(variants.byProduct, selection.opt), [...onSale]),
        ...(chosen.length ? [{ id: { in: categoryProductIds.length ? categoryProductIds : [-1] } }] : []),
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
    const logos = await brandLogos(payload)
    const filterData: FiltersData = {
      products: facetProducts,
      brands: [...counts.values()].filter((c) => isBrand(c.slug)).sort((a, b) => b.count - a.count).map((c) => ({ value: c.slug, label: c.title, image: logos.get(c.slug) })),
      categories: [...counts.values()].filter((c) => !isBrand(c.slug)).sort((a, b) => b.count - a.count).map((c) => ({ value: c.slug, label: c.title })),
      noun: ['результат', 'результати', 'результатів'],
      config: resolveFilterConfig(await getCachedGlobal('catalog-filters', 0)(), variantTypesOf(variants.options)),
      variantOptions: variants.options,
    }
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
        <Suspense fallback={null}>
          <CatalogResults
            filters={filterData}
            footer={
              products.totalPages > 1 && (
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
              )
            }
            showDensity={false}
            total={products.totalDocs}
          >
            {products.docs.map((product, i) => (
              <li key={product.id}>
                <ProductCard priority={i < 4} product={product} />
              </li>
            ))}
            {products.docs.length === 0 && (
              <li className="col-span-full rounded-[var(--radius)] bg-muted px-6 py-12 text-center">
                <p className="font-semibold text-heading">
                  {filtered ? 'З такими фільтрами нічого немає. Спробуйте послабити їх.' : 'Нічого не знайдено.'}
                </p>
              </li>
            )}
          </CatalogResults>
        </Suspense>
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
              <li className="flex">
                <HomeCrumb className="hover:text-heading" />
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
                      href={categoryPath(c.slug, c.kind)}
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
