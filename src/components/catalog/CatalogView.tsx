// The catalogue view like the theme's templates/collection.json, shown by /shop (all products, search ?q=),
// /catalog/<slug> and /brands/<slug> (a category; params.category = its slug, basePath = the page's own address).
// - Compact page header (./CatalogHeader, no band — the filters and products come right under it): breadcrumbs from
//   lib/categoryTree (Головна / Здоров’я / title; brands under «Бренди»; /shop is just «Головна / Усі товари»), h1, the
//   category's short description, sub-section chips.
// - A category's own layout (Categories.layout, e.g. brand pages): its blocks above the «Товари категорії»
//   marker show above the grid, the rest below; the marker sets the page size and the density toggle. A layout
//   that opens with «Герой з пропозицією» is a landing: the header keeps only the breadcrumbs and the hero's
//   heading is the h1. The grid is #catalog (a hero button can scroll to it). In Next draft mode (the theme editor's
//   preview) a landing's unpublished page-builder draft shows instead (lib/catalog/landingSections.server).
// - The grid: «N товарів», sort («Найвідповідніші» = the category's own order, Categories.productOrder), density toggle, ProductCards (4 / 3 / 2 columns), «Показати ще» (24 at a
//   time by default: ?page=N shows pages 1..N; phones see half of the newest batch until «Показати ще», ./PhoneBatch).
// - Filters (components/filters/ProductFilters, lib/productFilters): a left column on desktop, a bottom sheet on
//   phones — price slider, stock, on sale, rating, brand (not on a brand's own page), form, purpose and
//   features, variant colours / sizes when 2+ products differ by them; counts come from the category's products (a compact list passed to the browser).
// - Under it: the SEO text (the category's own + «Спільні блоки» texts, lib/sharedContent.server) collapsed with
//   «Читати далі», and «Варто знати» on a green band — the category's own questions with the shared FAQ before /
//   after them (FAQPage JSON-LD); a shop with no shared blocks yet shows the theme's questions on plain pages.
// Uses the Payload Local API (published products only), blocks/RenderBlocks and components/layout/search.
import { menuThumbs } from '@/lib/menuThumbs.server'
import configPromise from '@payload-config'
import Link from 'next/link'
import { getPayload, type Where } from 'payload'
import React from 'react'

import { FaqBlock } from '@/blocks/Faq/Component'
import { OfferHeroBlock } from '@/blocks/OfferHero/Component'
import { RenderBlocks } from '@/blocks/RenderBlocks'
import { visibleSections } from '@/utilities/visibleSections'
import { landingSections } from '@/lib/catalog/landingSections.server'
import { SectionIntro } from '@/blocks/shared/SectionIntro'
import { cn } from '@/utilities/cn'
import { Paragraphs } from '@/blocks/shared/Paragraphs'
import { ReadMore } from '@/blocks/shared/ReadMore'
import { CatalogHeader } from '@/components/catalog/CatalogHeader'
import { CatalogResults } from '@/components/layout/search/CatalogResults'
import { LoadMore } from '@/components/layout/search/LoadMore'
import { Eyebrow } from '@/blocks/shared/SectionIntro'
import { BatchItem, PhoneBatchProvider } from '@/components/catalog/PhoneBatch'
import type { FacetProduct } from '@/lib/filters'
import { findSort } from '@/components/layout/search/sortOptions'
import { ProductCard } from '@/themes/active/ProductCard'
import { Button } from '@/components/ui/button'
import { getCategoryTree } from '@/lib/categoryTree'
import { brandLogos } from '@/lib/brandLogos.server'
import { productsWithOptions, variantTypesOf } from '@/lib/variantFacets.server'
import { keptScope, scopeWhere, SERVER_FACETS_FROM } from '@/lib/catalog/scope.server'
import { toFacetCounts, toQuery } from '@/lib/filters'
import { resolveFilterConfig } from '@/lib/filterConfig'
import { activeFilterCount, filtersWhere, readFilters } from '@/lib/productFilters'
import { getCachedGlobal } from '@/utilities/getGlobals'
import type { Category } from '@/payload-types'
import {
  FALLBACK_FAQ,
  mergeFaq,
  sharedForCategory,
  type TextPiece,
} from '@/lib/sharedContent.server'
import { cardPopulate } from '@/components/SearchPanel/query'

const PER_PAGE = 24
const CARD_SIZES =
  '(min-width: 1024px) calc((100vw - 10rem) / 4), (min-width: 768px) 33vw, calc((100vw - 4rem) / 2)'

type SearchParams = { [key: string]: string | string[] | undefined }

