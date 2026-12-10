// The inside of the search panel, shared by the desktop dropdown and the phone top sheet (components/Search).
// - Empty query: «Ви шукали» (recent searches, ./recent, with «Очистити») and «Часто шукають» chips on top, then
//   categories and quick links on the left and «Часто купують» on the right. The phone sheet (compact) shows the
//   categories as a row of round photos (menu pictures, `thumbs`) and the quick links as chips.
// - Typed query: suggestion chips, matching categories, found products and «Показати всі результати (N)», or a
//   not-found line with the popular terms. A query with a typo shows the corrected one's results under «Показуємо
//   результати для «…»» (live.corrected). A sentence-like query (live.smart) gets «✨ Підібрати за змістом запиту»
//   instead: the /search page then asks the AI (lib/ai/search.server).
// Products are compact rows (photo, title with the typed words in bold, price) in two columns — everything
// visible at once, no sideways track. Skeleton rows (the links column too) keep the height while data loads. Uses PriceTag and
// next/image; data from useSearchData.
'use client'

import { ArrowRight, History, SearchIcon, Sparkles } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import type { ProductCardData } from '@/components/ProductCard'
import type { MenuThumb } from '@/lib/menuThumbs.server'
import { PriceTag } from '@/components/product/PriceTag'
import type { Media } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import { clearRecentSearches, searchHref, useRecentSearches } from './recent'
import type { SearchLive, SearchStart } from './useSearchData'

export { searchHref }

const eyebrow = 'mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase'
const linkClass =
  'flex min-h-8 items-center gap-2.5 py-1 text-[15px] text-heading transition-colors hover:text-primary'

function Group({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className={eyebrow}>{heading}</h2>
      <ul>{children}</ul>
    </section>
  )
}

