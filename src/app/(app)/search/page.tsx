// Search results page /search?q= (like the theme's templates/search.json): a light-green band with breadcrumbs,
// h1 («Результати для «…»» or «Пошук»), the search field + «Шукати» and, before a search, chips of popular
// categories; then the catalogue's results layout (components/layout/search/CatalogResults with the shared
// filters of components/filters — price, stock, sale, rating, brand, category, form, purpose, features; the
// same URL format as the shop page plus ?category=), the result count, sort and a grid of ProductCards with
// page links (24 per page). Nothing found / no query: a message box and
// «Популярне зараз» (best sellers). Matching: components/SearchPanel/query; a sentence-like query or an empty
// plain match asks lib/ai/search.server («Розумний пошук», when on) and shows its pick with a «підібрав ШІ» line;
// before that, an empty match tries the corrected query (lib/search/fuzzy.server: typos, keyboard layout). Uses the Payload Local API.
import { categoryPath } from '@/lib/categoryPath'
import configPromise from '@payload-config'
import { SearchIcon, Sparkles } from 'lucide-react'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { HomeCrumb } from '@/components/HomeCrumb'
import { getPayload, type Where } from 'payload'
import React, { Suspense } from 'react'

import type { FiltersData } from '@/components/filters/ProductFilters'
import type { FacetProduct } from '@/lib/filters'
import { CatalogResults } from '@/components/layout/search/CatalogResults'
import { ProductCard } from '@/themes/active/ProductCard'
import { PopularNow } from '@/components/Search/PopularNow'
import {
  cardPopulate,
  cardSelect,
  matchingCategories,
  productWhere,
} from '@/components/SearchPanel/query'
import { Button } from '@/components/ui/button'
import { sorting } from '@/lib/constants'
import { brandLogos } from '@/lib/brandLogos.server'
import { resolveFilterConfig } from '@/lib/filterConfig'
import { productsWithOptions, variantFacets, variantTypesOf } from '@/lib/variantFacets.server'
import { getPromoBadges } from '@/lib/discounts/promoBadges.server'
import { activeFilterCount, filtersWhere, readFilters, saleProductIds } from '@/lib/productFilters'
import { getCategoryTree } from '@/lib/categoryTree'
import type { Category } from '@/payload-types'
import { smartSearch, smartSearchOn, wantsSmartSearch } from '@/lib/ai/search.server'
import { correctQuery } from '@/lib/search/fuzzy.server'
import { ipOf } from '@/lib/http.server'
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

/** Results for a query: the plain match, or the AI pick (lib/ai/search.server) when the query reads like a sentence
 *  or the plain match is empty; filters, sort, pages, «Популярне зараз» when nothing is found. */
