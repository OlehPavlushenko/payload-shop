// Product card for grids and sliders (shop, home product lists, related products): square photo on a soft
// background with the second photo on hover (gallery rows with a video are skipped: their poster carries the reel's caption), top-left badges — «−N%» on sale (then the price is red with
// the old one crossed out), else «Хіт продажу» (category `hit-products`), plus «Новинка» (the product's «Новинка» tick,
// or added within the shop's «Новинка» days; needs isNew / createdAt selected), and the automatic discount's chip
// («−10%», «2+1»; usePromoBadge, lib/discounts/promoBadges; its full text in the title on hover) — «Залишилось N» at the bottom when 5 or fewer are left, title, price
// («від …» when variants differ) and a round «+» button (a dark «У кошик» / «Обрати варіант» label beside it on
// desktop hover; with variants it opens the quick view to pick one, or the product page — «Вітрина: варіанти
// товарів» in the shop settings; a simple product in the cart turns it into «− У кошику: N +»; a product with variants just added
// elsewhere shows ✓ for 3 seconds, and while any of its variants is in the cart the «+» carries a count badge and reads
// «У кошику: N — обрати ще»). Top-right: the wishlist heart and, on desktop hover, the
// eye for «Швидкий перегляд» (./QuickView, loaded when first opened). Without variants «+» adds to the cart right
// away (useCart); with variants it opens the product to choose. Out of stock: a label instead of «+».
// Under the price: «Купили N разів за тиждень» from real orders (components/social/SocialProof).
// Under the eye: «Порівняти» (components/compare). Under the price, for products whose colour photos are tied to
// options: up to 5 swatches + «+N», the photo or the colour by the shop's setting (hover swaps the main photo, a
// click opens the product in that colour).
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check, Eye, Minus, Plus } from 'lucide-react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { announceCartAdd, CART_ADDED_EVENT, type CartAdded } from '@/components/Cart/cartDrawer'
import { PriceTag } from '@/components/product/PriceTag'
import { SocialProofLine } from '@/components/social/SocialProof'
import { CompareCardToggle } from '@/components/compare/CompareCardToggle'
import { Stars } from '@/components/reviews/Stars'
import { WishlistButton } from '@/components/Wishlist'
import { discountPercent } from '@/lib/sale'
import type { Category, Media, Product } from '@/payload-types'
import { useNewDays, usePromoBadge, useVariantDisplay } from '@/providers/ShopSettings'
import { promoPrice } from '@/lib/discounts/promoBadges'
import { swatchBackground } from '@/lib/swatch'
import { cn } from '@/utilities/cn'
import { optionPhotos } from '@/components/product/variantPhotos'

// The quick view window's code loads only when someone opens it
const QuickView = dynamic(() => import('./QuickView').then((m) => m.QuickView), { ssr: false })

export const BESTSELLER_CATEGORY = 'hit-products'

export type ProductCardData = Pick<
  Product,
  'id' | 'title' | 'slug' | 'gallery' | 'priceInUAH' | 'enableVariants' | 'inventory' | 'categories'
> &
  // Optional so callers that don't select it still type-check; select it to show sales.
  Partial<Pick<Product, 'compareAtPriceInUAH' | 'ratingAvg' | 'ratingCount' | 'createdAt' | 'isNew'>>

type Props = {
  product: ProductCardData
  /** Pass for the first row so the browser loads those photos first. */
  priority?: boolean
  sizes?: string
  className?: string
}

const media = (m: unknown): Media | null => (m && typeof m === 'object' ? (m as Media) : null)

