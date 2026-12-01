// Shop page (all products, a category via ?category=<slug>, or search via ?q=): light-green title band with
// breadcrumbs and category chips, a toolbar with the product count and sort, a grid of ProductCards
// (2/3/4 columns) and page links (24 per page). Uses the Payload Local API; published products only.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload, type Where } from 'payload'
import React from 'react'

import { SortSelect } from '@/components/layout/search/SortSelect'
import { ProductCard } from '@/components/ProductCard'
import { Button } from '@/components/ui/button'
import { sorting } from '@/lib/constants'
import { pluralUk } from '@/lib/plural'
import { cn } from '@/utilities/cn'

const PER_PAGE = 24

type SearchParams = { [key: string]: string | string[] | undefined }
type Props = { searchParams: Promise<SearchParams> }

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

async function findCategory(slug: string | undefined) {
  if (!slug) return null
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'categories',
    where: { slug: { equals: slug } },
    limit: 1,
    select: { title: true, slug: true },
  })
  return docs[0] ?? null
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams
  const category = await findCategory(one(params.category))
  const q = one(params.q)
  return {
    title: category?.title ?? (q ? `Пошук: ${q}` : 'Усі товари'),
    description: category
      ? `${category.title}: натуральні продукти з доставкою по Україні.`
      : 'Каталог натуральних продуктів для здоров’я, краси й дому.',
  }
}

export default async function ShopPage({ searchParams }: Props) {
  const params = await searchParams
  const q = one(params.q)?.trim()
  const sort = sorting.some((s) => s.slug === one(params.sort)) ? one(params.sort)! : 'title'
  const page = Math.max(1, Number(one(params.page)) || 1)
  const categorySlug = one(params.category)

  const payload = await getPayload({ config: configPromise })
  const [category, { docs: categories }] = await Promise.all([
    findCategory(categorySlug),
    payload.find({
      collection: 'categories',
      pagination: false,
      sort: 'title',
      select: { title: true, slug: true },
    }),
  ])

  const where: Where = {
    and: [
      { _status: { equals: 'published' } },
      ...(q ? [{ or: [{ title: { like: q } }, { description: { like: q } }] }] : []),
      ...(categorySlug ? [{ categories: { contains: category?.id ?? -1 } }] : []),
    ],
  }

  const products = await payload.find({
    collection: 'products',
    draft: false,
    overrideAccess: false,
    depth: 1,
    limit: PER_PAGE,
    page,
    sort,
    where,
    select: {
      title: true,
      slug: true,
      gallery: true,
      categories: true,
      priceInUAH: true,
      enableVariants: true,
      inventory: true,
    },
  })

  const title = category?.title ?? (q ? `Пошук: «${q}»` : 'Усі товари')
  const linkWith = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (typeof v === 'string') next.set(k, v)
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    const qs = next.toString()
    return qs ? `/shop?${qs}` : '/shop'
  }

  const chip = (active: boolean) =>
    cn(
      'inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm whitespace-nowrap transition-colors',
      active
        ? 'border-primary bg-primary text-primary-foreground'
        : 'border-border bg-card text-heading hover:border-primary hover:text-primary',
    )

  return (
    <>
      <section className="bg-secondary">
        <div className="container pt-8 pb-6 md:pt-12 md:pb-8">
          <nav aria-label="Хлібні крихти" className="text-sm text-muted-foreground">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link className="hover:text-heading" href="/">
                  Головна
                </Link>
              </li>
              <li aria-hidden>/</li>
              {category || q ? (
                <>
                  <li>
                    <Link className="hover:text-heading" href="/shop">
                      Магазин
                    </Link>
                  </li>
                  <li aria-hidden>/</li>
                  <li aria-current="page" className="text-heading">
                    {category?.title ?? 'Пошук'}
                  </li>
                </>
              ) : (
                <li aria-current="page" className="text-heading">
                  Магазин
                </li>
              )}
            </ol>
          </nav>
          <h1 className="mt-4 text-3xl leading-[1.1] md:text-5xl md:leading-[1.1]">{title}</h1>

          <nav
            aria-label="Категорії"
            className="-mx-4 mt-6 overflow-x-auto px-4 [scrollbar-width:thin] md:-mx-8 md:px-8"
          >
            <ul className="flex gap-2 pb-1">
              <li>
                <Link
                  className={chip(!categorySlug)}
                  href={linkWith({ category: null, page: null })}
                >
                  Усі
                </Link>
              </li>
              {/* The chosen category goes first so it is always in view; the rest keep alphabetical order. */}
              {[
                ...categories.filter((c) => c.slug === categorySlug),
                ...categories.filter((c) => c.slug !== categorySlug),
              ].map((c) => (
                <li key={c.id}>
                  <Link
                    aria-current={c.slug === categorySlug ? 'page' : undefined}
                    className={chip(c.slug === categorySlug)}
                    href={linkWith({ category: c.slug, page: null })}
                  >
                    {c.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      <div className="container py-8 md:py-10">
        <div className="mb-6 flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            {products.totalDocs} {pluralUk(products.totalDocs, ['товар', 'товари', 'товарів'])}
          </p>
          <SortSelect />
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
          <div className="flex flex-col items-center rounded-[var(--radius)] border bg-card px-6 py-16 text-center">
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
                    href={linkWith({ page: n === 1 ? null : String(n) })}
                  >
                    {n}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </>
  )
}
