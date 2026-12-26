// A product card of the bundle builder and its controls (variant select, «+ У набір» / «✓ У наборі», − / +), also
// used in the quick look. Uses lib/currency formatUAH, utilities/sizedImage.
'use client'

import { Check, Minus, Plus } from 'lucide-react'
import React from 'react'

import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'
import { tieNumbers } from '@/utilities/tieNumbers'

import type { BundleProduct } from './bundleView'

type Controls = {
  full: boolean
  repeat: number
  /** Units of this product in the set (any variant). */
  units: number
  /** Units of one variant (null: the product without variants). */
  unitsOf: (variant: number | null) => number
  onAdd: (variant: number | null) => void
  onRemove: () => void
  /** The variant offered (null: no variants) and its change. */
  variant: number | null
  onVariant: (variant: number) => void
}

export function ProductTile({
  product: p,
  controls,
  onLook,
}: {
  product: BundleProduct
  controls: Controls
  onLook: () => void
}) {
  const on = controls.units > 0
  const v = p.variants.find((x) => x.id === controls.variant) ?? null
  const image = v?.image ?? p.image
  return (
    <li
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-[calc(var(--radius)*1.2)] border bg-card p-2.5 transition-colors',
        on && 'border-primary shadow-[inset_0_0_0_1px_var(--color-primary)]',
      )}
    >
      <button
        aria-label={`Швидкий перегляд: ${p.title}`}
        className="group relative block aspect-square overflow-hidden rounded-lg bg-muted"
        onClick={onLook}
        type="button"
      >
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            className={cn(
              'size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]',
              !p.inStock && 'opacity-50',
            )}
            loading="lazy"
            src={sizedImage(image, 640)}
          />
        )}
        {on && (
          <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
            <Check className="size-3" /> У наборі{controls.units > 1 ? ` · ${controls.units}` : ''}
          </span>
        )}
        <span className="absolute right-2 bottom-2 rounded-full bg-card/90 px-2 py-0.5 text-[11px] font-medium text-heading opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          Детальніше
        </span>
      </button>
      <span className="line-clamp-3 min-h-15 text-sm leading-5 font-medium text-heading sm:line-clamp-2 sm:min-h-10">
        {tieNumbers(p.title)}
      </span>
      {/* The offered variant's price (variant products), else the product's */}
      <span className="text-sm font-semibold text-heading tabular-nums">
        {formatUAH(v?.price ?? p.price)}
        {/* Counts in the set, its own price stays (an old price is a discount already) */}
        {p.locked && (
          <span className="ml-1.5 text-xs font-normal text-muted-foreground">вже зі знижкою</span>
        )}
      </span>
      <div className="mt-auto min-w-0">
        <TileControls product={p} {...controls} />
      </div>
    </li>
  )
}

/** The variant to add (a select, for products with variants) and the button: «+ У набір» / «✓ У наборі» when each
 *  product goes in once, a − N + stepper when the builder takes repeats or variants; greyed with the reason when it
 *  can't go in. One height in every state. */
export function TileControls({
  product,
  full,
  repeat,
  units,
  unitsOf,
  onAdd,
  onRemove,
  variant,
  onVariant,
}: Controls & { product: BundleProduct }) {
  const chosen = product.variants.find((v) => v.id === variant) ?? null
  const inStock = product.variants.length ? !!chosen?.inStock : product.inStock
  const atLimit = unitsOf(product.variants.length ? variant : null) >= repeat
  const canAdd = inStock && !full && !atLimit
  const simple = repeat === 1 && !product.variants.length
  const reason = !inStock
    ? 'Немає в наявності'
    : full
      ? 'Набір заповнено'
      : atLimit
        ? repeat === 1
          ? 'Цей варіант уже в наборі'
          : `Не більше ${repeat} шт.`
        : ''

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
      {product.variants.length > 0 && (
        <select
          data-floating-avoid=""
          aria-label={`Варіант: ${product.title}`}
          className="h-9 w-full max-w-full min-w-0 truncate rounded-lg border bg-card pr-1 pl-2 text-xs text-heading sm:text-sm"
          onChange={(e) => onVariant(Number(e.target.value))}
          value={variant ?? ''}
        >
          {product.variants.map((v) => (
            <option disabled={!v.inStock} key={v.id} value={v.id}>
              {/* The price is on the tile's price line (the closed select keeps room for the size) */}
              {v.label}
              {v.inStock ? '' : ' (немає)'}
            </option>
          ))}
        </select>
      )}
      {simple ? (
        <button
          data-floating-avoid=""
          aria-pressed={units > 0}
          className={cn(
            'flex h-10 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors',
            units > 0
              ? 'bg-primary text-primary-foreground [@media(hover:hover)]:hover:bg-primary-hover'
              : !canAdd
                ? 'cursor-not-allowed bg-muted text-muted-foreground'
                : 'border border-primary text-primary hover:bg-primary hover:text-primary-foreground',
          )}
          disabled={!units && !canAdd}
          onClick={() => (units > 0 ? onRemove() : onAdd(null))}
          type="button"
        >
          {units > 0 ? (
            <>
              <Check className="size-4" /> У наборі
            </>
          ) : (
            reason || (
              <>
                <Plus className="size-4" /> У набір
              </>
            )
          )}
        </button>
      ) : units > 0 ? (
        // − N +: «+» adds the chosen variant, «−» takes the last added unit of this product out
        <div
          data-floating-avoid=""
          className="flex h-10 items-center justify-between gap-1 rounded-lg bg-primary text-primary-foreground"
        >
          <button
            aria-label={`Прибрати одну: ${product.title}`}
            className="grid h-full w-9 shrink-0 place-items-center rounded-l-(--radius) hover:bg-primary-hover sm:w-10"
            onClick={onRemove}
            type="button"
          >
            <Minus className="size-4" />
          </button>
          {/* Phones: just «× 2» (the photo's badge says «У наборі») */}
          <span
            className="min-w-0 truncate text-sm font-semibold tabular-nums"
            title={reason || undefined}
          >
            <span className="sm:hidden">× {units}</span>
            <span className="max-sm:hidden">У наборі: {units}</span>
          </span>
          <button
            aria-label={`Додати ще: ${product.title}${chosen ? `, ${chosen.label}` : ''}`}
            className="grid h-full w-9 shrink-0 place-items-center rounded-r-(--radius) hover:bg-primary-hover disabled:opacity-40 disabled:hover:bg-transparent sm:w-10"
            disabled={!canAdd}
            onClick={() => onAdd(product.variants.length ? variant : null)}
            title={reason || undefined}
            type="button"
          >
            <Plus className="size-4" />
          </button>
        </div>
      ) : (
        <button
          data-floating-avoid=""
          className={cn(
            'flex h-10 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors',
            canAdd
              ? 'border border-primary text-primary hover:bg-primary hover:text-primary-foreground'
              : 'cursor-not-allowed bg-muted text-muted-foreground',
          )}
          disabled={!canAdd}
          onClick={() => onAdd(product.variants.length ? variant : null)}
          type="button"
        >
          {reason || (
            <>
              <Plus className="size-4" /> У набір
            </>
          )}
        </button>
      )}
    </div>
  )
}
