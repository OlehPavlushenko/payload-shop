// Category index (client): the editorial rows split into pages, with section chips («Усі · Здоров’я · Краса · …
// · Бренди») and a name search above the list when there are more rows than fit one page. The page and the
// section live in the URL (?page=2&section=krasa, links crawlable, back/forward work); a page change scrolls to the
// list top. The rows keep their numbers in the filtered list. The toolbar and pager reserve their own space, so
// nothing jumps. Uses next/image, next/navigation and lucide-react.
'use client'

import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React from 'react'

import { cn } from '@/utilities/cn'

export type IndexRow = {
  id: number
  title: string
  href: string
  description: string | null
  countLabel: string
  section: string
  thumbs: string[]
}
export type IndexSection = { key: string; label: string }

type Props = { rows: IndexRow[]; sections: IndexSection[]; perPage: number }

// The static HTML renders page 1 of «Усі» (search params are only known in the browser): same markup, no jump.
const NO_PARAMS = new URLSearchParams()

export function CategoryIndexClient(props: Props) {
  return (
    <React.Suspense fallback={<IndexView {...props} params={NO_PARAMS} />}>
      <WithParams {...props} />
    </React.Suspense>
  )
}

function WithParams(props: Props) {
  const params = useSearchParams()
  return <IndexView {...props} params={params} />
}

function IndexView({ rows, sections, perPage, params }: Props & { params: URLSearchParams }) {
  const router = useRouter()
  const pathname = usePathname()
  const top = React.useRef<HTMLDivElement>(null)
  const [query, setQuery] = React.useState('')

  const section = sections.some((s) => s.key === params.get('section'))
    ? params.get('section')!
    : ''
  const q = query.trim().toLocaleLowerCase('uk')
  const filtered = rows.filter(
    (r) =>
      (!section || r.section === section) && (!q || r.title.toLocaleLowerCase('uk').includes(q)),
  )
  const pages = Math.max(1, Math.ceil(filtered.length / perPage))
  const page = q ? 1 : Math.min(pages, Math.max(1, Number(params.get('page')) || 1))
  const shown = filtered.slice((page - 1) * perPage, page * perPage)
  const many = rows.length > perPage

  const href = (next: { page?: number; section?: string }) => {
    const sp = new URLSearchParams()
    const s = next.section ?? section
    const p = next.page ?? 1
    if (s) sp.set('section', s)
    if (p > 1) sp.set('page', String(p))
    const qs = sp.toString()
    return qs ? `${pathname}?${qs}` : pathname
  }
  const go = (e: React.MouseEvent, to: string) => {
    e.preventDefault()
    router.push(to, { scroll: false })
    const el = top.current
    if (el && el.getBoundingClientRect().top < 0)
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const counts = new Map<string, number>()
  for (const r of rows) counts.set(r.section, (counts.get(r.section) ?? 0) + 1)
  const chip =
    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors'

  return (
    <section className="container">
      <div className="scroll-mt-28" ref={top} />
      {many && (
        <div className="mb-6 flex flex-col gap-3 md:mb-8 md:flex-row md:items-center md:justify-between">
          <nav
            aria-label="Розділи"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden"
          >
            {[{ key: '', label: 'Усі' }, ...sections].map((s) => {
              const on = s.key === section
              return (
                <Link
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    chip,
                    on
                      ? 'border-heading bg-heading text-background'
                      : 'border-border bg-card text-heading hover:border-heading/40',
                  )}
                  href={href({ section: s.key, page: 1 })}
                  key={s.key || 'all'}
                  onClick={(e) => go(e, href({ section: s.key, page: 1 }))}
                  scroll={false}
                >
                  {s.label}
                  <span
                    className={cn(
                      'text-xs tabular-nums',
                      on ? 'text-background/70' : 'text-muted-foreground',
                    )}
                  >
                    {s.key ? (counts.get(s.key) ?? 0) : rows.length}
                  </span>
                </Link>
              )
            })}
          </nav>
          <label className="relative block md:w-72">
            <span className="sr-only">Знайти категорію</span>
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              className="h-10 w-full rounded-full border border-input bg-card pr-10 pl-10 text-sm text-heading placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none"
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Знайти категорію"
              type="search"
              value={query}
            />
            {query && (
              <button
                aria-label="Очистити"
                className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-heading"
                onClick={() => setQuery('')}
                type="button"
              >
                <X className="size-3.5" />
              </button>
            )}
          </label>
        </div>
      )}

      {shown.length ? (
        <ul className="border-t">
          {shown.map((row, k) => (
            <Row index={(page - 1) * perPage + k} key={row.id} row={row} />
          ))}
        </ul>
      ) : (
        <p className="border-y py-16 text-center text-muted-foreground">
          Нічого не знайшли{q ? ` за «${query.trim()}»` : ''}. Спробуйте інший розділ або назву.
        </p>
      )}

      {pages > 1 && (
        <nav
          aria-label="Сторінки категорій"
          className="mt-10 flex items-center justify-center gap-1.5 md:mt-12"
        >
          <PagerLink disabled={page <= 1} href={href({ page: page - 1 })} label="Назад" onGo={go}>
            <ArrowLeft aria-hidden className="size-4" />
            <span className="max-sm:sr-only">Назад</span>
          </PagerLink>
          {pageList(page, pages).map((p, i) =>
            p === 0 ? (
              <span
                aria-hidden
                className="grid size-10 place-items-center text-muted-foreground"
                key={`gap-${i}`}
              >
                …
              </span>
            ) : (
              <Link
                aria-current={p === page ? 'page' : undefined}
                aria-label={`Сторінка ${p}`}
                className={cn(
                  'grid size-10 place-items-center rounded-full text-sm font-semibold tabular-nums transition-colors',
                  p === page ? 'bg-heading text-background' : 'text-heading hover:bg-muted',
                )}
                href={href({ page: p })}
                key={p}
                onClick={(e) => go(e, href({ page: p }))}
                scroll={false}
              >
                {p}
              </Link>
            ),
          )}
          <PagerLink
            disabled={page >= pages}
            href={href({ page: page + 1 })}
            label="Далі"
            onGo={go}
          >
            <span className="max-sm:sr-only">Далі</span>
            <ArrowRight aria-hidden className="size-4" />
          </PagerLink>
        </nav>
      )}
    </section>
  )
}