/** «Показати ще» stacks at most this many pages on one page (360 cards at 24): at 10k products ?page=40 was 960
 * cards and 8 MB of HTML (scale test 2026-12-09); further on, the filters narrow the choice. */
const MAX_PAGES = 15
export type { SearchParams }
type Block = NonNullable<Category['layout']>[number]

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)
/** Where a big catalogue's filters ask for counts (app/(app)/next/catalog/facets). */
const facetsUrl = (slug: string | undefined, q: string | undefined) => {
  const p = new URLSearchParams()
  if (slug) p.set('in', slug)
  if (q) p.set('q', q)
  return `/next/catalog/facets?${p}`
}

export async function findCategory(slug: string | undefined): Promise<Category | null> {
  if (!slug) return null
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'categories',
    overrideAccess: true,
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 1,
  })
  return docs[0] ?? null
}

export async function CatalogView({
  params,
  basePath,
}: {
  params: SearchParams
  basePath: string
}) {
  const q = one(params.q)?.trim()
  const sort = findSort(one(params.sort))
  const page = Math.max(1, Math.min(MAX_PAGES, Number(one(params.page)) || 1))
  const categorySlug = one(params.category)
  const category = await findCategory(categorySlug)

  // The category's own layout split around the grid marker (no marker: all blocks above the grid).
  // Sections hidden in the theme editor's page builder are left out
  const own = await landingSections(category)
  const layout = visibleSections(own.layout as Block[], own.hidden)
  const markerAt = layout.findIndex((b) => b.blockType === 'catalogGrid')
  const marker =
    markerAt > -1 ? (layout[markerAt] as Extract<Block, { blockType: 'catalogGrid' }>) : null
  const above = markerAt > -1 ? layout.slice(0, markerAt) : layout
  const below = markerAt > -1 ? layout.slice(markerAt + 1) : []
  const perPage = marker?.perPage || PER_PAGE
  const showDensity = marker ? marker.density !== false : true

  const base: Where[] = scopeWhere(categorySlug ? (category?.id ?? null) : undefined, q)

  const payload = await getPayload({ config: configPromise })
  const selection = readFilters(params)
  const tree = await getCategoryTree()
  const brandDocs = tree.brands
  const isBrandPage = !!categorySlug && tree.bySlug.get(categorySlug)?.kind === 'brand'
  const [scope, filterSetup] = await Promise.all([
    // Every product of this category / search as the filters see it (lib/catalog/scope.server), shared for a few
    // seconds with the other visitors and the facets endpoint (~0.4 s to build at 10k products)
    keptScope(payload, categorySlug ? (category?.id ?? null) : undefined, q),
    // The manager's filter setup (Налаштування → Фільтри каталогу)
    getCachedGlobal('catalog-filters', 0)(),
  ])
  const filterOptions = scope.options
  const onSale = scope.onSale
  // A big catalogue counts the filters on the server (/next/catalog/facets): the browser gets counts, not products
  const serverCounts = scope.products.length >= SERVER_FACETS_FROM
  const facetProducts: FacetProduct[] = scope.products
  const logos = await brandLogos(payload)
  const brandOptions = brandDocs.map((b) => ({
    value: b.slug,
    label: b.title,
    image: logos.get(b.slug ?? ''),
  }))
  const filtering = activeFilterCount(selection) > 0
  const brandProductIds = scope.products
    .filter((p) => p.brands.some((b) => selection.brand.includes(b)))
    .map((p) => p.id)
  const where: Where = {
    and: [
      ...base,
      ...filtersWhere(
        selection,
        brandProductIds,
        productsWithOptions(scope.byProduct, selection.opt),
        [...onSale],
      ),
    ],
  }

  const cardSelect = {
    title: true,
    slug: true,
    gallery: true,
    categories: true,
    priceInUAH: true,
    compareAtPriceInUAH: true,
    enableVariants: true,
    inventory: true,
    ratingAvg: true,
    ratingCount: true,
    createdAt: true,
    isNew: true,
  } as const
  // «Найвідповідніші» in a category with its own order (Categories.productOrder): those products first, in that
  // order, then the rest in the catalogue's order
  const manual =
    !sort.value && category?.productOrder?.length
      ? category.productOrder.map((p) => (typeof p === 'object' ? p.id : p))
      : null
  // The id goes the same way as the sort, so SQLite reads the sort's index (its rows end with the id) in one pass
  const tieBreak = sort.sort.startsWith('-') ? '-id' : 'id'
  let products: { docs: Awaited<ReturnType<typeof findCards>>; totalDocs: number }
  async function findCards(ids: number[]) {
    const { docs } = await payload.find({
      collection: 'products',
      draft: false,
      overrideAccess: false,
      depth: 1,
      pagination: false,
      where: { id: { in: ids } },
      select: cardSelect,
      populate: cardPopulate,
    })
    return ids
      .map((id) => docs.find((d) => d.id === id))
      .filter((d): d is NonNullable<typeof d> => !!d)
  }
  if (manual) {
    const { docs: all } = await payload.find({
      collection: 'products',
      draft: false,
      overrideAccess: false,
      depth: 0,
      pagination: false,
      where,
      sort: [sort.sort, tieBreak],
      select: { title: true },
    })
    const rank = new Map(manual.map((id, i) => [id, i]))
    const ids = all.map((d) => d.id).sort((x, y) => (rank.get(x) ?? 1e6) - (rank.get(y) ?? 1e6))
    products = { docs: await findCards(ids.slice(0, perPage * page)), totalDocs: ids.length }
  } else {
    const r = await payload.find({
      collection: 'products',
      draft: false,
      overrideAccess: false,
      depth: 1,
      limit: perPage * page,
      page: 1,
      sort: [sort.sort, tieBreak],
      where,
      select: cardSelect,
      populate: cardPopulate,
    })
    products = { docs: r.docs, totalDocs: r.totalDocs }
  }

  const title = category?.title ?? (q ? `Пошук: «${q}»` : 'Усі товари')
  const linkWith = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) {
      // The category is in the path (/catalog/<slug>, /brands/<slug>), not the query
      if (k === 'category') continue
      if (typeof v === 'string') next.set(k, v)
      else if (Array.isArray(v)) for (const x of v) next.append(k, x)
    }
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    const qs = next.toString()
    return qs ? `${basePath}?${qs}` : basePath
  }

  const total = products.totalDocs
  const shown = products.docs.length
  // Phones: the newest batch shows its first half until «Показати ще» (./PhoneBatch)
  const phoneFrom = perPage * (page - 1) + Math.ceil(perPage / 2)
  const phoneLater = Math.max(0, shown - phoneFrom)
  const ownLayout = layout.length > 0
  // Own FAQ / SEO text + «Спільні блоки» for this category (before / after the own ones); a shop without any
  // shared blocks yet keeps the theme's FAQ on plain category pages
  const shared = category ? await sharedForCategory(category) : null
  const ownFaq = category?.faq ?? []
  const faq = shared ? mergeFaq(ownFaq, shared) : []
  if (shared && !shared.any && !faq.length && !ownLayout) faq.push(...FALLBACK_FAQ)
  const texts: TextPiece[] = [
    ...(shared?.textBefore ?? []),
    ...(category?.seoText ? [{ id: 'own', text: category.seoText }] : []),
    ...(shared?.textAfter ?? []),
  ]
  const faqJsonLd = faq.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faq.map((q) => ({
          '@type': 'Question',
          name: q.question,
          acceptedAnswer: { '@type': 'Answer', text: q.answer },
        })),
      }
    : null

  // A landing: the first block is the offer hero (its heading is the h1; the header keeps the breadcrumbs only)
  const hero = above[0]?.blockType === 'offerHero' ? above[0] : null
  const aboveRest = hero ? above.slice(1) : above

  // The sub-sections' photos (the mega menu's, cached)
  const thumbs = category && !q ? await menuThumbs() : {}

  return (
    <>
      <div className="sec sec--flush" data-section="page-header">
        <CatalogHeader
          chips={
            category && !q
              ? tree
                  .subnav(category.slug ?? '')
                  .map((c) => ({ ...c, image: thumbs[c.url]?.src ?? null }))
              : null
          }
          crumbs={
            q && !category
              ? [{ label: 'Усі товари', href: '/shop' }]
              : category
                ? tree.crumbs(category.slug ?? '').filter((c) => c.href !== '/categories')
                : []
          }
          compact={!!hero}
          heading={title}
          text={category?.description}
        />
      </div>

      {hero && (
        // Right under the breadcrumbs: a small gap, not a whole section gap (an empty band sat there)
        <div className="sec pt-4! md:pt-6!" data-section="offerHero">
          <OfferHeroBlock {...hero} asH1 />
        </div>
      )}
      {aboveRest.length > 0 && <RenderBlocks blocks={aboveRest} />}

      {/* A small gap under the header band (no full section gap) unless the category's own blocks stand between */}
      <div
        className={cn(above.length ? 'sec' : 'sec pt-0! lg:pt-8!', 'scroll-mt-6')}
        data-section="catalog"
        id="catalog"
      >
        <div className="container">
          {marker?.heading && (
            <SectionIntro className="mb-8 md:mb-10" heading={marker.heading} text={marker.text} />
          )}
          {scope.products.length > 0 ? (
            <PhoneBatchProvider later={phoneLater} page={page}>
              <CatalogResults
                plain={marker?.filters === false}
                filters={{
                  ...(serverCounts
                    ? {
                        counts: toFacetCounts(facetProducts, selection),
                        countsFor: toQuery(new URLSearchParams(), selection),
                        countsUrl: facetsUrl(categorySlug, q),
                      }
                    : { products: facetProducts }),
                  brands: brandOptions,
                  hideBrand: isBrandPage,
                  config: resolveFilterConfig(filterSetup, variantTypesOf(filterOptions)),
                  variantOptions: filterOptions,
                }}
                total={total}
                more={
                  shown < total || phoneLater > 0 ? (
                    <LoadMore
                      key="more"
                      capped={shown < total && page >= MAX_PAGES}
                      href={
                        shown < total && page < MAX_PAGES
                          ? linkWith({ page: String(page + 1) })
                          : null
                      }
                      perPage={perPage}
                      shown={shown}
                      total={total}
                    />
                  ) : null
                }
                showDensity={showDensity}
              >
                {/* One keyed list (cards + the empty cell): a server-made mix of a list and a lone element
                    trips React's key check when the page re-renders */}
                {[
                  ...products.docs.map((product, i) => (
                    <BatchItem key={product.id} later={i >= phoneFrom}>
                      <ProductCard priority={i < 4} product={product} sizes={CARD_SIZES} />
                    </BatchItem>
                  )),
                  shown === 0 && filtering && (
                    <li
                      key="empty"
                      className="col-span-full flex flex-col items-center rounded-lg border border-dashed px-6 py-16 text-center"
                    >
                      <p className="text-lg font-semibold text-heading">
                        За цими фільтрами товарів немає
                      </p>
                      <p className="mt-2 text-muted-foreground">
                        Приберіть частину фільтрів або почніть спочатку.
                      </p>
                      <Button asChild className="mt-6" variant="outline">
                        <Link href={basePath}>Очистити фільтри</Link>
                      </Button>
                    </li>
                  ),
                ]}
              </CatalogResults>
            </PhoneBatchProvider>
          ) : (
            <div className="flex flex-col items-center rounded-lg border border-dashed px-6 py-16 text-center">
              <p className="text-lg font-semibold text-heading">
                {q ? `За запитом «${q}» нічого не знайдено` : 'У цій категорії поки немає товарів'}
              </p>
              <p className="mt-2 text-muted-foreground">
                Спробуйте інший запит або перегляньте весь каталог.
              </p>
              <Button asChild className="mt-6">
                <Link href="/shop">Усі товари</Link>
              </Button>
            </div>
          )}
        </div>
      </div>

      {below.length > 0 && <RenderBlocks blocks={below} />}

      {texts.length > 0 && (
        <div className="sec" data-section="seo">
          <div className="container">
            <div className="grid gap-5 border-t pt-10 md:pt-14 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-4">
                <Eyebrow>{isBrandPage ? 'Про бренд' : 'Про розділ'}</Eyebrow>
                <h2 className="mt-2 text-2xl leading-tight font-semibold tracking-tight text-heading text-balance md:text-[28px]">
                  {title}
                </h2>
              </div>
              <div className="lg:col-span-8">
                <ReadMore height={210}>
                  <div className="space-y-5">
                    {texts.map((t) => (
                      <div key={t.id}>
                        {t.heading && (
                          <h3 className="mb-2 text-base font-semibold text-heading">{t.heading}</h3>
                        )}
                        <Paragraphs
                          className="space-y-2 text-[15px] leading-6 text-muted-foreground [&_h3]:pt-4 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-heading"
                          text={t.text}
                        />
                      </div>
                    ))}
                  </div>
                </ReadMore>
              </div>
            </div>
          </div>
        </div>
      )}

      {faq.length > 0 && (
        <div className="sec sec--card bg-secondary" data-section="faq">
          {faqJsonLd && (
            <script
              dangerouslySetInnerHTML={{
                __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c'),
              }}
              type="application/ld+json"
            />
          )}
          <FaqBlock
            background="card"
            blockType="faq"
            buttonLabel="Контакти"
            buttonUrl="/contact"
            eyebrow="FAQ"
            heading="Варто знати"
            layout="split"
            openFirst
            questions={faq.map((f, i) => ({
              id: f.id ?? String(i),
              question: f.question,
              answer: f.answer,
            }))}
            text="Відповіді на запитання, які ставлять найчастіше."
          />
        </div>
      )}
    </>
  )
}