const escapeRe = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// The typed words in a title, in bold (case-insensitive; the separate words of the query)
function Highlight({ text, query }: { text: string; query?: string }) {
  const words = (query ?? '')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1)
  if (!words.length) return <span>{text}</span>
  const re = new RegExp(`(${words.map(escapeRe).join('|')})`, 'gi')
  // One span: inside a flex link the pieces must not become separate flex items
  return (
    <span>
      {text.split(re).map((part, i) =>
        i % 2 ? (
          <mark className="bg-transparent font-semibold text-primary" key={i}>
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </span>
  )
}

// One product as a compact row: photo, title, price
function ProductLine({ product, query }: { product: ProductCardData; query?: string }) {
  const img = product.gallery?.[0]?.image
  const media = img && typeof img === 'object' ? (img as Media) : null
  const compareAt = product.enableVariants ? null : product.compareAtPriceInUAH
  return (
    <li>
      <Link
        className="group flex items-center gap-3 rounded-[calc(var(--radius)*0.8)] p-2 transition-colors hover:bg-muted focus-visible:bg-muted"
        href={`/products/${product.slug}`}
      >
        <span className="relative size-14 shrink-0 overflow-hidden rounded-[calc(var(--radius)*0.6)] bg-muted">
          {media?.url && (
            <Image
              alt={media.alt ?? ''}
              className="object-cover"
              fill
              sizes="56px"
              src={media.url}
            />
          )}
        </span>
        <span className="grid min-w-0 gap-0.5">
          <span className="line-clamp-2 text-sm leading-5 font-medium text-heading group-hover:text-primary">
            <Highlight query={query} text={product.title} />
          </span>
          <PriceTag
            compareAt={compareAt}
            prefix={product.enableVariants ? 'від' : undefined}
            price={product.priceInUAH}
            size="sm"
          />
        </span>
      </Link>
    </li>
  )
}

function ProductList({
  heading,
  products,
  href,
  hrefLabel,
  query,
}: {
  heading: string
  products: ProductCardData[]
  href?: string
  hrefLabel?: string
  query?: string
}) {
  return (
    <section aria-label={heading}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className={cn(eyebrow, 'mb-0')}>{heading}</h2>
        {href && (
          <Link
            className="inline-flex items-center gap-1 text-sm text-heading hover:text-primary"
            href={href}
          >
            {hrefLabel ?? 'Усі'}
            <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        )}
      </div>
      <ul className="-mx-2 grid gap-x-3 sm:grid-cols-2">
        {products.map((p) => (
          <ProductLine key={p.id} product={p} query={query} />
        ))}
      </ul>
    </section>
  )
}

// Popular terms, suggestions or recent searches as chips
function Chips({ heading, items, recent }: { heading: string; items: string[]; recent?: boolean }) {
  const Icon = recent ? History : SearchIcon
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className={cn(eyebrow, 'mb-0')}>{heading}</h2>
        {recent && (
          <button
            className="text-sm text-muted-foreground underline-offset-4 hover:text-heading hover:underline"
            onClick={clearRecentSearches}
            type="button"
          >
            Очистити
          </button>
        )}
      </div>
      <ul className="flex flex-wrap gap-2">
        {items.map((t) => (
          <li key={t}>
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-card px-3.5 text-sm text-heading transition-colors hover:border-primary hover:text-primary"
              href={searchHref(t)}
            >
              <Icon aria-hidden className="size-3.5 text-muted-foreground" />
              {t}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Placeholder rows with the list's height, so the panel doesn't grow when they arrive.
function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-hidden>
      <div className="mb-3 h-4 w-28 rounded bg-muted" />
      <div className="grid gap-x-3 sm:grid-cols-2">
        {Array.from({ length: rows }, (_, i) => (
          <div className="flex items-center gap-3 py-2" key={i}>
            <div className="size-14 shrink-0 rounded-[calc(var(--radius)*0.6)] bg-muted" />
            <div className="grid flex-1 gap-2">
              <div className="h-3.5 w-4/5 rounded bg-muted" />
              <div className="h-3.5 w-1/3 rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// Placeholder for the left column (categories + quick links) while the start data loads.
function LinksSkeleton({ compact }: { compact?: boolean }) {
  return (
    <div aria-hidden className={cn('grid content-start gap-7', compact && 'grid-cols-2 gap-x-6')}>
      {[6, 3].map((rows, g) => (
        <div key={g}>
          <div className="mb-3 h-4 w-24 rounded bg-muted" />
          <div className="grid gap-3.5 py-1">
            {Array.from({ length: rows }, (_, i) => (
              <div
                className="h-3.5 rounded bg-muted"
                key={i}
                style={{ width: `${[72, 58, 84, 64, 76, 52][i % 6]}%` }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

type Props = {
  query: string
  terms: string[]
  start: SearchStart | null
  live: SearchLive | null
  loading: boolean
  /** Phone sheet: one column, categories as round photos, quick links as chips. */
  compact?: boolean
  /** Category pictures by path (lib/menuThumbs.server), for the phone's category row. */
  thumbs?: Record<string, MenuThumb>
}

// The phone sheet's categories: a row of round photos with the name under, scrolling sideways
function CategoryRow({
  heading,
  items,
  thumbs,
}: {
  heading: string
  items: { id: number; title: string; href: string }[]
  thumbs: Record<string, MenuThumb>
}) {
  return (
    <section>
      <h2 className={eyebrow}>{heading}</h2>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
        {items.map((c) => {
          const t = thumbs[c.href.split('?')[0]]
          return (
            <li className="w-18 shrink-0 snap-start" key={c.id}>
              <Link className="group grid justify-items-center gap-1.5 text-center" href={c.href}>
                <span
                  className={cn(
                    'relative grid size-16 place-items-center overflow-hidden rounded-full text-lg font-semibold text-primary',
                    t?.contain ? 'border bg-white' : 'bg-secondary',
                  )}
                >
                  {t ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt=""
                      className={cn(
                        'absolute inset-0 size-full',
                        t.contain ? 'object-contain p-2' : 'object-cover',
                      )}
                      loading="lazy"
                      src={sizedImage(t.src, 128)}
                    />
                  ) : (
                    c.title.slice(0, 1)
                  )}
                </span>
                <span className="line-clamp-2 text-xs leading-tight text-heading">{c.title}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** «Показати всі результати (N)», or «✨ Підібрати за змістом запиту» when /search will ask the AI. */
function AllResultsLink({ live }: { live: SearchLive }) {
  return (
    <Link
      className="flex h-11 items-center justify-center gap-2 rounded-(--btn-radius) bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
      href={searchHref(live.corrected || live.q)}
    >
      {live.smart ? (
        <>
          <Sparkles aria-hidden className="size-4" />
          Підібрати за змістом запиту
        </>
      ) : (
        <>Показати всі результати ({live.total})</>
      )}
      <ArrowRight aria-hidden className="size-4" />
    </Link>
  )
}

export function PanelBody({ query, terms, start, live, loading, compact, thumbs = {} }: Props) {
  const recent = useRecentSearches()
  const q = query.trim()
  const layout = compact ? 'grid gap-7' : 'grid gap-7 md:grid-cols-[190px_minmax(0,1fr)] md:gap-8'
  const categoryHref = (c: { slug?: string | null; href?: string }) =>
    c.href ?? `/catalog/${c.slug}`

  if (!q) {
    return (
      // minmax(0,1fr): the sideways category row must not widen the column past the screen
      <div className="grid grid-cols-[minmax(0,1fr)] gap-7">
        {recent.length > 0 && <Chips heading="Ви шукали" items={recent} recent />}
        {terms.length > 0 && <Chips heading="Часто шукають" items={terms} />}
        {compact && start && !!start.categories.length && (
          <CategoryRow
            heading={start.categoriesHeading}
            items={start.categories.map((c) => ({
              id: c.id,
              title: c.title,
              href: categoryHref(c),
            }))}
            thumbs={thumbs}
          />
        )}
        {compact && start && !!start.quickLinks.length && (
          <section>
            <h2 className={eyebrow}>Швидкі посилання</h2>
            <ul className="flex flex-wrap gap-2">
              {start.quickLinks.map((l) => (
                <li key={l.url}>
                  <Link
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-secondary px-3.5 text-sm font-medium text-heading transition-colors hover:text-primary"
                    href={l.url}
                  >
                    {l.label}
                    <ArrowRight aria-hidden className="size-3.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className={layout}>
          {compact && start ? null : start ? (
            <div className={cn('grid content-start gap-7', compact && 'grid-cols-2 gap-x-6')}>
              {!!start.categories.length && (
                <Group heading={start.categoriesHeading}>
                  {start.categories.map((c) => (
                    <li key={c.id}>
                      <Link className={linkClass} href={categoryHref(c)}>
                        {c.title}
                      </Link>
                    </li>
                  ))}
                </Group>
              )}
              {!!start.quickLinks.length && (
                <Group heading="Швидкі посилання">
                  {start.quickLinks.map((l) => (
                    <li key={l.url}>
                      <Link className={linkClass} href={l.url}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </Group>
              )}
            </div>
          ) : (
            <LinksSkeleton compact={compact} />
          )}
          <div className="min-w-0">
            {start ? (
              start.products.length > 0 && (
                <ProductList
                  heading={start.productsHeading}
                  href={start.productsHref}
                  hrefLabel="Дивитися всі"
                  products={start.products}
                />
              )
            ) : (
              <ListSkeleton />
            )}
          </div>
        </div>
      </div>
    )
  }

  // Typed, first results still on their way.
  if (!live) {
    return (
      <div aria-busy="true">
        <ListSkeleton rows={4} />
      </div>
    )
  }

  const found = live.products.length > 0
  // A typo or the wrong keyboard layout: the results are for the corrected words, bold where they match
  const shown = live.corrected || q
  return (
    <div
      className={cn('grid gap-6 transition-opacity', loading && 'opacity-60')}
      aria-busy={loading}
    >
      {live.corrected && (
        <p className="-mb-2 text-[15px] text-pretty text-muted-foreground">
          Показуємо результати для{' '}
          <span className="font-semibold text-heading">«{live.corrected}»</span>
        </p>
      )}
      {live.suggestions.length > 0 && (
        <Chips heading="Можливо, ви шукаєте" items={live.suggestions} />
      )}
      <div className={live.categories.length ? layout : 'grid'}>
        {live.categories.length > 0 && (
          <Group heading="Категорії">
            {live.categories.map((c) => (
              <li key={c.id}>
                <Link className={linkClass} href={categoryHref(c)}>
                  <Highlight query={shown} text={c.title} />
                </Link>
              </li>
            ))}
          </Group>
        )}
        <div className="min-w-0">
          {found ? (
            <ProductList
              heading={`Товари · ${live.total}`}
              products={live.products.slice(0, 8)}
              query={shown}
            />
          ) : (
            <div className="grid gap-5">
              <p className="text-[15px] text-pretty text-heading">
                {live.smart
                  ? `За назвою нічого не знайшли за запитом «${live.q}» — підберемо товари за змістом.`
                  : `Нічого не знайшли за запитом «${live.q}». Перевірте написання або спробуйте інше слово.`}
              </p>
              {live.smart && <AllResultsLink live={live} />}
              {terms.length > 0 && <Chips heading="Часто шукають" items={terms} />}
            </div>
          )}
        </div>
      </div>
      {found && <AllResultsLink live={live} />}
    </div>
  )
}
