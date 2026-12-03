// «Швидкий перегляд» of a product from its card (the eye button on desktop): a window with the photos (a sideways
// scroller with dots), rating, price, variant chips (a colour dot on colour variants) (from the product's variants in stock: each chip sets the price),
// a short «Більше — вигідніше» line, «У кошик» (adds and announces like the card's «+») and «Детальніше» to the page.
// Loads the product and its variants from the REST API when opened; a skeleton holds the window's size meanwhile.
// Native <dialog> via components/Promo/PopupDialog. Uses the ecommerce plugin's useCart, PriceTag, Stars.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useId, useState } from 'react'
import { toast } from 'sonner'

import { announceCartAdd } from '@/components/Cart/cartDrawer'
import { PopupDialog } from '@/components/Promo/PopupDialog'
import { PriceTag } from '@/components/product/PriceTag'
import { Stars } from '@/components/reviews/Stars'
import { tiersFor } from '@/lib/quantityBreaks'
import type { Media, Product, Variant, VariantOption } from '@/payload-types'
import { useShopVolume } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'
import { guessSwatch } from '@/lib/swatch'

type Loaded = { product: Product; variants: Variant[] }
// The variant's colour (its colour option's own swatch or a guess from the name), if it has one
const colourOf = (v: Variant) =>
  (v.options ?? []).map((o) => (typeof o === 'object' ? (o as VariantOption & { swatch?: string | null }).swatch?.trim() || guessSwatch((o as VariantOption).label) : undefined)).find(Boolean)

const media = (m: unknown): Media | null => (m && typeof m === 'object' ? (m as Media) : null)
const optionLabel = (v: Variant) =>
  (v.options ?? [])
    .map((o) => (typeof o === 'object' ? (o as VariantOption).label : ''))
    .filter(Boolean)
    .join(' · ') || v.title || ''

export function QuickView({ productId, open, onClose }: { productId: number; open: boolean; onClose: () => void }) {
  const titleId = useId()
  const [data, setData] = useState<Loaded | null>(null)
  const [variantId, setVariantId] = useState<number | null>(null)
  const [slide, setSlide] = useState(0)
  const { addItem, isLoading } = useCart()
  const volume = useShopVolume()

  useEffect(() => {
    if (!open || data) return
    let live = true
    Promise.all([
      fetch(`/api/products/${productId}?depth=1`).then((r) => r.json()),
      fetch(`/api/variants?where[product][equals]=${productId}&where[inventory][greater_than]=0&depth=1&limit=50`).then((r) => r.json()),
    ])
      .then(([product, v]) => {
        if (!live) return
        const variants = (v?.docs ?? []) as Variant[]
        setData({ product, variants })
        setVariantId(variants[0]?.id ?? null)
      })
      .catch(() => live && toast.error('Не вдалося завантажити товар'))
    return () => {
      live = false
    }
  }, [open, data, productId])

  const p = data?.product
  const images = (p?.gallery ?? []).map((g) => media(g.image)).filter((m): m is Media => !!m?.url)
  const variant = data?.variants.find((v) => v.id === variantId) ?? null
  const price = variant?.priceInUAH ?? p?.priceInUAH
  const compareAt = variant ? variant.compareAtPriceInUAH : p?.compareAtPriceInUAH
  const tiers = p ? tiersFor(p, volume).tiers.filter((t) => t.percent > 0) : []

  async function add() {
    if (!p) return
    try {
      await addItem({ product: p.id, variant: variant?.id ?? undefined }, 1)
      onClose()
      announceCartAdd({ productId: p.id, title: p.title, image: images[0]?.url ?? null, options: variant ? optionLabel(variant) : undefined, price: price ?? 0, quantity: 1 })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    }
  }

  return (
    <PopupDialog className="w-[min(92vw,920px)]" labelledBy={titleId} onClose={onClose} open={open}>
      <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-8">
        <div className="min-w-0">
          <div
            className="flex aspect-square snap-x snap-mandatory overflow-x-auto rounded-[var(--radius)] bg-secondary [scrollbar-width:none]"
            onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
          >
            {p ? (
              images.map((m, i) => (
                <div className="relative aspect-square w-full shrink-0 snap-start" key={m.id}>
                  <Image alt={i === 0 ? m.alt || p.title : ''} className="object-cover" fill sizes="(min-width: 768px) 440px, 90vw" src={m.url!} />
                </div>
              ))
            ) : (
              <div className="aspect-square w-full animate-pulse bg-muted" />
            )}
          </div>
          {images.length > 1 && (
            <div aria-hidden className="mt-3 flex justify-center gap-1.5">
              {images.map((m, i) => (
                <span className={cn('h-1.5 rounded-full transition-all', i === slide ? 'w-5 bg-primary' : 'w-1.5 bg-border')} key={m.id} />
              ))}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {p ? (
            <>
              <h2 className="text-[26px] leading-tight text-heading" id={titleId}>
                {p.title}
              </h2>
              {(p.ratingCount ?? 0) > 0 && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Stars value={p.ratingAvg ?? 0} /> {String(p.ratingAvg ?? 0).replace('.', ',')} · {p.ratingCount} відгуків
                </p>
              )}
              <div className="min-h-9">
                <PriceTag badge compareAt={compareAt} prefix={p.enableVariants && !variant ? 'від' : undefined} price={price} size="lg" />
              </div>
              {data && data.variants.length > 0 && (
                <div aria-label="Варіант" className="flex flex-wrap gap-2" role="group">
                  {data.variants.map((v) => (
                    <button
                      aria-pressed={v.id === variantId}
                      className={cn(
                        'inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors',
                        v.id === variantId ? 'border-heading bg-heading text-background' : 'bg-card text-heading hover:border-heading',
                      )}
                      key={v.id}
                      onClick={() => setVariantId(v.id)}
                      type="button"
                    >
                      {/* A colour option shows its swatch (lib/swatch) */}
                      {colourOf(v) && <span aria-hidden className="size-3.5 shrink-0 rounded-full border border-black/15" style={{ background: colourOf(v) }} />}
                      {optionLabel(v)}
                    </button>
                  ))}
                </div>
              )}
              {tiers.length > 0 && (
                <p className="rounded-[var(--radius)] bg-muted px-3 py-2 text-sm text-heading">
                  Більше — вигідніше: {tiers.map((t) => `від ${t.quantity} шт. −${t.percent}%`).join(', ')}
                </p>
              )}
              <div className="mt-auto grid gap-2 sm:grid-cols-2">
                <button
                  className="h-12 rounded-[var(--radius)] bg-primary px-5 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
                  disabled={isLoading || (p.enableVariants === true && !variant)}
                  onClick={add}
                  type="button"
                >
                  {p.enableVariants && !variant ? 'Немає в наявності' : 'У кошик'}
                </button>
                <Link
                  className="flex h-12 items-center justify-center rounded-[var(--radius)] border bg-card px-5 font-medium text-heading transition-colors hover:border-primary hover:text-primary"
                  href={`/products/${p.slug}${variant ? `?variant=${variant.id}` : ''}`}
                  onClick={onClose}
                >
                  Детальніше
                </Link>
              </div>
            </>
          ) : (
            <div aria-busy className="grid gap-3">
              <div className="h-8 w-4/5 animate-pulse rounded bg-muted" />
              <div className="h-5 w-1/3 animate-pulse rounded bg-muted" />
              <div className="h-9 w-1/2 animate-pulse rounded bg-muted" />
              <div className="mt-24 h-12 w-full animate-pulse rounded bg-muted" />
            </div>
          )}
        </div>
      </div>
    </PopupDialog>
  )
}
