// The comparison table of /compare (client): a column per product — photo, title, price (old one crossed out),
// rating, «У кошик» (or «Обрати варіант» for products with variants), «×» to remove — and rows grouped «Основне» /
// «Характеристики» («—» where empty). «Лише відмінності» hides rows where every product has the same value. The
// first column sticks while the table scrolls sideways on phones. On desktops there are always 4 equal columns (so
// one or two products don't stretch into huge photos): free places show a dashed «Додати товар» tile to the catalogue. Without columns (no ?ids) it opens the list
// picked in the browser; an empty list gets a way back to the catalogue. Desktops: the top-left cell holds the
// count and «Лише відмінності»; once the product cards scroll under the header, a compact row of the products
// (photo, title, price) sticks under it, in the same columns, so a row far down still says whose value it is. Uses the ecommerce plugin's useCart,
// components/compare/store, components/Cart (announceCartAdd) and ./CompareParts (the empty state, the switch, a
// product's column head, the pinned row).
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'
import { toast } from '@/lib/toast'

import { announceCartAdd } from '@/components/Cart/cartDrawer'
import { compareHref, getCompare, removeFromCompare, useCompare } from '@/components/compare/store'
import { cn } from '@/utilities/cn'

import {
  CompareEmpty,
  type CompareColumn,
  type CompareRow,
  DiffSwitch,
  PinnedRow,
  ProductHead,
} from './CompareParts'

export type { CompareColumn, CompareRow } from './CompareParts'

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

  if (!columns.length) return <CompareEmpty opening={picked.length > 0} />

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
      <DiffSwitch onlyDiff={onlyDiff} toggle={() => setOnlyDiff(!onlyDiff)} />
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
        {wide && <PinnedRow cols={colsDesk} columns={columns} free={free} pinned={pinned} />}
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
            <ProductHead
              adding={adding === c.id}
              c={c}
              key={c.id}
              onAdd={() => add(c)}
              onRemove={() => remove(c.id)}
            />
          ))}
          {Array.from({ length: free }, (_, i) => (
            <div className="border-l px-4 pb-5 max-lg:hidden" key={`add${i}`}>
              <Link
                className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary"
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
