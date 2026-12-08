// «Швидкий перегляд» of a product from its card (the eye button on desktop): a window with the photos, the brand
// above the title (a link to its page) (a sideways
// scroller with dots), rating, price, the variant options grouped by type like the product page («Колір: Синій» as
// round swatches — the option's photo when the gallery has one, a check when already in the cart — other types as
// pills; combinations not in stock crossed out; the photo follows the chosen colour),
// a short description (the SEO text, else the start of the description), the product's features as chips
// («Веган», «Без цукру»), up to 3 key specs, a short «Більше — вигідніше» line, stock («В наявності» / «Залишилось N»)
// with the delivery date (product/DeliveryEstimate), a quantity stepper beside «У кошик» (adds that many and announces
// like the card's «+») and «Детальніше про товар» to the page.
// Loads the product and its variants from the REST API when opened; a skeleton holds the window's size meanwhile.
// Native <dialog> via components/Promo/PopupDialog. Uses the ecommerce plugin's useCart, PriceTag, Stars.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { announceCartAdd } from '@/components/Cart/cartDrawer'
import { PopupDialog } from '@/components/Promo/PopupDialog'
import { PriceTag } from '@/components/product/PriceTag'
import { Stars } from '@/components/reviews/Stars'
import { tiersFor } from '@/lib/quantityBreaks'
import type { Category, Media, Product, Variant, VariantOption } from '@/payload-types'
import { useShopVolume, useVariantDisplay } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'
import { isColourType, swatchBackground } from '@/lib/swatch'
import { optionPhotos, photoFor as photoOf } from '@/components/product/variantPhotos'
import { Check, Minus, Plus } from 'lucide-react'

import { DeliveryEstimate } from '@/components/product/DeliveryEstimate'
import { FEATURE_OPTIONS } from '@/lib/productFilters'
import { closeOnLink } from '@/utilities/closeOnLink'

type Loaded = { product: Product; variants: Variant[] }
type Opt = VariantOption & { swatch?: string | null }
type Group = { id: number; name: string; label: string; colour: boolean; options: Opt[] }
const optOf = (o: unknown): Opt | null => (o && typeof o === 'object' ? (o as Opt) : null)
const typeOf = (o: Opt) =>
  typeof o.variantType === 'object' && o.variantType ? o.variantType : null
const swatchOf = (o: Opt) => swatchBackground(o.swatch, o.label)
const optionIds = (v: Variant) =>
  (v.options ?? []).map((o) => optOf(o)?.id).filter((x): x is number => !!x)

// The variant types of these variants with their options, in the order they first appear
function groupsOf(
  variants: Variant[],
  gallery: Product['gallery'] | undefined,
  swatchFor: (name?: string | null) => string,
): Group[] {
  const photos = optionPhotos(gallery)
  const groups = new Map<number, Group>()
  for (const v of variants)
    for (const raw of v.options ?? []) {
      const o = optOf(raw)
      const t = o && typeOf(o)
      if (!o || !t) continue
      const g = groups.get(t.id) ?? {
        id: t.id,
        name: t.name,
        label: t.label,
        colour: false,
        options: [],
      }
      if (!g.options.some((x) => x.id === o.id)) g.options.push(o)
      groups.set(t.id, g)
    }
  // Options in the admin's order (as on the product page)
  return [...groups.values()].map((g) => ({
    ...g,
    options: [...g.options].sort((a, b) => a.id - b.id),
    colour:
      isColourType(g.label) &&
      g.options.every(
        (o) => (swatchFor(g.name) === 'photo' && photoOf(photos, o.id)) || swatchOf(o),
      ),
  }))
}

// The visible text of a Lexical rich text (its text nodes, paragraphs joined by spaces)
function plainText(node: unknown): string {
  const n = node as { text?: string; children?: unknown[]; root?: unknown } | null
  if (!n) return ''
  if (n.root) return plainText(n.root)
  if (typeof n.text === 'string') return n.text
  return (n.children ?? []).map(plainText).join(' ').replace(/\s+/g, ' ').trim()
}
// Specs a buyer weighs first (amount, course); the rest only to fill up to 3
const SPEC_LATER = /країна|термін|склад|виробник/i
const featureLabel = (v: string) => FEATURE_OPTIONS.find((o) => o.value === v)?.label ?? v

const media = (m: unknown): Media | null => (m && typeof m === 'object' ? (m as Media) : null)
const optionLabel = (v: Variant) =>
  (v.options ?? [])
    .map((o) => (typeof o === 'object' ? (o as VariantOption).label : ''))
    .filter(Boolean)
    .join(' · ') ||
  v.title ||
  ''

