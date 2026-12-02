// The inside of the search panel, shared by the desktop dropdown and the phone top sheet
// (components/Search). Two columns like the theme's search panel: links on the left, products on the right.
// - Empty query: «Часто шукають» (Header global terms), «Швидкі посилання», «Категорії», «Часто купують» products.
// - Typed query: «Підказки», matching «Категорії», «Товари» and «Усі результати для «…»», or a not-found line.
// Product rows are horizontal scroll tracks of ProductCards with prev/next buttons. Uses useSearchData.
'use client'

import { ArrowLeft, ArrowRight, SearchIcon } from 'lucide-react'
import Link from 'next/link'
import React, { useRef } from 'react'

import { ProductCard, type ProductCardData } from '@/components/ProductCard'
import { cn } from '@/utilities/cn'

import type { SearchLive, SearchStart } from './useSearchData'

export const searchHref = (q: string) => `/search?q=${encodeURIComponent(q)}`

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

function ProductRow({
  heading,
  products,
  href,
}: {
  heading: string
  products: ProductCardData[]
  href?: string
}) {
  const track = useRef<HTMLUListElement>(null)
  const scroll = (dir: number) =>
    track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <section aria-label={heading}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className={cn(eyebrow, 'mb-0')}>
          {href ? (
            <Link className="hover:text-primary" href={href}>
              {heading}
            </Link>
          ) : (
            heading
          )}
        </h2>
        {products.length > 2 && (
          <div className="flex gap-2">
            {[-1, 1].map((dir) => (
              <button
                key={dir}
                aria-label={dir < 0 ? 'Назад' : 'Далі'}
                className="flex size-8 items-center justify-center rounded-full border bg-card text-heading transition-colors hover:border-primary hover:text-primary"
                onClick={() => scroll(dir)}
                type="button"
              >
                {dir < 0 ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
              </button>
            ))}
          </div>
        )}
      </div>
      <ul
        ref={track}
        className="-mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2 [scrollbar-width:none]"
      >
        {products.map((p) => (
          <li key={p.id} className="w-[150px] shrink-0 snap-start md:w-[160px]">
            <ProductCard product={p} sizes="160px" />
          </li>
        ))}
      </ul>
    </section>
  )
}

// Placeholder cards with the products row's height, so the panel doesn't grow when they arrive.
function RowSkeleton() {
  return (
    <div aria-hidden>
      <div className="mb-3 h-8 w-32 rounded bg-muted" />
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="w-[150px] shrink-0 md:w-[160px]">
            <div className="aspect-square rounded-[var(--radius)] bg-muted" />
            <div className="mt-3 h-4 w-4/5 rounded bg-muted" />
            <div className="mt-2 h-4 w-1/2 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  )
}

type Props = {
  query: string
  terms: string[]
  start: SearchStart | null
  live: SearchLive | null
  loading: boolean
  /** Phone sheet: terms and quick links side by side, then the rest. */
  compact?: boolean
}

export function PanelBody({ query, terms, start, live, loading, compact }: Props) {
  const q = query.trim()
  const layout = compact
    ? 'grid gap-8'
    : 'grid gap-8 md:grid-cols-[minmax(180px,220px)_minmax(0,1fr)] md:gap-10'

  if (!q) {
    return (
      <div className={layout}>
        <div className={cn('grid content-start gap-8', compact && 'grid-cols-2 gap-x-6')}>
          {terms.length > 0 && (
            <Group heading="Часто шукають">
              {terms.map((t) => (
                <li key={t}>
                  <Link className={linkClass} href={searchHref(t)}>
                    <SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    {t}
                  </Link>
                </li>
              ))}
            </Group>
          )}
          {!!start?.quickLinks.length && (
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
          {!!start?.categories.length && (
            <Group heading={start.categoriesHeading}>
              {start.categories.map((c) => (
                <li key={c.id}>
                  <Link className={linkClass} href={(c as { href?: string }).href ?? `/catalog/${c.slug}`}>
                    {c.title}
                  </Link>
                </li>
              ))}
            </Group>
          )}
        </div>
        <div className="min-w-0">
          {start ? (
            start.products.length > 0 && (
              <ProductRow
                heading={start.productsHeading}
                href={start.productsHref}
                products={start.products}
              />
            )
          ) : (
            <RowSkeleton />
          )}
        </div>
      </div>
    )
  }

  // Typed, first results still on their way.
  if (!live) {
    return (
      <div className={layout} aria-busy="true">
        <div />
        <RowSkeleton />
      </div>
    )
  }

  const found = live.products.length > 0
  return (
    <div className={cn('transition-opacity', loading && 'opacity-60')} aria-busy={loading}>
      <div className={layout}>
        {live.suggestions.length > 0 || live.categories.length > 0 ? (
          <div className="grid content-start gap-8">
            {live.suggestions.length > 0 && (
              <Group heading="Підказки">
                {live.suggestions.map((t) => (
                  <li key={t}>
                    <Link className={linkClass} href={searchHref(t)}>
                      <SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                      {t}
                    </Link>
                  </li>
                ))}
              </Group>
            )}
            {live.categories.length > 0 && (
              <Group heading="Категорії">
                {live.categories.map((c) => (
                  <li key={c.id}>
                    <Link className={linkClass} href={(c as { href?: string }).href ?? `/catalog/${c.slug}`}>
                      {c.title}
                    </Link>
                  </li>
                ))}
              </Group>
            )}
          </div>
        ) : (
          !compact && <div />
        )}
        <div className="min-w-0">
          {found ? (
            <ProductRow heading="Товари" products={live.products} />
          ) : (
            <p className="text-[15px] text-heading">
              Нічого не знайшли за запитом «{live.q}». Перевірте написання або спробуйте інше слово.
            </p>
          )}
        </div>
      </div>
      {found && (
        <div className="mt-6">
          <Link
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius)] border bg-card px-4 text-sm text-heading transition-colors hover:border-primary hover:text-primary"
            href={searchHref(live.q)}
          >
            Усі результати для «{live.q}»
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      )}
    </div>
  )
}
