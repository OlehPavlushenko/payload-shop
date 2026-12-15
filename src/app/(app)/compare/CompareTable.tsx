// The comparison table of /compare (client): a column per product — photo, title, price (old one crossed out),
// rating, «У кошик» (or «Обрати варіант» for products with variants), «×» to remove — and rows grouped «Основне» /
// «Характеристики» («—» where empty). «Лише відмінності» hides rows where every product has the same value. The
// first column sticks while the table scrolls sideways on phones. On desktops there are always 4 equal columns (so
// one or two products don't stretch into huge photos): free places show a dashed «Додати товар» tile to the catalogue. Without columns (no ?ids) it opens the list
// picked in the browser; an empty list gets a way back to the catalogue. Desktops: the top-left cell holds the
// count and «Лише відмінності»; once the product cards scroll under the header, a compact row of the products
// (photo, title, price) sticks under it, in the same columns, so a row far down still says whose value it is. Uses the ecommerce plugin's useCart,
// components/compare/store, components/Cart (announceCartAdd), PriceTag, Stars.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { ArrowRightLeft, Plus, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'
import { toast } from '@/lib/toast'

import { announceCartAdd } from '@/components/Cart/cartDrawer'
import { compareHref, getCompare, removeFromCompare, useCompare } from '@/components/compare/store'
import { PriceTag } from '@/components/product/PriceTag'
import { formatUAH } from '@/lib/currency'
import { Stars } from '@/components/reviews/Stars'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

export type CompareColumn = {
  id: number
  slug: string
  title: string
  image: string | null
  price: number
  old: number | null
  variants: boolean
  inStock: boolean
  rating: number
  reviews: number
}
export type CompareRow = { group: string; label: string; values: string[] }

// The first column while the table scrolls sideways (phones): the page colour, also over the gutter on its left so
// nothing shows through there; desktops don't scroll it, no background
const STICKY =
  'sticky left-0 z-15 border-r bg-background before:absolute before:inset-y-0 before:right-full before:w-[clamp(1rem,4vw,3rem)] before:bg-background lg:border-r-0 lg:bg-transparent lg:before:hidden'

