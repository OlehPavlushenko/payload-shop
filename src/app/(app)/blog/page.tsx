// Blog page like the theme's page-header (blog_search) + main-blog: a light-green band with breadcrumbs,
// h1 «Блог», the intro, a search field with suggestions and the topic chips (post tags; several combine,
// ?tag=a&tag=b = posts with all of them; the row hides when no post has tags); then the chosen topics or
// the search terms as removable chips with the count, the newest post large (unfiltered view only), the
// cards and a «Завантажити ще» cell (3 per step like the theme; ?page=N shows N steps, no scroll jump),
// and empty / nothing-found states. Search matches title, excerpt and text in any case (filtered here:
// SQLite's LIKE ignores case only for Latin). Uses the Payload Local API, components/blog, utilities/blog.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { ArticleCard } from '@/components/blog/ArticleCard'
import { BlogSearch } from '@/components/blog/BlogSearch'
import { Breadcrumbs } from '@/components/blog/Breadcrumbs'
import { blogUrl, lexicalText, pluralArticles, toggleTag } from '@/utilities/blog'
import { cn } from '@/utilities/cn'
import { absUrl, defaultOgImage, listingRobots } from '@/lib/seo'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'

const PER_PAGE = 3
const INTRO = 'Корисні статті про здоров’я, догляд і продукти CHOICE.'

type SearchParams = { [key: string]: string | string[] | undefined }
type Props = { searchParams: Promise<SearchParams> }

const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : [])

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams
  const q = list(sp.q)[0]?.trim()
  // Searches, topics and «load more» pages repeat the blog: noindex,follow; /blog is canonical
  const robots = listingRobots(sp)
  return {
    title: q ? `Пошук у блозі: ${q}` : 'Блог',
    description: INTRO,
    alternates: { canonical: '/blog' },
    ...(robots ? { robots } : {}),
    openGraph: mergeOpenGraph({
      title: 'Блог',
      description: INTRO,
      url: absUrl('/blog'),
      images: await defaultOgImage(),
    }),
  }
}

// Spans for the «Завантажити ще» cell: the columns left in the last row (2 columns from sm, 3 from md; a full row when it is full)
const SPAN_SM = ['sm:col-span-2', 'sm:col-span-1']
const SPAN_MD = ['md:col-span-3', 'md:col-span-2', 'md:col-span-1']

const chip = (active: boolean) =>
  cn(
    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm whitespace-nowrap transition-colors',
    active
      ? 'border-primary bg-primary text-primary-foreground'
      : 'border-border bg-background/70 text-heading hover:border-heading',
  )

