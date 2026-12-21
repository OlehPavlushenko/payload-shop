// The inside of the search panel, shared by the desktop dropdown and the phone top sheet (components/Search).
// - Empty query: «Ви шукали» (recent searches, ./recent, with «Очистити») and «Часто шукають» chips on top, then
//   categories and quick links on the left and «Часто купують» on the right. The phone sheet (compact) shows the
//   categories as a row of round photos (menu pictures, `thumbs`) and the quick links as chips.
// - Typed query: suggestion chips, matching categories, found products and «Показати всі результати (N)», or a
//   not-found line with the popular terms. A query with a typo shows the corrected one's results under «Показуємо
//   результати для «…»» (live.corrected). A sentence-like query (live.smart) gets «✨ Підібрати за змістом запиту»
//   instead: the /search page then asks the AI (lib/ai/search.server).
// Products are compact rows (photo, title with the typed words in bold, price) in two columns — everything
// visible at once, no sideways track. Skeleton rows (the links column too) keep the height while data loads. The pieces
// (rows, chips, skeletons, category photos) are in ./Parts; data from useSearchData.
'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import type { MenuThumb } from '@/lib/menuThumbs.server'
import { cn } from '@/utilities/cn'

import { searchHref, useRecentSearches } from './recent'
import {
  AllResultsLink,
  CategoryRow,
  Chips,
  eyebrow,
  Group,
  Highlight,
  linkClass,
  LinksSkeleton,
  ListSkeleton,
  ProductList,
} from './Parts'
import type { SearchLive, SearchStart } from './useSearchData'

export { searchHref }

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