async function Results({
  q,
  params,
  plainWhere,
  plainCount,
  ip,
}: {
  q: string
  params: SearchParams
  plainWhere: Where
  plainCount: number
  ip: string
}) {
  const payload = await getPayload({ config: configPromise })
  const pick = wantsSmartSearch(q, plainCount) ? await smartSearch(payload, q, ip) : null
  let body: React.ReactNode
  let listed = false
  let popular = false
  // The AI pick replaces the plain match (its products, in its order) when there is one
  const smart = pick && pick.slugs.length ? pick : null
  const baseWhere: Where = smart
    ? { and: [{ _status: { equals: 'published' } }, { slug: { in: smart.slugs } }] }
    : plainWhere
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
      <div className="flex flex-col items-center rounded-(--radius) bg-muted px-6 py-12 text-center">
        <SearchIcon aria-hidden className="size-7 text-heading" strokeWidth={1.6} />
        <p className="mt-4 max-w-md text-lg font-bold text-balance text-heading">
          Нічого не знайшли за запитом «{q.replace(/(\d) (?=грн|₴)/g, '$1\u00a0')}».
          {!pick?.note && ' Перевірте написання або спробуйте інше слово.'}
        </p>
        {pick?.note && (
          <p className="mt-3 flex max-w-md items-start gap-2.5 rounded-(--radius) border border-primary/25 bg-primary/5 px-4 py-3 text-left text-[15px] text-heading">
            <Sparkles
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-primary"
              strokeWidth={1.8}
            />
            {pick.note}
          </p>
        )}
        <Button asChild className="mt-6">
          <Link href="/shop">Усі товари</Link>
        </Button>
      </div>
    )
  } else {
    listed = true
    body = (
      <>
        {smart && <SmartNote note={smart.note} />}
        <Suspense fallback={null}>
          <CatalogResults
            filters={filterData}
            footer={
              products.totalPages > 1 && (
                <nav key="pages" aria-label="Сторінки" className="mt-12 flex justify-center">
                  <ul className="flex flex-wrap items-center gap-2">
                    {Array.from({ length: products.totalPages }, (_, i) => i + 1).map((n) => (
                      <li key={n}>
                        <Link
                          aria-current={n === products.page ? 'page' : undefined}
                          aria-label={`Сторінка ${n}`}
                          className={cn(
                            'flex size-10 items-center justify-center rounded-(--radius) border text-sm font-semibold transition-colors',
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
            {/* One keyed list (see components/catalog/CatalogView) */}
            {[
              ...products.docs.map((product, i) => (
                <li key={product.id}>
                  <ProductCard priority={i < 4} product={product} />
                </li>
              )),
              products.docs.length === 0 && (
                <li
                  className="col-span-full rounded-(--radius) bg-muted px-6 py-12 text-center"
                  key="empty"
                >
                  <p className="font-semibold text-heading">
                    {filtered
                      ? 'З такими фільтрами нічого немає. Спробуйте послабити їх.'
                      : 'Нічого не знайдено.'}
                  </p>
                </li>
              ),
            ]}
          </CatalogResults>
        </Suspense>
      </>
    )
  }

  return (
    <>
      {/* With results, phones and tablets start with the white filter bar right under the header band (a strip of
          page background sat between them) */}
      <div
        className={cn(
          'container pb-10 md:pb-14',
          listed ? 'max-lg:pt-0 lg:pt-14' : 'pt-10 md:pt-14',
        )}
        data-section="search-results"
      >
        {body}
      </div>
      {popular && <PopularNow />}
    </>
  )
}

/** The line above an AI pick: what was chosen, and that AI did it. */
function SmartNote({ note }: { note: string }) {
  return (
    <p className="mb-5 flex items-start gap-2.5 rounded-(--radius) max-lg:mt-5 border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-[14px] leading-snug text-pretty text-heading sm:px-4 sm:py-3 sm:text-[15px]">
      <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.8} />
      <span>
        {note || 'Підібрано за змістом запиту'}
        <span className="mt-0.5 block text-xs text-muted-foreground sm:text-[13px]">
          Підібрав ШІ — склад перевіряйте на сторінці товару
        </span>
      </span>
    </p>
  )
}

/** While the AI picks: the same place the results will take, so nothing jumps. */
function SmartWait() {
  return (
    <div className="container min-h-[60vh] py-10 md:py-14" data-section="search-results">
      <p
        aria-live="polite"
        className="flex items-center gap-2.5 rounded-(--radius) border border-primary/25 bg-primary/5 px-4 py-3 text-[15px] text-heading"
      >
        <Sparkles
          aria-hidden
          className="size-4 shrink-0 animate-pulse text-primary"
          strokeWidth={1.8}
        />
        Підбираємо товари за змістом запиту…
      </p>
      <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <li className="aspect-3/4 animate-pulse rounded-(--radius) bg-muted" key={i} />
        ))}
      </ul>
    </div>
  )
}

export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams
  const q = (one(params.q) ?? '').trim().slice(0, 80)
  const payload = await getPayload({ config: configPromise })

  let results: React.ReactNode
  // Nothing matched: a typo or the wrong keyboard layout? The results are for the corrected words then
  let corrected: string | null = null
  if (!q) {
    results = (
      <>
        <div className="container py-10 md:py-14" data-section="search-results">
          <div className="flex flex-col items-center rounded-(--radius) bg-muted px-6 py-12 text-center">
            <SearchIcon aria-hidden className="size-7 text-heading" strokeWidth={1.6} />
            <p className="mt-4 text-lg font-bold text-heading">Що ви шукаєте?</p>
            <p className="mt-2 text-muted-foreground">
              Введіть назву продукту, категорію чи бренд або почніть з популярної категорії.
            </p>
          </div>
        </div>
        <PopularNow />
      </>
    )
  } else {
    const plain = async (text: string) => {
      const cats = await matchingCategories(payload, text, 10)
      const where = productWhere(
        text,
        cats.map((c) => c.id),
      )
      const count = (await payload.count({ collection: 'products', overrideAccess: false, where }))
        .totalDocs
      return { cats, where, count }
    }
    let { where: plainWhere, count: plainCount } = await plain(q)
    let searched = q
    if (!plainCount) {
      const guess = await correctQuery(q)
      const again = guess ? await plain(guess) : null
      if (guess && again?.count) {
        ;({ where: plainWhere, count: plainCount } = again)
        searched = guess
        corrected = guess
      }
    }
    // A sentence-like query may wait a few seconds for the AI: show where the results will be meanwhile
    const mayWait = wantsSmartSearch(searched, plainCount) && (await smartSearchOn())
    results = (
      <Suspense fallback={mayWait ? <SmartWait /> : <div className="min-h-[60vh]" />} key={q}>
        <Results
          ip={ipOf({ headers: await headers() })}
          params={params}
          plainCount={plainCount}
          plainWhere={plainWhere}
          q={searched}
        />
      </Suspense>
    )
  }

  // Chips before a search: the search panel's categories (global search-panel)
  const panel = q ? null : await getCachedGlobal('search-panel', 1)()
  const chips = (panel?.categories ?? []).filter((c): c is Category => !!c && typeof c === 'object')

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
            {q ? `Результати для «${corrected ?? q}»` : 'Пошук'}
          </h1>
          {corrected && (
            <p className="mt-2 text-[15px] text-pretty text-muted-foreground">
              За запитом «{q}» нічого не знайшли — показуємо схоже.
            </p>
          )}
          <form action="/search" className="mt-6 flex gap-3 lg:max-w-2xl" role="search">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Пошук товарів</span>
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                autoComplete="off"
                className="h-11 w-full rounded-(--radius) border border-input bg-card pr-4 pl-10 text-[15px] text-heading placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                defaultValue={q}
                key={q}
                name="q"
                placeholder="Знайти продукт"
                type="search"
              />
            </label>
            <button
              className="h-11 shrink-0 rounded-(--btn-radius) bg-heading px-6 text-sm font-medium text-background transition-colors hover:bg-primary hover:text-primary-foreground"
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

      {results}
    </>
  )
}
