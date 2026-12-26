// Two pieces of the «Збери свій набір» builder (./BundleBuilder): the phones' bottom bar (mini slots, «N з M», the
// discount and a gift mark, the total, «Ще N» / «У кошик» / «Зберегти» / «До кошика»; a tap on the slots opens the
// set as a sheet) and the quick look at a product (photo, price, short text, link, the tile's controls). Uses
// ./bundleView, ui/dialog, lib/currency formatUAH, Cart/cartDrawer and lucide-react.
'use client'

import { ChevronUp, Gift } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import type { BundleProduct, BundleVariant } from './bundleView'

/** Phones and tablets: the set as one compact bar at the bottom. */
export function PhoneBar({
  chosen,
  count,
  ctaOff,
  done,
  editing,
  first,
  gift,
  hint,
  max,
  onAdd,
  onOpen,
  percent,
  total,
}: {
  chosen: ({ image?: string | null } | undefined)[]
  count: number
  ctaOff: boolean
  done: boolean
  editing: boolean
  /** The first tier: below its count the button says «Ще N» */
  first: { count: number }
  gift: boolean
  hint: React.ReactNode
  max: number
  onAdd: () => void
  onOpen: () => void
  percent: number
  total: number
}) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-card px-[clamp(1rem,4vw,3rem)] pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-18px_rgb(0_0_0/0.35)] lg:hidden"
      data-floating-bottom
    >
      {/* In line with the page (the same side padding as .container) */}
      <div>
        <p aria-live="polite" className="mb-2 truncate text-xs font-medium text-heading">
          {done ? 'Набір у кошику ✓' : hint}
        </p>
        <div className="flex items-center gap-3">
          <button
            aria-label="Показати набір"
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            onClick={onOpen}
            type="button"
          >
            {/* Seven circles leave no room for a four-digit sum on phones: they overlap more */}
            <span
              className={cn(
                'flex shrink-0 -space-x-2 max-[379px]:-space-x-3.5',
                max > 6 && 'max-[479px]:-space-x-4',
              )}
            >
              {Array.from({ length: max }, (_, i) => {
                const p = chosen[i]
                return p?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt=""
                    className="size-8 rounded-full border-2 border-card bg-muted object-cover"
                    key={i}
                    src={sizedImage(p.image, 64)}
                  />
                ) : (
                  <span
                    className={cn(
                      'size-8 rounded-full border-2',
                      p
                        ? 'border-card bg-primary'
                        : 'border-dashed border-muted-foreground/40 bg-card',
                    )}
                    key={i}
                  />
                )
              })}
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                {count} з {max}
                {percent > 0 && <b className="ml-1 text-sale">−{percent}%</b>}
                {gift && (
                  <Gift
                    aria-label="Подарунок"
                    className="ml-1.5 inline size-3.5 align-[-2px] text-primary"
                  />
                )}
              </span>
              <b className="text-base whitespace-nowrap text-heading tabular-nums">
                {formatUAH(total)}
              </b>
            </span>
            <ChevronUp
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground max-[379px]:hidden"
            />
          </button>
          {done ? (
            <button
              className="h-11 w-28 shrink-0 rounded-lg border border-primary text-sm font-semibold text-primary"
              onClick={openCartDrawer}
              type="button"
            >
              До кошика
            </button>
          ) : (
            <button
              className="h-11 w-28 shrink-0 rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-colors disabled:opacity-60 [@media(hover:hover)]:hover:bg-primary-hover [@media(hover:hover)]:disabled:hover:bg-primary"
              disabled={ctaOff}
              onClick={onAdd}
              type="button"
            >
              {count < first.count ? `Ще ${first.count - count}` : editing ? 'Зберегти' : 'У кошик'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** The quick look at a product from its tile's photo. */
export function LookDialog({
  look,
  lookVariant,
  onClose,
  controls,
}: {
  look: BundleProduct | null
  lookVariant: BundleVariant | null | undefined
  onClose: () => void
  /** The tile's controls (./ProductTile TileControls) for the product shown */
  controls: React.ReactNode
}) {
  return (
    <Dialog onOpenChange={(o) => !o && onClose()} open={!!look}>
      <DialogContent className="max-w-[min(720px,calc(100%-2rem))] gap-0 overflow-hidden p-0 sm:grid sm:grid-cols-2">
        {look && (
          <>
            <div className="relative aspect-square bg-muted sm:aspect-auto sm:min-h-[340px]">
              {(lookVariant?.image ?? look.image) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt=""
                  className="absolute inset-0 size-full object-cover"
                  src={sizedImage((lookVariant?.image ?? look.image)!, 640)}
                />
              )}
            </div>
            <div className="flex flex-col gap-3 p-5 sm:p-6">
              <DialogTitle className="pr-6 font-heading text-xl leading-tight text-heading">
                {look.title}
              </DialogTitle>
              <p className="text-lg font-semibold text-heading tabular-nums">
                {formatUAH(lookVariant?.price ?? look.price)}
              </p>
              <DialogDescription className="line-clamp-6 text-sm leading-relaxed text-muted-foreground">
                {look.text || 'Опис — на сторінці товару.'}
              </DialogDescription>
              <Link
                className="text-sm font-medium text-primary hover:underline"
                href={`/products/${look.slug}`}
              >
                Детальніше про товар →
              </Link>
              <div className="mt-auto pt-2">{controls}</div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
