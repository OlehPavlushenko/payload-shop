// Shop / category page like the theme's templates/collection.json: all products, a category via
// ?category=<slug>, or search via ?q=.
// - Page header band: breadcrumbs (Головна / Категорії / title), h1, the category's short description.
// - A category's own layout (Categories.layout, e.g. brand pages): its blocks above the «Товари категорії»
//   marker show above the grid, the rest below; the marker sets the page size and the density toggle.
// - The grid: «N товарів», sort, density toggle, ProductCards (4 / 3 / 2 columns), «Завантажити ще» (16 at a
//   time: ?page=N shows pages 1..N).
// - Filters (components/layout/search/CatalogFilters, lib/productFilters): a drawer with price, stock, brand
//   (not on a brand's own page), form, purpose and features; counts come from the category's products.
// - Under it (categories without their own layout): the SEO text collapsed with «Читати далі» and «Варто
//   знати» (the category's FAQ, else the theme's default questions) on a green band.
// Uses the Payload Local API (published products only), blocks/RenderBlocks and components/layout/search.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload, type Where } from 'payload'
import React from 'react'

import { FaqBlock } from '@/blocks/Faq/Component'
import { PageHeaderBand } from '@/blocks/PageHeader/Component'
import { RenderBlocks } from '@/blocks/RenderBlocks'
import { Paragraphs } from '@/blocks/shared/Paragraphs'
import { ReadMore } from '@/blocks/shared/ReadMore'
import { CatalogResults } from '@/components/layout/search/CatalogResults'
import { LoadMore } from '@/components/layout/search/LoadMore'
import { CatalogFilters, type FacetProduct } from '@/components/layout/search/CatalogFilters'
import { findSort } from '@/components/layout/search/sortOptions'
import { ProductCard } from '@/components/ProductCard'
import { Button } from '@/components/ui/button'
import { pluralUk } from '@/lib/plural'
import { activeFilterCount, BRAND_CATEGORIES, filtersWhere, readFilters } from '@/lib/productFilters'
import type { Category } from '@/payload-types'

const PER_PAGE = 16
const CARD_SIZES = '(min-width: 1024px) calc((100vw - 10rem) / 4), (min-width: 768px) 33vw, calc((100vw - 4rem) / 2)'

// The theme's collection FAQ (templates/collection.json), for categories without questions of their own.
const DEFAULT_FAQ = [
  {
    question: 'Як обрати програму?',
    answer: 'Напишіть нам: консультант підбере продукти під вашу мету — детокс, імунітет, вага чи догляд.',
  },
  {
    question: 'Скільки триває доставка?',
    answer: 'Зазвичай 1–3 робочі дні по Україні. Після відправлення надішлемо SMS з номером ТТН.',
  },
  { question: 'Чи можна повернути товар?', answer: 'Так, протягом 14 днів, якщо товар не використовувався.' },
]

type SearchParams = { [key: string]: string | string[] | undefined }
type Props = { searchParams: Promise<SearchParams> }
type Block = NonNullable<Category['layout']>[number]

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

async function findCategory(slug: string | undefined): Promise<Category | null> {
  if (!slug) return null
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'categories',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 1,
  })
  return docs[0] ?? null
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams
  const category = await findCategory(one(params.category))
  const q = one(params.q)
  return {
    title: category?.title ?? (q ? `Пошук: ${q}` : 'Товари'),
    description:
      category?.description ||
      (category
        ? `${category.title}: натуральні продукти з доставкою по Україні.`
        : 'Каталог натуральних продуктів для здоров’я, краси й дому.'),
  }
}