export function QuickView({
  productId,
  open,
  onClose,
}: {
  productId: number
  open: boolean
  onClose: () => void
}) {
  const titleId = useId()
  const [data, setData] = useState<Loaded | null>(null)
  // The chosen option per variant type
  const [chosen, setChosen] = useState<Record<number, number>>({})
  const track = useRef<HTMLDivElement>(null)
  const [slide, setSlide] = useState(0)
  const [qty, setQty] = useState(1)
  const { addItem, isLoading, cart } = useCart()
  const volume = useShopVolume()

  useEffect(() => {
    if (!open || data) return
    let live = true
    Promise.all([
      fetch(`/api/products/${productId}?depth=1`).then((r) => r.json()),
      fetch(
        `/api/variants?where[product][equals]=${productId}&where[inventory][greater_than]=0&depth=2&limit=50&sort=id`,
      ).then((r) => r.json()),
    ])
      .then(([product, v]) => {
        if (!live) return
        const variants = (v?.docs ?? []) as Variant[]
        setData({ product, variants })
        // Start where the card does: the colour of the product's first photo (the card shows it), the cheapest
        // size of it; else the cheapest variant in stock (the list comes in the admin's order, oldest first)
        const cover = (product?.gallery ?? []).find(
          (g: { image?: unknown }) => g.image,
        )?.variantOption
        const coverId = typeof cover === 'object' ? cover?.id : cover
        const cheapest = (list: Variant[]) =>
          [...list].sort((a, b) => (a.priceInUAH ?? 0) - (b.priceInUAH ?? 0) || a.id - b.id)[0]
        const first =
          cheapest(coverId ? variants.filter((x) => optionIds(x).includes(coverId)) : []) ??
          cheapest(variants)
        if (first) {
          const start: Record<number, number> = {}
          for (const raw of first.options ?? []) {
            const o = optOf(raw)
            const t = o && typeOf(o)
            if (o && t) start[t.id] = o.id
          }
          setChosen(start)
        }
      })
      .catch(() => live && toast.error('Не вдалося завантажити товар'))
    return () => {
      live = false
    }
  }, [open, data, productId])

  const p = data?.product
  const images = (p?.gallery ?? []).map((g) => media(g.image)).filter((m): m is Media => !!m?.url)
  const { swatchFor } = useVariantDisplay()
  const groups = useMemo(
    () => groupsOf(data?.variants ?? [], data?.product.gallery, swatchFor),
    [data, swatchFor],
  )
  const photos = useMemo(() => optionPhotos(data?.product.gallery), [data])
  const picked = Object.values(chosen)
  // The product's brand (a brand category), shown above the title
  const brand =
    (p?.categories ?? []).find(
      (c): c is Category =>
        typeof c === 'object' && !!c && (c as Category).kind === 'brand' && !!(c as Category).slug,
    ) ?? null
  const variant =
    data?.variants.find(
      (v) => picked.length > 0 && picked.every((id) => optionIds(v).includes(id)),
    ) ?? null
  // Variants of this product in the cart (their option ids): a check on the options already there
  const cartIds = (cart?.items ?? [])
    .map((i) => (typeof i.variant === 'object' ? i.variant?.id : i.variant))
    .map((id) => data?.variants.find((v) => v.id === id))
    .filter((v): v is Variant => !!v)
    .map(optionIds)
  const inCartWith = (g: Group, o: Opt) =>
    cartIds.some(
      (ids) =>
        ids.includes(o.id) &&
        groups.every((x) => x.id === g.id || !chosen[x.id] || ids.includes(chosen[x.id])),
    )
  // A combination of this option with the other chosen ones is in stock
  const available = (g: Group, o: Opt) =>
    (data?.variants ?? []).some((v) => {
      const ids = optionIds(v)
      return (
        ids.includes(o.id) &&
        groups.every((x) => x.id === g.id || !chosen[x.id] || ids.includes(chosen[x.id]))
      )
    })
  function choose(g: Group, o: Opt) {
    const next = { ...chosen, [g.id]: o.id }
    const exact = (data?.variants ?? []).some((v) =>
      Object.values(next).every((id) => optionIds(v).includes(id)),
    )
    if (!exact) {
      // Jump to a variant with this option that is in stock
      const v = (data?.variants ?? []).find((x) => optionIds(x).includes(o.id))
      if (v)
        for (const raw of v.options ?? []) {
          const op = optOf(raw)
          const t = op && typeOf(op)
          if (op && t) next[t.id] = op.id
        }
    }
    setChosen(next)
  }
  // The photo of the chosen colour (a gallery photo tied to a chosen option)
  const gallery = data?.product.gallery ?? []
  const photoFor = gallery
    .filter((g) => !!media(g.image)?.url)
    .findIndex((g) => {
      const id = typeof g.variantOption === 'object' ? g.variantOption?.id : g.variantOption
      return !!id && picked.includes(id)
    })
  useEffect(() => {
    const el = track.current
    if (!el || photoFor < 0) return
    el.scrollTo({ left: photoFor * el.clientWidth, behavior: 'smooth' })
  }, [photoFor])
  const price = variant?.priceInUAH ?? p?.priceInUAH
  const compareAt = variant ? variant.compareAtPriceInUAH : p?.compareAtPriceInUAH
  const tiers = p ? tiersFor(p, volume).tiers.filter((t) => t.percent > 0) : []
  const about = p ? p.meta?.description || plainText(p.description) : ''
  const specs = (p?.specs ?? [])
    .filter((x) => x.name && x.value)
    .sort((a, b) => Number(SPEC_LATER.test(a.name)) - Number(SPEC_LATER.test(b.name)))
    .slice(0, 3)
  const stock = variant ? (variant.inventory ?? 0) : (p?.inventory ?? 0)
  const canBuy = !!p && (p.enableVariants ? !!variant : stock > 0)
  const maxQty = Math.max(1, Math.min(stock || 1, 99))

  async function add() {
    if (!p) return
    try {
      await addItem({ product: p.id, variant: variant?.id ?? undefined }, qty)
      setQty(1)
      onClose()
      announceCartAdd({
        productId: p.id,
        title: p.title,
        image: images[0]?.url ?? null,
        options: variant ? optionLabel(variant) : undefined,
        price: price ?? 0,
        quantity: qty,
        categories: p.categories,
      })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    }
  }

  return (
    <PopupDialog className="w-[min(92vw,920px)]" labelledBy={titleId} onClose={onClose} open={open}>
      {/* «Детальніше про товар» (or any link) closes the window — also on that product's own page */}
      <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-8" onClickCapture={closeOnLink(onClose)}>
        <div className="min-w-0">
          <div
            ref={track}
            className="flex aspect-square snap-x snap-mandatory overflow-x-auto rounded-[var(--radius)] bg-secondary [scrollbar-width:none]"
            onScroll={(e) =>
              setSlide(
                Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)),
              )
            }
          >
            {p ? (
              images.map((m, i) => (
                <div className="relative aspect-square w-full shrink-0 snap-start" key={m.id}>
                  <Image
                    alt={i === 0 ? m.alt || p.title : ''}
                    className="object-cover"
                    fill
                    sizes="(min-width: 768px) 440px, 90vw"
                    src={m.url!}
                  />
                </div>
              ))
            ) : (
              <div className="aspect-square w-full animate-pulse bg-muted" />
            )}
          </div>
          {images.length > 1 && (
            <div aria-hidden className="mt-3 flex justify-center gap-1.5">
              {images.map((m, i) => (
                <span
                  className={cn(
                    'h-1.5 rounded-full transition-all',
                    i === slide ? 'w-5 bg-primary' : 'w-1.5 bg-border',
                  )}
                  key={m.id}
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {p ? (
            <>
              {brand && (
                <Link
                  className="-mb-2 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase hover:text-primary"
                  href={`/brands/${brand.slug}`}
                  onClick={onClose}
                >
                  {brand.title}
                </Link>
              )}
              <h2 className="text-[26px] leading-tight text-heading" id={titleId}>
                {p.title}
              </h2>
              {(p.ratingCount ?? 0) > 0 && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Stars value={p.ratingAvg ?? 0} /> {String(p.ratingAvg ?? 0).replace('.', ',')} ·{' '}
                  {p.ratingCount} відгуків
                </p>
              )}
              <div className="min-h-9">
                <PriceTag
                  badge
                  compareAt={compareAt}
                  prefix={p.enableVariants && !variant ? 'від' : undefined}
                  price={price}
                  size="lg"
                />
              </div>
              {about && (
                <p className="line-clamp-3 text-[15px] leading-relaxed text-foreground">{about}</p>
              )}
              {(p.features?.length ?? 0) > 0 && (
                <ul aria-label="Особливості" className="flex flex-wrap gap-1.5">
                  {p.features!.map((f) => (
                    <li
                      className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[13px] font-medium text-heading"
                      key={f}
                    >
                      <Check aria-hidden className="size-3.5 text-primary" strokeWidth={2.5} />
                      {featureLabel(f)}
                    </li>
                  ))}
                </ul>
              )}
              {specs.length > 0 && (
                <dl className="divide-y border-y text-sm">
                  {specs.map((x) => (
                    <div className="flex justify-between gap-4 py-2" key={x.id ?? x.name}>
                      <dt className="text-muted-foreground">{x.name}</dt>
                      <dd className="text-right font-medium text-heading">
                        {x.value}
                        {x.unit ? ` ${x.unit}` : ''}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {groups.map((g) => {
                const current = g.options.find((o) => o.id === chosen[g.id])
                return (
                  <div key={g.id}>
                    <p className="mb-2 text-sm text-foreground">
                      <span className="font-semibold text-heading">{g.label}:</span>{' '}
                      {current?.label}
                    </p>
                    <div
                      aria-label={g.label}
                      className={cn('flex flex-wrap', g.colour ? 'gap-2.5' : 'gap-2')}
                      role="group"
                    >
                      {g.options.map((o) => {
                        const on = chosen[g.id] === o.id
                        const can = available(g, o)
                        return g.colour ? (
                          <button
                            aria-label={can ? o.label : `${o.label} — немає в наявності`}
                            aria-pressed={on}
                            className={cn(
                              'relative size-9 rounded-full transition-shadow',
                              on
                                ? 'ring-2 ring-primary ring-offset-2 ring-offset-background'
                                : 'hover:ring-2 hover:ring-border hover:ring-offset-2 hover:ring-offset-background',
                            )}
                            key={o.id}
                            onClick={() => choose(g, o)}
                            title={o.label}
                            type="button"
                          >
                            <span
                              aria-hidden
                              className={cn(
                                'relative block size-full overflow-hidden rounded-full border border-black/10',
                                !can && 'opacity-40',
                              )}
                              style={{ background: swatchOf(o) ?? 'var(--color-muted)' }}
                            >
                              {swatchFor(g.name) === 'photo' && photoOf(photos, o.id) && (
                                <Image
                                  alt=""
                                  className="scale-[1.6] object-cover"
                                  fill
                                  sizes="40px"
                                  src={photoOf(photos, o.id)!.url}
                                />
                              )}
                            </span>
                            {inCartWith(g, o) && (
                              <span
                                aria-hidden
                                className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-background"
                                title="Уже в кошику"
                              >
                                <Check className="size-2.5" strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        ) : (
                          <button
                            aria-pressed={on}
                            className={cn(
                              'h-9 rounded-full border px-3.5 text-sm transition-colors',
                              // The product page's look: the chosen size in the accent green
                              on
                                ? 'border-primary bg-primary font-medium text-primary-foreground'
                                : 'border-border bg-card text-heading hover:border-primary',
                              !can && !on && 'text-muted-foreground line-through opacity-60',
                            )}
                            key={o.id}
                            onClick={() => choose(g, o)}
                            type="button"
                          >
                            {o.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
              {tiers.length > 0 && (
                <p className="rounded-[var(--radius)] bg-muted px-3 py-2 text-sm text-heading">
                  Більше — вигідніше:{' '}
                  {tiers.map((t) => `від ${t.quantity} шт. −${t.percent}%`).join(', ')}
                </p>
              )}
              <div className="grid gap-1">
                <p className="flex items-center gap-2 text-sm">
                  <span
                    aria-hidden
                    className={cn(
                      'size-2 rounded-full',
                      !canBuy ? 'bg-muted-foreground' : stock <= 5 ? 'bg-[#e0a526]' : 'bg-primary',
                    )}
                  />
                  <span className="font-medium text-heading">
                    {!canBuy
                      ? 'Немає в наявності'
                      : stock <= 5
                        ? `Залишилось ${stock} шт.`
                        : 'В наявності'}
                  </span>
                </p>
                {canBuy && <DeliveryEstimate compact />}
              </div>
              <div className="mt-auto grid gap-3">
                <div className="flex gap-2">
                  <div className="flex h-12 shrink-0 items-center rounded-[var(--radius)] border bg-card">
                    <button
                      aria-label="Менше"
                      className="grid h-full w-10 place-items-center text-heading transition-colors hover:text-primary disabled:opacity-40"
                      disabled={qty <= 1}
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      type="button"
                    >
                      <Minus className="size-4" />
                    </button>
                    <span
                      aria-live="polite"
                      className="w-7 text-center font-semibold text-heading tabular-nums"
                    >
                      {qty}
                    </span>
                    <button
                      aria-label="Більше"
                      className="grid h-full w-10 place-items-center text-heading transition-colors hover:text-primary disabled:opacity-40"
                      disabled={qty >= maxQty}
                      onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                      type="button"
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <button
                    className="h-12 flex-1 rounded-[var(--btn-radius)] bg-primary px-5 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
                    disabled={isLoading || !canBuy}
                    onClick={add}
                    type="button"
                  >
                    {canBuy ? 'У кошик' : 'Немає в наявності'}
                  </button>
                </div>
                <Link
                  className="justify-self-center text-sm font-semibold text-heading underline decoration-heading/25 underline-offset-[5px] transition-colors hover:text-primary hover:decoration-primary"
                  href={`/products/${p.slug}${variant ? `?variant=${variant.id}` : ''}`}
                  onClick={onClose}
                >
                  Детальніше про товар →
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