export function CompareTable({ columns, rows }: { columns: CompareColumn[]; rows: CompareRow[] }) {
  const router = useRouter()
  const picked = useCompare()
  const { addItem } = useCart()
  const [onlyDiff, setOnlyDiff] = useState(false)
  const [adding, setAdding] = useState<number | null>(null)
  // Desktops (lg) get 4 places; phones only the products
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const on = () => setWide(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // Desktops: the compact product row once the cards have scrolled under the header (a mark after the cards)
  const mark = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const [pinned, setPinned] = useState(false)
  useEffect(() => {
    if (!wide) return
    const check = () => {
      const el = mark.current
      if (!el) return
      // --sticky-top keeps 16 px of air under the header; the row sits right on it
      const top =
        (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-top')) ||
          16) - 16
      const bottom = end.current?.getBoundingClientRect().top ?? Infinity
      // Once the photos are gone (the titles and buttons are the last ~180 px of the cards), until less than about
      // three rows of the table are left under the pinned row (~80 px tall): at the end of the page the last rows
      // must not stay hidden under it
      setPinned(el.getBoundingClientRect().top - 180 < top && bottom > top + 260)
    }
    const first = requestAnimationFrame(check)
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      cancelAnimationFrame(first)
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [wide])

  // Opened without ids: show what was picked in this browser
  useEffect(() => {
    if (columns.length) return
    const items = getCompare()
    if (items.length) router.replace(compareHref(items), { scroll: false })
  }, [columns.length, router])

  if (!columns.length) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-muted text-heading">
          <ArrowRightLeft className="size-6" />
        </span>
        <h2 className="text-xl font-semibold text-heading">
          {picked.length ? 'Відкриваємо…' : 'Тут поки порожньо'}
        </h2>
        <p className="text-muted-foreground">
          Натисніть «Порівняти» на картці або сторінці товару — до 4 товарів, і вони зʼявляться тут
          поруч.
        </p>
        <Link
          className="inline-flex h-11 items-center rounded-(--btn-radius) bg-primary px-5 font-medium text-primary-foreground hover:bg-primary-hover"
          href="/shop"
        >
          До каталогу
        </Link>
      </div>
    )
  }

  const remove = (id: number) => {
    removeFromCompare(id)
    const rest = columns.filter((c) => c.id !== id)
    router.replace(rest.length ? compareHref(rest) : '/compare', { scroll: false })
  }
  const add = async (c: CompareColumn) => {
    setAdding(c.id)
    try {
      await addItem({ product: c.id })
      announceCartAdd({
        productId: c.id,
        title: c.title,
        image: c.image,
        price: c.price,
        quantity: 1,
      })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setAdding(null)
    }
  }

  const differs = (r: CompareRow) => new Set(r.values.map((v) => v || '—')).size > 1
  const shown = onlyDiff && columns.length > 1 ? rows.filter(differs) : rows
  const groups = [...new Set(shown.map((r) => r.group))]
  // Phones: only the products; desktops: 4 places, the free ones as «Додати товар»
  const MAX = 4
  const free = Math.max(0, MAX - columns.length)
  const colsPhone = `120px repeat(${columns.length}, 200px)` // fixed: with min-w-max a 1fr column would grow to the photo's own width
  const colsDesk = `minmax(120px,200px) repeat(${MAX}, minmax(0, 1fr))`
  const diffSwitch =
    // Only when some row is the same for all (otherwise it would hide nothing)
    columns.length > 1 && rows.some((r) => !differs(r)) ? (
      <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-heading">
        <input
          checked={onlyDiff}
          className="peer sr-only"
          onChange={() => setOnlyDiff(!onlyDiff)}
          role="switch"
          type="checkbox"
        />
        <span
          aria-hidden
          className={cn(
            'relative h-6 w-10 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring',
            onlyDiff ? 'bg-primary' : 'bg-border',
          )}
        >
          <span
            className={cn(
              'absolute top-0.75 left-0.75 size-4.5 rounded-full bg-background shadow transition-transform',
              onlyDiff && 'translate-x-4',
            )}
          />
        </span>
        Лише відмінності
      </label>
    ) : null
  const empty = (key: string, cls: string) =>
    Array.from({ length: free }, (_, i) => (
      <div aria-hidden className={cn('border-l max-lg:hidden', cls)} key={`${key}${i}`} />
    ))

  return (
    <div className="grid gap-4">
      {/* Phones: the count and the switch above the table (desktops: in its top-left cell) */}
      {!wide && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {columns.length} з 4 · можна додати ще з каталогу
          </p>
          {diffSwitch}
        </div>
      )}

      <div className="-mx-[clamp(1rem,4vw,3rem)] overflow-x-auto px-[clamp(1rem,4vw,3rem)] pb-2 lg:mx-0 lg:overflow-visible lg:px-0">
        {/* Desktops: the products in a compact row under the header once their cards have scrolled away (no height
            of its own: nothing moves when it shows) */}
        {wide && (
          <div
            aria-hidden={!pinned}
            className="sticky z-20 h-0"
            style={{ top: 'calc(var(--sticky-top, 16px) - 16px)' }}
          >
            <div
              className={cn(
                'grid border-b bg-background/95 shadow-[0_10px_24px_-18px_rgb(0_0_0/0.35)] backdrop-blur transition-[opacity,translate] duration-200',
                pinned
                  ? 'translate-y-0 opacity-100'
                  : 'pointer-events-none -translate-y-2 opacity-0',
              )}
              inert={!pinned}
              style={{ gridTemplateColumns: colsDesk }}
            >
              <div className="flex items-center py-2.5 pr-3 text-xs text-muted-foreground">
                {columns.length} з 4
              </div>
              {columns.map((c) => (
                <Link
                  className="flex min-w-0 items-center gap-3 border-l px-4 py-2.5 hover:text-primary"
                  href={`/products/${c.slug}`}
                  key={c.id}
                >
                  {c.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt=""
                      className="hidden size-11 shrink-0 rounded-[calc(var(--radius)*0.7)] bg-secondary object-cover xl:block"
                      src={sizedImage(c.image, 128)}
                    />
                  ) : (
                    <span className="hidden size-11 shrink-0 rounded-[calc(var(--radius)*0.7)] bg-secondary xl:block" />
                  )}
                  <span className="grid min-w-0">
                    <span className="line-clamp-2 text-sm leading-5 font-semibold text-heading">
                      {c.title.replace(/(\d)-(?=\d)/g, '$1‑')}
                    </span>
                    <span className="text-sm text-heading tabular-nums">
                      {c.variants ? 'від ' : ''}
                      {formatUAH(c.price)}
                    </span>
                  </span>
                </Link>
              ))}
              {Array.from({ length: free }, (_, i) => (
                <div className="border-l" key={`pin${i}`} />
              ))}
            </div>
          </div>
        )}
        <div
          className="grid min-w-max lg:min-w-0"
          role="table"
          style={{ gridTemplateColumns: wide ? colsDesk : colsPhone }}
        >
          {/* Products; desktops: the count and «Лише відмінності» in the corner cell */}
          <div className={cn(STICKY, 'flex flex-col gap-3 pt-2 pr-3')} role="columnheader">
            {wide && (
              <>
                <p className="text-sm text-muted-foreground">Порівнюємо {columns.length} з 4</p>
                {diffSwitch}
              </>
            )}
          </div>
          {columns.map((c) => (
            <div
              className="relative flex flex-col gap-2 border-l px-4 pb-5"
              key={c.id}
              role="columnheader"
            >
              <button
                aria-label={`Прибрати: ${c.title}`}
                className="absolute top-2 right-3 z-10 flex size-8 items-center justify-center rounded-full bg-card text-muted-foreground shadow-sm hover:text-heading"
                onClick={() => remove(c.id)}
                type="button"
              >
                <X className="size-4" />
              </button>
              <Link
                className="block aspect-square overflow-hidden rounded-(--radius) bg-secondary"
                href={`/products/${c.slug}`}
              >
                {c.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt={c.title}
                    className="size-full object-cover"
                    src={sizedImage(c.image, 384)}
                  />
                )}
              </Link>
              <Link
                className="line-clamp-2 min-h-10 text-[15px] leading-5 font-semibold text-heading hover:text-primary"
                href={`/products/${c.slug}`}
              >
                {c.title}
              </Link>
              <PriceTag
                compareAt={c.old}
                prefix={c.variants ? 'від' : undefined}
                price={c.price}
                size="md"
              />
              <span className="flex min-h-5 items-center gap-1.5 text-xs text-muted-foreground">
                {c.reviews > 0 ? (
                  <>
                    <Stars size={13} value={c.rating} />{' '}
                    {c.rating.toLocaleString('uk-UA', { maximumFractionDigits: 1 })} · {c.reviews}
                  </>
                ) : (
                  'Ще без відгуків'
                )}
              </span>
              {c.variants ? (
                <Link
                  className="inline-flex h-10 items-center justify-center rounded-(--btn-radius) border bg-card px-3 text-sm font-medium text-heading hover:border-primary hover:text-primary"
                  href={`/products/${c.slug}`}
                >
                  Обрати варіант
                </Link>
              ) : (
                <button
                  className="relative inline-flex h-10 items-center justify-center rounded-(--btn-radius) bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
                  disabled={!c.inStock || adding === c.id}
                  onClick={() => add(c)}
                  type="button"
                >
                  <span className={adding === c.id ? 'invisible' : undefined}>
                    {c.inStock ? 'У кошик' : 'Немає в наявності'}
                  </span>
                  {adding === c.id && (
                    <span className="absolute inset-0 grid place-items-center">Додаємо…</span>
                  )}
                </button>
              )}
            </div>
          ))}
          {Array.from({ length: free }, (_, i) => (
            <div className="border-l px-4 pb-5 max-lg:hidden" key={`add${i}`}>
              <Link
                className="flex aspect-square flex-col items-center justify-center gap-2 rounded-(--radius) border-2 border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                href="/shop"
              >
                <span className="grid size-10 place-items-center rounded-full bg-muted">
                  <Plus className="size-5" />
                </span>
                Додати товар
              </Link>
            </div>
          ))}

          <div aria-hidden className="col-span-full h-0" ref={mark} />
          {/* Rows by group */}
          {groups.map((g) => (
            <React.Fragment key={g}>
              <div
                className={cn(
                  STICKY,
                  'border-t pt-6 pb-2 text-[11px] font-semibold tracking-[0.04em] wrap-break-word text-muted-foreground uppercase lg:text-xs lg:tracking-[0.08em]',
                )}
                role="rowheader"
              >
                {g}
              </div>
              {columns.map((c) => (
                <div className="border-t border-l pt-6 pb-2" key={c.id} />
              ))}
              {empty(`g${g}`, 'border-t')}
              {shown
                .filter((r) => r.group === g)
                .map((r) => {
                  const diff = differs(r)
                  return (
                    <React.Fragment key={r.label}>
                      <div
                        className={cn(STICKY, 'border-t py-3 pr-3 text-sm text-muted-foreground')}
                        role="rowheader"
                      >
                        {r.label}
                      </div>
                      {r.values.map((v, i) => (
                        <div
                          className={cn(
                            'border-t border-l px-4 py-3 text-sm',
                            diff && columns.length > 1 ? 'text-heading' : 'text-foreground',
                          )}
                          key={i}
                          role="cell"
                        >
                          {v || <span className="text-muted-foreground">—</span>}
                        </div>
                      ))}
                      {empty(`r${r.label}`, 'border-t')}
                    </React.Fragment>
                  )
                })}
            </React.Fragment>
          ))}
          <div aria-hidden className="col-span-full h-0" ref={end} />
          {!shown.length && (
            <p className="col-span-full border-t py-6 text-center text-sm text-muted-foreground">
              Ці товари однакові за всіма параметрами.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