export default async function ShopPage({ searchParams }: Props) {
  const params = await searchParams
  const q = one(params.q)?.trim()
  const sort = findSort(one(params.sort))
  const page = Math.max(1, Math.min(50, Number(one(params.page)) || 1))
  const categorySlug = one(params.category)
  const category = await findCategory(categorySlug)

  // The category's own layout split around the grid marker (no marker: all blocks above the grid).
  const layout = (category?.layout ?? []) as Block[]
  const markerAt = layout.findIndex((b) => b.blockType === 'catalogGrid')
  const marker = markerAt > -1 ? (layout[markerAt] as Extract<Block, { blockType: 'catalogGrid' }>) : null
  const above = markerAt > -1 ? layout.slice(0, markerAt) : layout
  const below = markerAt > -1 ? layout.slice(markerAt + 1) : []
  const perPage = marker?.perPage || PER_PAGE
  const showDensity = marker ? marker.density !== false : true

  const base: Where[] = [
    { _status: { equals: 'published' } },
    ...(q ? [{ or: [{ title: { like: q } }, { description: { like: q } }] }] : []),
    ...(categorySlug ? [{ categories: { contains: category?.id ?? -1 } }] : []),
  ]

  const payload = await getPayload({ config: configPromise })
  const selection = readFilters(params)
  const isBrandPage = !!categorySlug && BRAND_CATEGORIES.includes(categorySlug)
  const [{ docs: brandDocs }, { docs: scope }] = await Promise.all([
    payload.find({
      collection: 'categories',
      where: { slug: { in: BRAND_CATEGORIES } },
      pagination: false,
      select: { title: true, slug: true },
    }),
    // Every product of this category / search, for the filter counts and the price range.
    payload.find({
      collection: 'products',
      draft: false,
      overrideAccess: false,
      depth: 0,
      pagination: false,
      where: { and: base },
      select: { form: true, purpose: true, features: true, categories: true, priceInUAH: true, enableVariants: true, inventory: true },
    }),
  ])
  const brandIds = Object.fromEntries(brandDocs.map((b) => [b.slug, b.id]))
  const brandSlugById = new Map(brandDocs.map((b) => [b.id, b.slug ?? '']))
  const facetProducts: FacetProduct[] = scope.map((p) => ({
    form: p.form ?? null,
    purpose: (p.purpose ?? []) as string[],
    features: (p.features ?? []) as string[],
    brands: (p.categories ?? [])
      .map((c) => brandSlugById.get(typeof c === 'object' ? c.id : c))
      .filter((b): b is string => !!b),
    price: p.priceInUAH != null ? Math.round(p.priceInUAH / 100) : null,
    available: !!p.enableVariants || (p.inventory ?? 0) > 0,
  }))
  const brandOptions = BRAND_CATEGORIES.flatMap((slug) => {
    const b = brandDocs.find((d) => d.slug === slug)
    return b ? [{ value: slug, label: b.title }] : []
  })
  const filtering = activeFilterCount(selection) > 0
  const where: Where = { and: [...base, ...filtersWhere(selection, brandIds)] }

  const products = await payload.find({
    collection: 'products',
    draft: false,
    overrideAccess: false,
    depth: 1,
    limit: perPage * page,
    page: 1,
    sort: [sort.sort, 'id'],
    where,
    select: {
      title: true,
      slug: true,
      gallery: true,
      categories: true,
      priceInUAH: true,
      compareAtPriceInUAH: true,
      enableVariants: true,
      inventory: true,
    },
  })

  const title = category?.title ?? (q ? `Пошук: «${q}»` : 'Товари')
  const linkWith = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) {
      if (typeof v === 'string') next.set(k, v)
      else if (Array.isArray(v)) for (const x of v) next.append(k, x)
    }
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    const qs = next.toString()
    return qs ? `/shop?${qs}` : '/shop'
  }

  const total = products.totalDocs
  const shown = products.docs.length
  const ownLayout = layout.length > 0
  const faq = category?.faq?.length ? category.faq : ownLayout ? [] : DEFAULT_FAQ

  return (
    <>
      <div className="sec sec--flush" data-section="page-header">
        <PageHeaderBand
          crumbs={q && !category ? [{ label: 'Товари', href: '/shop' }] : [{ label: 'Категорії', href: '/categories' }]}
          heading={title}
          text={category?.description}
        />
      </div>

      {above.length > 0 && <RenderBlocks blocks={above} />}

      <div className="sec" data-section="catalog">
        <div className="container">
          {scope.length > 0 ? (
            <CatalogResults
              filters={<CatalogFilters brands={brandOptions} hideBrand={isBrandPage} products={facetProducts} />}
              countLabel={`${total} ${pluralUk(total, ['товар', 'товари', 'товарів'])}`}
              more={
                shown < total ? (
                  <LoadMore href={linkWith({ page: String(page + 1) })} shown={shown} total={total} />
                ) : null
              }
              showDensity={showDensity}
            >
              {products.docs.map((product, i) => (
                <li key={product.id}>
                  <ProductCard priority={i < 4} product={product} sizes={CARD_SIZES} />
                </li>
              ))}
              {shown === 0 && filtering && (
                <li className="col-span-full flex flex-col items-center rounded-[var(--radius)] border border-dashed px-6 py-16 text-center">
                  <p className="text-lg font-semibold text-heading">За цими фільтрами товарів немає</p>
                  <p className="mt-2 text-muted-foreground">Приберіть частину фільтрів або почніть спочатку.</p>
                  <Button asChild className="mt-6" variant="outline">
                    <Link href={categorySlug ? `/shop?category=${categorySlug}` : '/shop'}>Очистити фільтри</Link>
                  </Button>
                </li>
              )}
            </CatalogResults>
          ) : (
            <div className="flex flex-col items-center rounded-[var(--radius)] border border-dashed px-6 py-16 text-center">
              <p className="text-lg font-semibold text-heading">
                {q ? `За запитом «${q}» нічого не знайдено` : 'У цій категорії поки немає товарів'}
              </p>
              <p className="mt-2 text-muted-foreground">Спробуйте інший запит або перегляньте весь каталог.</p>
              <Button asChild className="mt-6">
                <Link href="/shop">Усі товари</Link>
              </Button>
            </div>
          )}
        </div>
      </div>

      {below.length > 0 && <RenderBlocks blocks={below} />}

      {category?.seoText && (
        <div className="sec" data-section="seo">
          <div className="container">
            <div className="mx-auto max-w-[72ch] text-center">
              <ReadMore center>
                <Paragraphs className="space-y-3 text-sm leading-5 text-muted-foreground" text={category.seoText} />
              </ReadMore>
            </div>
          </div>
        </div>
      )}

      {faq.length > 0 && (
        <div className="sec sec--band bg-secondary" data-section="faq">
          <FaqBlock
            blockType="faq"
            buttonLabel="Контакти"
            buttonUrl="/contact"
            eyebrow="FAQ"
            heading="Варто знати"
            layout="split"
            openFirst
            questions={faq.map((f, i) => ({ id: String(i), question: f.question, answer: f.answer }))}
            text="Відповіді на запитання, які ставлять найчастіше."
          />
        </div>
      )}
    </>
  )
}