/** 1 … 4 5 6 … 12: the first, the last and the neighbours of the current page (0 = a gap). */
function pageList(page: number, pages: number): number[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages))
  const out: number[] = []
  let last = 0
  for (const p of [...keep].sort((a, b) => a - b)) {
    if (p - last === 2) out.push(last + 1)
    else if (p - last > 2) out.push(0)
    out.push(p)
    last = p
  }
  return out
}

function PagerLink({
  disabled,
  href,
  label,
  onGo,
  children,
}: {
  disabled: boolean
  href: string
  label: string
  onGo: (e: React.MouseEvent, to: string) => void
  children: React.ReactNode
}) {
  const cls =
    'inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors'
  if (disabled)
    return (
      <span aria-disabled className={cn(cls, 'border-border text-muted-foreground/50')}>
        {children}
      </span>
    )
  return (
    <Link
      aria-label={label}
      className={cn(cls, 'border-border text-heading hover:border-heading/40')}
      href={href}
      onClick={(e) => onGo(e, href)}
      rel={label === 'Далі' ? 'next' : 'prev'}
      scroll={false}
    >
      {children}
    </Link>
  )
}

function Row({ row, index }: { row: IndexRow; index: number }) {
  return (
    <li>
      <Link
        className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-b py-6 lg:grid-cols-[48px_minmax(0,1fr)_minmax(0,400px)_auto] lg:gap-12 lg:py-8"
        href={row.href}
      >
        <span
          aria-hidden
          className="self-start text-sm font-semibold text-muted-foreground tabular-nums"
        >
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="grid gap-2">
          <span className="font-heading text-[30px] leading-[1.1] font-bold tracking-[-0.025em] text-heading transition-colors group-hover:text-primary md:text-[36px]">
            {row.title}
          </span>
          {row.description && (
            <span className="max-w-140 text-muted-foreground">{row.description}</span>
          )}
          <span className="text-sm font-medium text-heading">{row.countLabel}</span>
        </span>
        <span aria-hidden className="col-start-2 col-end-4 grid grid-cols-4 gap-2 lg:col-auto">
          {Array.from({ length: 4 }, (_, k) => (
            <span className="relative aspect-square overflow-hidden rounded-lg bg-muted" key={k}>
              {row.thumbs[k] && (
                <Image
                  alt=""
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  fill
                  sizes="(min-width: 1024px) 100px, 20vw"
                  src={row.thumbs[k]}
                />
              )}
            </span>
          ))}
        </span>
        <span className="col-start-3 row-start-1 inline-flex items-center gap-1 self-start text-sm font-semibold whitespace-nowrap text-heading group-hover:text-primary lg:col-auto lg:row-auto lg:self-center">
          До категорії
          <ArrowRight
            aria-hidden
            className="size-3.5 transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </Link>
    </li>
  )
}