export default async function BlogPage({ searchParams }: Props) {
  const params = await searchParams
  const q = list(params.q)[0]?.trim() ?? ''
  const chosen = [
    ...new Set(
      list(params.tag)
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ]
  const page = Math.max(1, Math.floor(Number(list(params.page)[0])) || 1)

  const payload = await getPayload({ config: configPromise })
  const { docs: all } = await payload.find({
    collection: 'posts',
    depth: 2,
    draft: false,
    overrideAccess: false,
    pagination: false,
    sort: '-publishedAt',
    where: { _status: { equals: 'published' } },
    select: {
      title: true,
      slug: true,
      heroImage: true,
      coverImage: true,
      excerpt: true,
      publishedAt: true,
      tags: true,
      content: true,
    },
  })

  // Topics with their counts, most used first
  const tagCounts = new Map<string, number>()
  for (const p of all)
    for (const t of p.tags ?? []) if (t) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1)
  const topics = [...tagCounts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'uk'),
  )

  const needle = q.toLocaleLowerCase('uk')
  const found = all.filter(
    (p) =>
      chosen.every((t) => p.tags?.includes(t)) &&
      (!needle ||
        `${p.title} ${p.excerpt ?? ''} ${lexicalText(p.content as never)}`
          .toLocaleLowerCase('uk')
          .includes(needle)),
  )
  const isSearch = Boolean(q)
  const isFiltered = chosen.length > 0
  const featured = !isSearch && !isFiltered
  // With the big featured post on top a step shows it plus PER_PAGE cards
  const shown = Math.min(found.length, page * PER_PAGE + (featured ? 1 : 0))
  const visible = found.slice(0, shown)
  const hasMore = shown < found.length
  const cards = featured ? visible.length - 1 : visible.length
  const pageUrl = (n: number) => {
    const base = blogUrl({ tags: chosen, q: q || undefined })
    return `${base}${base.includes('?') ? '&' : '?'}page=${n}`
  }

  return (
    <>
      <section className="bg-secondary" data-section="page-header">
        <div className="container grid gap-3 py-12 lg:py-16">
          <Breadcrumbs
            className="mb-2"
            items={
              isSearch
                ? [{ label: 'Блог', href: '/blog' }, { label: 'Пошук' }]
                : [{ label: 'Блог' }]
            }
          />
          <h1 className="text-[2.25rem] leading-[1.1] lg:text-[clamp(2.25rem,1.625rem+2.4vw,3rem)]">
            Блог
          </h1>
          <p className="max-w-160 text-base leading-6 text-muted-foreground">{INTRO}</p>
          <BlogSearch
            initial={q}
            posts={all.map(({ id, title, slug, excerpt }) => ({
              id,
              title,
              slug: slug ?? '',
              excerpt,
            }))}
          />
          {topics.length > 0 && (
            <nav
              aria-label="Теми"
              className="-mx-4 mt-3 overflow-x-auto px-4 scrollbar-none lg:mx-0 lg:overflow-visible lg:px-0"
            >
              <ul className="flex gap-2 lg:flex-wrap">
                {topics.map(([tag, count]) => {
                  const active = chosen.includes(tag)
                  return (
                    <li key={tag}>
                      <Link
                        aria-current={active ? 'true' : undefined}
                        className={chip(active)}
                        href={blogUrl({ tags: toggleTag(chosen, tag) })}
                        scroll={false}
                      >
                        {tag}
                        <span
                          className={cn('text-xs', active ? 'opacity-80' : 'text-muted-foreground')}
                        >
                          {count}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </nav>
          )}
        </div>
      </section>

      <section className="container py-(--section-gap)" data-section="main-blog">
        {(isSearch || isFiltered) && found.length > 0 && (
          <div className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-sm text-muted-foreground">
              {isSearch ? 'Результати для' : 'Фільтр'}
            </span>
            <ul className="flex flex-wrap items-center gap-1">
              {isSearch ? (
                <li>
                  <RemoveChip
                    aria={`Очистити пошук «${q}»`}
                    href={blogUrl({ tags: chosen })}
                    label={q}
                  />
                </li>
              ) : (
                <>
                  {chosen.map((t) => (
                    <li key={t}>
                      <RemoveChip
                        aria={`Прибрати тему ${t}`}
                        href={blogUrl({ tags: toggleTag(chosen, t) })}
                        label={t}
                      />
                    </li>
                  ))}
                  <li>
                    <Link
                      className="px-2 text-xs text-heading underline-offset-2 hover:underline"
                      href="/blog"
                      scroll={false}
                    >
                      Очистити все
                    </Link>
                  </li>
                </>
              )}
            </ul>
            <span className="ms-auto text-sm text-muted-foreground" role="status">
              {pluralArticles(found.length)}
            </span>
          </div>
        )}

        {found.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-(--radius) border border-dashed px-6 py-16 text-center">
            {isSearch ? (
              <>
                <svg
                  aria-hidden
                  className="size-8 text-muted-foreground"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
                <p
                  className="max-w-[36rem] font-heading text-lg leading-7 font-bold text-heading"
                  role="status"
                >
                  Статей про «{q}» поки немає. Спробуйте інше слово або перегляньте теми.
                </p>
                <OutlineLink href="/blog">Усі статті</OutlineLink>
              </>
            ) : isFiltered ? (
              <>
                <p className="font-heading text-lg leading-7 font-bold text-heading">
                  Поки немає статей на всі ці теми
                </p>
                <OutlineLink href="/blog">Очистити все</OutlineLink>
              </>
            ) : (
              <p className="text-muted-foreground">Статей поки немає.</p>
            )}
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 md:grid-cols-3">
            {visible.map((post, i) =>
              featured && i === 0 ? (
                <li className="col-span-full sm:border-b sm:pb-12" key={post.id}>
                  <ArticleCard
                    featured
                    headingTag="h2"
                    post={post}
                    priority
                    showTags
                    sizes="(min-width: 768px) 60vw, 100vw"
                  />
                </li>
              ) : (
                <li key={post.id}>
                  <ArticleCard
                    chosenTags={chosen}
                    headingTag="h2"
                    post={post}
                    priority={i < 3}
                    showTags
                  />
                </li>
              ),
            )}
            {hasMore && (
              <li
                className={cn(
                  'col-span-full grid min-h-40 place-content-center justify-items-center gap-3 rounded-(--radius) border border-dashed px-3 py-6',
                  SPAN_SM[cards % 2],
                  SPAN_MD[cards % 3],
                )}
              >
                <p aria-live="polite" className="text-sm text-muted-foreground">
                  Показано {shown} з {found.length}
                </p>
                <span
                  aria-hidden
                  className="h-0.75 w-[min(100%,15rem)] rounded-full bg-border"
                  style={{
                    backgroundImage: 'linear-gradient(var(--heading), var(--heading))',
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: `${Math.round((shown / found.length) * 100)}% 100%`,
                  }}
                />
                <OutlineLink href={pageUrl(page + 1)}>Завантажити ще</OutlineLink>
              </li>
            )}
          </ul>
        )}
      </section>
    </>
  )
}

function OutlineLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      className="inline-flex h-10 max-w-full items-center rounded-(--btn-radius) border border-input bg-background px-4 text-sm whitespace-nowrap text-heading transition-colors hover:border-heading"
      href={href}
      scroll={false}
    >
      {children}
    </Link>
  )
}

function RemoveChip({ href, label, aria }: { href: string; label: string; aria: string }) {
  return (
    <Link
      aria-label={aria}
      className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-sm text-heading transition-colors hover:border-heading"
      href={href}
      scroll={false}
    >
      {label}
      <svg
        aria-hidden
        className="size-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
      >
        <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
      </svg>
    </Link>
  )
}
