// Variant options grouped by type («Колір: Синій»): a colour type as round swatches (the option's own gallery photo
// when there is one — ./variantPhotos — else its «Колір для фільтра» or a colour guessed from its name, lib/swatch; the chosen one ringed in green), other types as pills (the
// chosen one filled green). An option only in another combination is dimmed (a click switches the rest); sold out
// everywhere is crossed out (still clickable: it jumps to the closest variant). The choice lives in the URL (?variant=…); uses useProductSelection and
// ./ProductParams selectProductParams (the address changes without a server request). A colour already in the cart (with the other chosen options) gets a small green check.
'use client'

import type { Product } from '@/payload-types'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check } from 'lucide-react'
import Image from 'next/image'

import { isColourType, swatchBackground } from '@/lib/swatch'
import { cn } from '@/utilities/cn'
import { selectProductParams } from './ProductParams'
import React from 'react'

import { useVariantDisplay } from '@/providers/ShopSettings'

import { useProductSelection } from './useProductSelection'
import { optionPhotos, photoFor } from './variantPhotos'

// What an option's tooltip says: in stock, only in another combination, or sold out
const note = (label: string, available: boolean, elsewhere: boolean) =>
  available ? label : elsewhere ? `${label} — є в іншому варіанті` : `${label} — немає в наявності`

export function VariantSelector({ product }: { product: Product }) {
  const { hasVariants, groups } = useProductSelection(product)
  const photos = optionPhotos(product.gallery)
  const { swatchFor } = useVariantDisplay()
  // Variants of this product already in the cart, as their option ids
  const { cart } = useCart()
  const variants = (product.variants?.docs ?? []).filter((v) => !!v && typeof v === 'object') as {
    id: number
    options?: unknown[] | null
  }[]
  const idOf = (x: unknown) => String(x && typeof x === 'object' ? (x as { id: unknown }).id : x)
  const inCart = (cart?.items ?? [])
    .filter((i) => idOf(i.product) === String(product.id) && i.variant)
    .map((i) => variants.find((v) => String(v.id) === idOf(i.variant)))
    .filter(Boolean)
    .map((v) => (v!.options ?? []).map(idOf))
  const chosenIds = groups.map((g) => g.chosen && String(g.chosen.id)).filter(Boolean) as string[]
  // This option with the other chosen options is in the cart
  const inCartWith = (typeOptionIds: string[], optionId: string) =>
    inCart.some(
      (ids) =>
        ids.includes(optionId) &&
        chosenIds.filter((c) => !typeOptionIds.includes(c)).every((c) => ids.includes(c)),
    )

  if (!hasVariants) return null

  return (
    <div className="flex flex-col gap-5">
      {groups.map(({ type, options, chosen }) => {
        const labelID = `variant-type-${type.id}`
        // Photo swatches only when the shop chose «фото варіанта» for this type
        const photo = (id: number | string) =>
          swatchFor(type.name) === 'photo' ? photoFor(photos, id) : undefined
        const swatchOf = (o: { label: string; swatch?: string | null }) =>
          swatchBackground(o.swatch, o.label)
        // A colour type whose options all have a colour: circles instead of pills
        // A colour type: circles — the option's own photo when the gallery has one, else its colour
        const colours =
          isColourType(type.label) &&
          options.every(({ option }) => photo(option.id) || swatchOf(option as never))
        return (
          <div data-floating-avoid key={type.id}>
            <p className="mb-2.5 text-sm text-foreground" id={labelID}>
              <span className="font-semibold text-heading">{type.label}:</span> {chosen?.label}
            </p>
            {colours ? (
              <div aria-labelledby={labelID} className="flex flex-wrap gap-3" role="group">
                {options.map(({ option, active, available, elsewhere, href }) => (
                  <button
                    aria-label={note(option.label, available, elsewhere)}
                    aria-pressed={active}
                    className={cn(
                      'group relative grid size-11 place-items-center rounded-full outline-none transition-shadow',
                      'focus-visible:ring-[3px] focus-visible:ring-ring/50',
                      active
                        ? 'ring-2 ring-primary ring-offset-2 ring-offset-background'
                        : 'hover:ring-2 hover:ring-border hover:ring-offset-2 hover:ring-offset-background',
                    )}
                    key={option.id}
                    onClick={() => selectProductParams(href)}
                    title={note(option.label, available, elsewhere)}
                    type="button"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'relative size-full overflow-hidden rounded-full border border-black/10 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.35)]',
                        !available && 'opacity-45',
                      )}
                      style={{ background: swatchOf(option as never) ?? 'var(--color-muted)' }}
                    >
                      {photo(option.id) && (
                        // The variant's photo, zoomed on the product (sizes: 48 px × 1.6 zoom × 1.5 for a 3:2 photo, else it is blurry)
                        <Image
                          alt=""
                          className="scale-[1.6] object-cover"
                          fill
                          sizes="116px"
                          src={photo(option.id)!.url}
                        />
                      )}
                    </span>
                    {inCartWith(
                      options.map((o) => String(o.option.id)),
                      String(option.id),
                    ) && (
                      <span
                        aria-hidden
                        className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-background"
                        title="Уже в кошику"
                      >
                        <Check className="size-2.5" strokeWidth={3} />
                      </span>
                    )}
                    {/* Sold out everywhere: a diagonal line across the circle (only in another combination: dimmed) */}
                    {!available && !elsewhere && (
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-1 rotate-45 border-t-2 border-muted-foreground/70 origin-center top-1/2 h-0"
                      />
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <div aria-labelledby={labelID} className="flex flex-wrap gap-2" role="group">
                {options.map(({ option, active, available, elsewhere, href }) => (
                  <button
                    aria-pressed={active}
                    className={cn(
                      'h-10 rounded-[10px] border px-4 text-sm transition-colors outline-none',
                      'focus-visible:ring-[3px] focus-visible:ring-ring/50',
                      active
                        ? 'border-primary bg-primary font-medium text-primary-foreground'
                        : 'border-border bg-card text-heading hover:border-primary',
                      !available && !elsewhere && 'line-through decoration-1',
                      !available && !active && 'text-muted-foreground opacity-70',
                    )}
                    key={option.id}
                    onClick={() => selectProductParams(href)}
                    title={available ? undefined : note(option.label, available, elsewhere)}
                    type="button"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
