// The comparison table of /compare (client): a column per product — photo, title, price (old one crossed out),
// rating, «У кошик» (or «Обрати варіант» for products with variants), «×» to remove — and rows grouped «Основне» /
// «Характеристики» («—» where empty). «Лише відмінності» hides rows where every product has the same value. The
// first column sticks while the table scrolls sideways on phones. On desktops there are always 4 equal columns (so
// one or two products don't stretch into huge photos): free places show a dashed «Додати товар» tile to the catalogue. Without columns (no ?ids) it opens the list
// picked in the browser; an empty list gets a way back to the catalogue. Uses the ecommerce plugin's useCart,
// components/compare/store, components/Cart (announceCartAdd), PriceTag, Stars.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { ArrowRightLeft, Plus, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { announceCartAdd } from '@/components/Cart/cartDrawer'
import { compareHref, getCompare, removeFromCompare, useCompare } from '@/components/compare/store'
import { PriceTag } from '@/components/product/PriceTag'
import { Stars } from '@/components/reviews/Stars'
import { cn } from '@/utilities/cn'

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
        <h2 className="text-xl font-semibold text-heading">{picked.length ? 'Відкриваємо…' : 'Тут поки порожньо'}</h2>
        <p className="text-muted-foreground">Натисніть «Порівняти» на картці або сторінці товару — до 4 товарів, і вони зʼявляться тут поруч.</p>
        <Link className="inline-flex h-11 items-center rounded-[var(--radius)] bg-primary px-5 font-medium text-primary-foreground hover:bg-primary-hover" href="/shop">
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
      announceCartAdd({ productId: c.id, title: c.title, image: c.image, price: c.price, quantity: 1 })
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
  const colsDesk = `minmax(120px,180px) repeat(${MAX}, minmax(0, 1fr))`
  const empty = (key: string, cls: string) =>
    Array.from({ length: free }, (_, i) => <div aria-hidden className={cn('border-l max-lg:hidden', cls)} key={`${key}${i}`} />)

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {columns.length} з 4 · можна додати ще з каталогу
        </p>
        {columns.length > 1 && (
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-heading">
            <input checked={onlyDiff} className="peer sr-only" onChange={() => setOnlyDiff(!onlyDiff)} role="switch" type="checkbox" />
            <span aria-hidden className={cn('relative h-6 w-10 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring', onlyDiff ? 'bg-primary' : 'bg-border')}>
              <span className={cn('absolute top-[3px] left-[3px] size-[18px] rounded-full bg-background shadow transition-transform', onlyDiff && 'translate-x-4')} />
            </span>
            Лише відмінності
          </label>
        )}
      </div>

      <div className="-mx-[clamp(1rem,4vw,3rem)] overflow-x-auto px-[clamp(1rem,4vw,3rem)] pb-2 lg:mx-0 lg:px-0">
        <div className="grid min-w-max lg:min-w-0" role="table" style={{ gridTemplateColumns: wide ? colsDesk : colsPhone }}>
          {/* Products */}
          <div className="sticky left-0 z-10 bg-background" role="columnheader" />
          {columns.map((c) => (
            <div className="relative flex flex-col gap-2 border-l px-4 pb-5" key={c.id} role="columnheader">
              <button aria-label={`Прибрати: ${c.title}`} className="absolute top-2 right-3 z-10 flex size-8 items-center justify-center rounded-full bg-card text-muted-foreground shadow-sm hover:text-heading" onClick={() => remove(c.id)} type="button">
                <X className="size-4" />
              </button>
              <Link className="block aspect-square overflow-hidden rounded-[var(--radius)] bg-secondary" href={`/products/${c.slug}`}>
                {c.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt={c.title} className="size-full object-cover" src={c.image} />
                )}
              </Link>
              <Link className="line-clamp-2 min-h-10 text-[15px] leading-5 font-semibold text-heading hover:text-primary" href={`/products/${c.slug}`}>
                {c.title}
              </Link>
              <PriceTag compareAt={c.old} prefix={c.variants ? 'від' : undefined} price={c.price} size="md" />
              <span className="flex min-h-5 items-center gap-1.5 text-xs text-muted-foreground">
                {c.reviews > 0 ? (
                  <>
                    <Stars size={13} value={c.rating} /> {c.rating.toLocaleString('uk-UA', { maximumFractionDigits: 1 })} · {c.reviews}
                  </>
                ) : (
                  'Ще без відгуків'
                )}
              </span>
              {c.variants ? (
                <Link className="inline-flex h-10 items-center justify-center rounded-[var(--radius)] border bg-card px-3 text-sm font-medium text-heading hover:border-primary hover:text-primary" href={`/products/${c.slug}`}>
                  Обрати варіант
                </Link>
              ) : (
                <button
                  className="relative inline-flex h-10 items-center justify-center rounded-[var(--radius)] bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
                  disabled={!c.inStock || adding === c.id}
                  onClick={() => add(c)}
                  type="button"
                >
                  <span className={adding === c.id ? 'invisible' : undefined}>{c.inStock ? 'У кошик' : 'Немає в наявності'}</span>
                  {adding === c.id && <span className="absolute inset-0 grid place-items-center">Додаємо…</span>}
                </button>
              )}
            </div>
          ))}
          {Array.from({ length: free }, (_, i) => (
            <div className="border-l px-4 pb-5 max-lg:hidden" key={`add${i}`}>
              <Link
                className="flex aspect-square flex-col items-center justify-center gap-2 rounded-[var(--radius)] border-2 border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                href="/shop"
              >
                <span className="grid size-10 place-items-center rounded-full bg-muted">
                  <Plus className="size-5" />
                </span>
                Додати товар
              </Link>
            </div>
          ))}

          {/* Rows by group */}
          {groups.map((g) => (
            <React.Fragment key={g}>
              <div className="sticky left-0 z-10 border-t bg-background pt-6 pb-2 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase" role="rowheader">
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
                      <div className="sticky left-0 z-10 border-t bg-background py-3 pr-3 text-sm text-muted-foreground" role="rowheader">
                        {r.label}
                      </div>
                      {r.values.map((v, i) => (
                        <div className={cn('border-t border-l px-4 py-3 text-sm', diff && columns.length > 1 ? 'text-heading' : 'text-foreground')} key={i} role="cell">
                          {v || <span className="text-muted-foreground">—</span>}
                        </div>
                      ))}
                      {empty(`r${r.label}`, 'border-t')}
                    </React.Fragment>
                  )
                })}
            </React.Fragment>
          ))}
          {!shown.length && (
            <p className="col-span-full border-t py-6 text-center text-sm text-muted-foreground">Ці товари однакові за всіма параметрами.</p>
          )}
        </div>
      </div>
    </div>
  )
}
