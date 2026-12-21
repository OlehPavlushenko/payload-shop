// Pieces of the /compare table (./CompareTable): the empty state («Тут поки порожньо» / «Відкриваємо…»), the
// «Лише відмінності» switch, a product's column head (photo, title, price, rating, «У кошик» / «Обрати варіант», «×»)
// and the compact row of the products that sticks under the header on desktops. Uses components/product/PriceTag,
// components/reviews/Stars, lib/currency formatUAH, utilities/sizedImage and lucide-react.
'use client'

import { ArrowRightLeft, X } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { PriceTag } from '@/components/product/PriceTag'
import { Stars } from '@/components/reviews/Stars'
import { formatUAH } from '@/lib/currency'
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

/** No products in the link: the list picked in this browser is opening, or there is none yet. */
export function CompareEmpty({ opening }: { opening: boolean }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-muted text-heading">
        <ArrowRightLeft className="size-6" />
      </span>
      <h2 className="text-xl font-semibold text-heading">
        {opening ? 'Відкриваємо…' : 'Тут поки порожньо'}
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

/** «Лише відмінності»: hides the rows where every product has the same value. */
export function DiffSwitch({ onlyDiff, toggle }: { onlyDiff: boolean; toggle: () => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-heading">
      <input
        checked={onlyDiff}
        className="peer sr-only"
        onChange={toggle}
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
  )
}

/** A product's column head. */
export function ProductHead({
  c,
  adding,
  onAdd,
  onRemove,
}: {
  c: CompareColumn
  adding: boolean
  onAdd: () => void
  onRemove: () => void
}) {
  return (
    <div className="relative flex flex-col gap-2 border-l px-4 pb-5" role="columnheader">
      <button
        aria-label={`Прибрати: ${c.title}`}
        className="absolute top-2 right-3 z-10 flex size-8 items-center justify-center rounded-full bg-card text-muted-foreground shadow-sm hover:text-heading"
        onClick={onRemove}
        type="button"
      >
        <X className="size-4" />
      </button>
      <Link
        className="block aspect-square overflow-hidden rounded-lg bg-secondary"
        href={`/products/${c.slug}`}
      >
        {c.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt={c.title} className="size-full object-cover" src={sizedImage(c.image, 384)} />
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
          disabled={!c.inStock || adding}
          onClick={onAdd}
          type="button"
        >
          <span className={adding ? 'invisible' : undefined}>
            {c.inStock ? 'У кошик' : 'Немає в наявності'}
          </span>
          {adding && <span className="absolute inset-0 grid place-items-center">Додаємо…</span>}
        </button>
      )}
    </div>
  )
}

/** Desktops: the products in a compact row under the header once their cards have scrolled away (no height of its
 * own: nothing moves when it shows). */
export function PinnedRow({
  columns,
  cols,
  free,
  pinned,
}: {
  columns: CompareColumn[]
  /** The table's grid columns */
  cols: string
  /** Empty places after the products */
  free: number
  pinned: boolean
}) {
  return (
    <div
      aria-hidden={!pinned}
      className="sticky z-20 h-0"
      style={{ top: 'calc(var(--sticky-top, 16px) - 16px)' }}
    >
      <div
        className={cn(
          'grid border-b bg-background/95 shadow-[0_10px_24px_-18px_rgb(0_0_0/0.35)] backdrop-blur transition-[opacity,translate] duration-200',
          pinned ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0',
        )}
        inert={!pinned}
        style={{ gridTemplateColumns: cols }}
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
  )
}