export function ProductCard({ product, priority, sizes, className }: Props) {
  const { addItem, isLoading, cart, incrementItem, decrementItem, removeItem } = useCart()
  const [adding, setAdding] = useState(false)
  const [quick, setQuick] = useState(false)
  // A swatch under hover: its photo over the main one
  const [preview, setPreview] = useState<string | null>(null)
  const newDays = useNewDays()
  const { swatchFor, cardButton } = useVariantDisplay()
  const photoSwatches = swatchFor() === 'photo'

  // Photos only: a gallery row with a video has a poster with the reel's caption on it, not for the card's hover
  const images = (product.gallery ?? [])
    .filter((g) => !(g as { video?: unknown }).video)
    .map((g) => media(g.image))
    .filter((m): m is Media => !!m?.url)
  const [first, second] = images
  const swatches = product.enableVariants ? optionPhotos(product.gallery).filter((p) => p.label) : []
  const href = `/products/${product.slug}`
  const bestseller = (product.categories ?? []).some(
    (c) => typeof c === 'object' && (c as Category).slug === BESTSELLER_CATEGORY,
  )
  const soldOut = !product.enableVariants && (product.inventory ?? 0) <= 0
  const price = product.priceInUAH
  const compareAt = product.enableVariants ? null : product.compareAtPriceInUAH
  const percent = discountPercent(price, compareAt)
  const promo = usePromoBadge({ id: product.id, categories: product.categories, onSale: percent > 0 })
  // An automatic discount on every unit lowers the card price too (the usual price crossed out)
  const promoted = promoPrice(promo, price)
  const isNew = !!product.isNew || (!!newDays && !!product.createdAt && Date.now() - Date.parse(product.createdAt) < newDays * 86400_000)
  const left = !product.enableVariants && !soldOut && (product.inventory ?? 0) <= 5 ? (product.inventory ?? 0) : 0

  // A simple product already in the cart: its line (the «+» becomes «− У кошику: N +»)
  const line = product.enableVariants
    ? undefined
    : (cart?.items ?? []).find((i) => (typeof i.product === 'object' ? i.product?.id : i.product) === product.id)
  // A product with variants: how many units of all its variants are in the cart (a badge on its «+»)
  const variantsInCart = product.enableVariants
    ? (cart?.items ?? []).reduce(
        (n, i) => n + ((typeof i.product === 'object' ? i.product?.id : i.product) === product.id ? (i.quantity ?? 0) : 0),
        0,
      )
    : 0
  const inCartBadge =
    variantsInCart > 0 ? (
      <span
        aria-hidden
        className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-card px-1 text-[11px] font-bold text-heading tabular-nums shadow ring-2 ring-primary"
      >
        {variantsInCart}
      </span>
    ) : null
  const variantTip = (idle: string) =>
    justAdded ? 'Додано' : variantsInCart > 0 ? `У кошику: ${variantsInCart} — обрати ще` : idle
  // A product with variants just added somewhere (quick view, product page): a ✓ for a few seconds
  const [justAdded, setJustAdded] = useState(false)
  useEffect(() => {
    if (!product.enableVariants) return
    let t = 0
    const on = (e: Event) => {
      if ((e as CustomEvent<CartAdded>).detail?.productId !== product.id) return
      setJustAdded(true)
      window.clearTimeout(t)
      t = window.setTimeout(() => setJustAdded(false), 3000)
    }
    window.addEventListener(CART_ADDED_EVENT, on)
    return () => {
      window.removeEventListener(CART_ADDED_EVENT, on)
      window.clearTimeout(t)
    }
  }, [product.enableVariants, product.id])

  async function quickAdd(e: React.MouseEvent) {
    e.preventDefault()
    setAdding(true)
    try {
      await addItem({ product: product.id })
      announceCartAdd({ productId: product.id, title: product.title, image: first?.url ?? null, price: price ?? 0, quantity: 1 })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <article className={cn('group flex flex-col', className)}>
      <div className="relative">
        <WishlistButton
          className="absolute top-3 right-3 z-10"
          product={{ id: product.id, slug: product.slug, title: product.title, image: first?.url ?? undefined }}
        />
        {/* Desktop with a mouse: the eye shows on hover (phones open the product instead) */}
        <button
          aria-label={`Швидкий перегляд: ${product.title}`}
          className="absolute top-14 right-3 z-10 hidden size-10 items-center justify-center rounded-full bg-card text-heading opacity-0 shadow-sm transition-opacity group-hover:opacity-100 hover:text-primary focus-visible:opacity-100 [@media(hover:hover)]:md:flex"
          onClick={() => setQuick(true)}
          type="button"
        >
          <Eye className="size-[18px]" strokeWidth={1.75} />
        </button>
        {/* «Порівняти»: on hover on desktop (or when picked); on phones only once picked */}
        <CompareCardToggle product={{ id: product.id, slug: product.slug ?? '', title: product.title, image: first?.url ?? null }} />
        {quick && <QuickView onClose={() => setQuick(false)} open={quick} productId={product.id} />}
        <Link
          aria-label={product.title}
          className="relative block aspect-square overflow-hidden rounded-[var(--radius)] bg-secondary"
          href={href}
        >
          {first && (
            <Image
              alt={first.alt || product.title}
              className={cn(
                'object-cover transition duration-500 group-hover:scale-[1.03]',
                second && 'group-hover:opacity-0',
              )}
              fill
              priority={priority}
              sizes={sizes ?? '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'}
              src={first.url!}
            />
          )}
          {second && (
            <Image
              alt=""
              aria-hidden
              className="object-cover opacity-0 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
              fill
              sizes={sizes ?? '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'}
              src={second.url!}
            />
          )}
          {preview && (
            <Image alt="" aria-hidden className="object-cover" fill sizes={sizes ?? '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'} src={preview} />
          )}
          <span className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
            {percent > 0 ? (
              <span className="rounded-[8px] bg-primary px-2 py-1 text-xs font-bold text-primary-foreground shadow-sm">−{percent}%</span>
            ) : (
              bestseller && <span className="rounded-[8px] bg-card px-2 py-1 text-xs font-semibold text-heading shadow-sm">Хіт продажу</span>
            )}
            {promo && (
              <span className="rounded-[8px] bg-sale px-2 py-1 text-xs font-bold text-white shadow-sm" title={promo.text}>
                {promo.short}
              </span>
            )}
            {isNew && <span className="rounded-[8px] bg-heading px-2 py-1 text-xs font-semibold text-background shadow-sm">Новинка</span>}
          </span>
          {left > 0 && (
            <span className="absolute bottom-3 left-3 rounded-[8px] bg-card/90 px-2 py-1 text-xs font-semibold text-sale">
              Залишилось {left}
            </span>
          )}
          {soldOut && (
            <span className="absolute bottom-3 left-3 rounded-[8px] bg-card/90 px-2 py-1 text-xs font-semibold text-muted-foreground">
              Немає в наявності
            </span>
          )}
        </Link>

        {!soldOut &&
          (product.enableVariants ? (
            cardButton === 'quick' ? (
              // The shop's choice: pick the variant in the quick view window and add from there
              <button
                aria-label={`Обрати варіант: ${product.title}${variantsInCart ? ` (у кошику: ${variantsInCart})` : ''}`}
                className="group/add absolute right-3 bottom-3 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-colors hover:bg-primary-hover"
                onClick={() => setQuick(true)}
                type="button"
              >
                {justAdded || variantsInCart > 0 ? <Check className="size-5" strokeWidth={2.4} /> : <Plus className="size-5" />}
                {inCartBadge}
                <Tip text={variantTip('Обрати варіант')} />
              </button>
            ) : (
              <Link
                aria-label={`Детальніше: ${product.title}${variantsInCart ? ` (у кошику: ${variantsInCart})` : ''}`}
                className="group/add absolute right-3 bottom-3 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-colors hover:bg-primary-hover"
                href={href}
              >
                {justAdded || variantsInCart > 0 ? <Check className="size-5" strokeWidth={2.4} /> : <Plus className="size-5" />}
                {inCartBadge}
                <Tip text={variantTip('Детальніше')} />
              </Link>
            )
          ) : line?.id ? (
            // In the cart: a stepper growing to the left from the same corner (nothing else moves)
            <div className="absolute right-3 bottom-3 flex h-11 items-center gap-0.5 rounded-full bg-primary pr-1 pl-1 text-primary-foreground shadow-md">
              <button
                aria-label={`Зменшити: ${product.title}`}
                className="grid size-9 place-items-center rounded-full transition-colors hover:bg-white/15 disabled:opacity-60"
                disabled={isLoading}
                onClick={() => ((line.quantity ?? 0) <= 1 ? removeItem(line.id!) : decrementItem(line.id!))}
                type="button"
              >
                <Minus className="size-4" />
              </button>
              <span aria-live="polite" className="px-1 text-sm font-semibold whitespace-nowrap tabular-nums">
                У кошику: {line.quantity}
              </span>
              <button
                aria-label={`Збільшити: ${product.title}`}
                className="grid size-9 place-items-center rounded-full transition-colors hover:bg-white/15 disabled:opacity-60"
                disabled={isLoading || (line.quantity ?? 0) >= (product.inventory ?? 0)}
                onClick={() => incrementItem(line.id!)}
                type="button"
              >
                <Plus className="size-4" />
              </button>
            </div>
          ) : (
            <button
              aria-label={`Додати в кошик: ${product.title}`}
              className="group/add absolute right-3 bottom-3 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-colors hover:bg-primary-hover disabled:opacity-70"
              disabled={adding || isLoading}
              onClick={quickAdd}
              type="button"
            >
              <Plus className={cn('size-5 transition-transform', adding && 'rotate-90')} />
              <Tip text="У кошик" />
            </button>
          ))}
      </div>

      <div className="flex flex-col gap-1 pt-3">
        <h3 className="line-clamp-2 font-sans text-[15px] leading-5 font-semibold tracking-normal text-heading">
          <Link className="hover:text-primary" href={href}>
            {product.title}
          </Link>
        </h3>
        <PriceTag
          compareAt={promoted ? (compareAt ?? price) : compareAt}
          prefix={product.enableVariants ? 'від' : undefined}
          price={promoted ?? price}
          size="md"
        />
        {swatches.length > 1 && (
          <ul aria-label="Кольори" className="mt-1 flex items-center gap-1.5" onMouseLeave={() => setPreview(null)}>
            {swatches.slice(0, 5).map((sw) => (
              <li className="group/sw relative" key={sw.optionId}>
                {/* The colour's name above it on hover / focus (the browser's title tooltip looked out of place) */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 translate-y-1 rounded-[8px] bg-heading px-2 py-1 text-xs font-medium whitespace-nowrap text-background opacity-0 shadow-sm transition-[opacity,translate] duration-150 group-hover/sw:translate-y-0 group-hover/sw:opacity-100 group-has-[:focus-visible]/sw:translate-y-0 group-has-[:focus-visible]/sw:opacity-100"
                >
                  {sw.label}
                  <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-heading" />
                </span>
                <Link
                  aria-label={`${product.title}: ${sw.label}`}
                  className="relative block size-7 overflow-hidden rounded-full border border-border bg-secondary ring-offset-2 ring-offset-background transition-shadow hover:ring-2 hover:ring-primary/60 focus-visible:ring-2 focus-visible:ring-primary"
                  href={`${href}?option=${sw.optionId}`}
                  onFocus={() => setPreview(sw.url)}
                  onMouseEnter={() => setPreview(sw.url)}
                >
                  {photoSwatches || !swatchBackground(sw.swatch, sw.label) ? (
                    <Image alt="" className="scale-[1.6] object-cover" fill sizes="32px" src={sw.url} />
                  ) : (
                    <span aria-hidden className="absolute inset-0" style={{ background: swatchBackground(sw.swatch, sw.label) }} />
                  )}
                </Link>
              </li>
            ))}
            {swatches.length > 5 && <li className="text-xs text-muted-foreground">+{swatches.length - 5}</li>}
          </ul>
        )}
        <SocialProofLine id={product.id} />
      </div>
    </article>
  )
}

// A small dark label left of the round button, on desktop hover / keyboard focus
function Tip({ text }: { text: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-1/2 right-full mr-2 hidden -translate-y-1/2 rounded-[8px] bg-heading px-2 py-1 text-xs font-medium whitespace-nowrap text-background opacity-0 shadow-sm transition-opacity group-hover/add:opacity-100 group-focus-visible/add:opacity-100 [@media(hover:hover)]:block"
    >
      {text}
    </span>
  )
}
