// Product card for grids and sliders (shop, home product lists, related products) — quiet, like Dawn / Glossier
// listings: square photo with the second photo on hover (gallery rows with a video are skipped: their poster carries
// the reel's caption); ONE status badge top-left by priority «−N%» (sale; the price is red with the old one crossed
// out) → «Новинка» (the product's tick or added within the shop's «Новинка» days; needs isNew / createdAt) →
// «Залишилось N» (5 or fewer), plus the automatic discount's chip («−10%», «2+1»; usePromoBadge) as the only second
// one; sold out: the photo dimmed and «Немає в наявності» under the price. Title 14–15 px medium, price semibold.
// Quick add: a green round «+» with a white icon — on desktops it appears on hover / focus, on phones it is always
// there (32 px); a dark «У кошик» / «Обрати варіант» label beside it on desktop hover; with variants it opens the
// quick view to pick one, or the product page («Вітрина: варіанти товарів» in the shop settings); a simple product
// in the cart turns it into a green «− У кошику: N +» pill (always shown); a product with variants just added
// elsewhere shows ✓ for 3 seconds, and while any of its variants is in the cart the button stays shown with ✓ and a
// count badge and reads «У кошику: N — обрати ще». Top-right: the wishlist heart and, on desktop hover, the
// eye for «Швидкий перегляд» (./QuickView, loaded when first opened). Without variants «+» adds to the cart right
// away (useCart); with variants it opens the product to choose. Out of stock: a label instead of «+».
// Under the price: «Купили N разів за тиждень» from real orders (components/social/SocialProof).
// Under the eye: «Порівняти» (components/compare). Under the price, for products whose colour photos are tied to
// options: up to 5 swatches + «+N», the photo or the colour by the shop's setting (hover swaps the main photo, a
// click opens the product in that colour).
// Opening the product: the photo of the clicked card grows into the product page's photo (React <ViewTransition>,
// lib/viewTransition; named only on that click, so the same product twice on a page doesn't clash).
// `feature`: the big tile of a bento (blocks/ProductList «Бенто»): square on phones, wide (16:10) on tablets where it spans the row, on desktop the photo stretches to
// the tile's height; a larger title and price.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check, Eye, Minus, Plus, Star } from 'lucide-react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useState, ViewTransition } from 'react'
import { toast } from 'sonner'

import { announceCartAdd, CART_ADDED_EVENT, type CartAdded } from '@/components/Cart/cartDrawer'
import { PriceTag } from '@/components/product/PriceTag'
import { SocialProofLine } from '@/components/social/SocialProof'
import { CompareCardToggle } from '@/components/compare/CompareCardToggle'
import { WishlistButton } from '@/components/Wishlist'
import { discountPercent } from '@/lib/sale'
import type { Media, Product } from '@/payload-types'
import { useNewDays, usePromoBadge, useRenderedAt, useVariantDisplay } from '@/providers/ShopSettings'
import { promoPrice } from '@/lib/discounts/promoBadges'
import { swatchBackground } from '@/lib/swatch'
import { cn } from '@/utilities/cn'
import { optionPhotos } from '@/components/product/variantPhotos'
import { isPlainClick, productPhotoTransition } from '@/lib/viewTransition'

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
  /** The big bento tile: the photo fills the tile's height on desktop, larger title and price. */
  feature?: boolean
}

const media = (m: unknown): Media | null => (m && typeof m === 'object' ? (m as Media) : null)

export function ProductCard({ product, priority, sizes, className, feature }: Props) {
  const { addItem, isLoading, cart, incrementItem, decrementItem, removeItem } = useCart()
  const [adding, setAdding] = useState(false)
  const [quick, setQuick] = useState(false)
  // Set by a plain click on a link to the product: names the photo for the morph into the product page
  const [opening, setOpening] = useState(false)
  // «Новинка» counts its days up to the server's render (the same in the HTML and on hydration, also for a
  // cached page); a clock read once as a fallback
  const renderedAt = useRenderedAt()
  const [clock] = useState(Date.now)
  const now = renderedAt ?? clock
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
  const soldOut = !product.enableVariants && (product.inventory ?? 0) <= 0
  const price = product.priceInUAH
  const compareAt = product.enableVariants ? null : product.compareAtPriceInUAH
  const percent = discountPercent(price, compareAt)
  const promo = usePromoBadge({ id: product.id, categories: product.categories, onSale: percent > 0 })
  // An automatic discount on every unit lowers the card price too (the usual price crossed out)
  const promoted = promoPrice(promo, price)
  const isNew = !!product.isNew || (!!newDays && !!product.createdAt && now - Date.parse(product.createdAt) < newDays * 86400_000)
  const left = !product.enableVariants && !soldOut && (product.inventory ?? 0) <= 5 ? (product.inventory ?? 0) : 0
  // One status badge, by priority: sale → new → few left (the automatic discount's chip may stand under it)
  const status =
    percent > 0
      ? { label: `−${percent}%`, className: 'bg-sale text-white' }
      : isNew
        ? { label: 'Новинка', className: 'bg-heading text-background' }
        : left > 0
          ? { label: `Залишилось ${left}`, className: 'bg-card text-sale shadow-sm' }
          : null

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
        className="absolute -top-1.5 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-card px-1 text-[10px] font-bold text-heading tabular-nums shadow ring-2 ring-primary-hover"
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
      announceCartAdd({ productId: product.id, title: product.title, image: first?.url ?? null, price: price ?? 0, quantity: 1, categories: product.categories })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <article
      className={cn('group flex flex-col', feature && 'h-full', className)}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest('a')
        if (a && decodeURI(a.pathname) === href && isPlainClick(e)) setOpening(true)
      }}
    >
      <div className={cn('relative', feature && 'flex flex-col lg:min-h-0 lg:flex-1')}>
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
        <ViewTransition default="none" name={opening ? productPhotoTransition(product.id) : undefined} share="morph">
        <Link
          aria-label={product.title}
          className={cn(
            'relative block aspect-square overflow-hidden rounded-[var(--radius)] bg-muted',
            feature && 'sm:aspect-[16/10] lg:aspect-auto lg:min-h-[320px] lg:flex-1',
          )}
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
          {(status || promo) && (
            <span className="absolute top-2.5 left-2.5 flex flex-col items-start gap-1 md:top-3 md:left-3">
              {status && (
                <span className={cn('rounded-[6px] px-1.5 py-0.5 text-[11px] leading-4 font-semibold md:px-2 md:text-xs', status.className)}>
                  {status.label}
                </span>
              )}
              {promo && (
                <span className="rounded-[6px] bg-sale px-1.5 py-0.5 text-[11px] leading-4 font-semibold text-white md:px-2 md:text-xs" title={promo.text}>
                  {promo.short}
                </span>
              )}
            </span>
          )}
          {soldOut && <span aria-hidden className="absolute inset-0 bg-background/45" />}
        </Link>
        </ViewTransition>

        {!soldOut &&
          (product.enableVariants ? (
            cardButton === 'quick' ? (
              // The shop's choice: pick the variant in the quick view window and add from there
              <button
                aria-label={`Обрати варіант: ${product.title}${variantsInCart ? ` (у кошику: ${variantsInCart})` : ''}`}
                className={cn(ROUND, justAdded || variantsInCart > 0 ? IN_CART : REVEAL)}
                onClick={() => setQuick(true)}
                type="button"
              >
                {justAdded || variantsInCart > 0 ? <Check className={ICON} strokeWidth={2.4} /> : <Plus className={ICON} strokeWidth={2} />}
                {inCartBadge}
                <Tip text={variantTip('Обрати варіант')} />
              </button>
            ) : (
              <Link
                aria-label={`Детальніше: ${product.title}${variantsInCart ? ` (у кошику: ${variantsInCart})` : ''}`}
                className={cn(ROUND, justAdded || variantsInCart > 0 ? IN_CART : REVEAL)}
                href={href}
              >
                {justAdded || variantsInCart > 0 ? <Check className={ICON} strokeWidth={2.4} /> : <Plus className={ICON} strokeWidth={2} />}
                {inCartBadge}
                <Tip text={variantTip('Детальніше')} />
              </Link>
            )
          ) : line?.id ? (
            // In the cart: a stepper growing to the left from the same corner (nothing else moves)
            <div className="absolute right-2.5 bottom-2.5 flex h-8 items-center gap-0.5 rounded-full bg-primary px-0.5 text-primary-foreground shadow-[0_2px_10px_rgb(0_0_0/0.14)] md:right-3 md:bottom-3 md:h-9">
              <button
                aria-label={`Зменшити: ${product.title}`}
                className="grid size-7 place-items-center rounded-full transition-colors hover:bg-white/15 disabled:opacity-60 md:size-8"
                disabled={isLoading}
                onClick={() => ((line.quantity ?? 0) <= 1 ? removeItem(line.id!) : decrementItem(line.id!))}
                type="button"
              >
                <Minus className="size-3.5 md:size-4" />
              </button>
              <span aria-live="polite" className="px-0.5 text-[13px] font-semibold whitespace-nowrap tabular-nums md:text-sm">
                <span className="max-sm:sr-only">У кошику: </span>
                {line.quantity}
              </span>
              <button
                aria-label={`Збільшити: ${product.title}`}
                className="grid size-7 place-items-center rounded-full transition-colors hover:bg-white/15 disabled:opacity-60 md:size-8"
                disabled={isLoading || (line.quantity ?? 0) >= (product.inventory ?? 0)}
                onClick={() => incrementItem(line.id!)}
                type="button"
              >
                <Plus className="size-3.5 md:size-4" />
              </button>
            </div>
          ) : (
            <button
              aria-label={`Додати в кошик: ${product.title}`}
              className={cn(ROUND, REVEAL, 'disabled:opacity-70', adding && 'opacity-100!')}
              disabled={adding || isLoading}
              onClick={quickAdd}
              type="button"
            >
              <Plus className={cn(ICON, 'transition-transform', adding && 'rotate-90')} strokeWidth={2} />
              <Tip text="У кошик" />
            </button>
          ))}
      </div>

      <div className="flex flex-col gap-1 pt-2.5 md:pt-3">
        <h3
          className={cn(
            'line-clamp-2 font-sans text-sm leading-5 font-medium tracking-normal text-foreground md:text-[15px]',
            feature && 'text-base leading-6 font-semibold md:text-xl md:leading-7',
          )}
        >
          <Link className="text-heading/90 transition-colors hover:text-primary" href={href}>
            {product.title}
          </Link>
        </h3>
        <PriceTag
          compareAt={promoted ? (compareAt ?? price) : compareAt}
          prefix={product.enableVariants ? 'від' : undefined}
          price={promoted ?? price}
          size={feature ? 'lg' : 'md'}
        />
        {soldOut && <p className="text-[13px] text-muted-foreground">Немає в наявності</p>}
        {/* The rating, quiet: one star, the average and the count */}
        {!!product.ratingCount && !!product.ratingAvg && (
          <p
            aria-label={`Оцінка ${product.ratingAvg.toLocaleString('uk-UA')} з 5, відгуків: ${product.ratingCount}`}
            className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums"
          >
            <Star aria-hidden className="size-3 fill-amber-400 text-amber-400" />
            {product.ratingAvg.toLocaleString('uk-UA', { maximumFractionDigits: 1 })}
            <span className="text-muted-foreground/70">({product.ratingCount})</span>
          </p>
        )}
        {swatches.length > 1 && (
          <ul aria-label="Кольори" className="mt-1 flex items-center gap-1" onMouseLeave={() => setPreview(null)}>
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
                  className="relative block size-[22px] overflow-hidden rounded-full border border-border bg-secondary ring-offset-2 ring-offset-background transition-shadow hover:ring-2 hover:ring-primary/60 focus-visible:ring-2 focus-visible:ring-primary"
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

// The round quick-add button: white with a dark icon (32 px on phones, 36 px from md)
const ROUND =
  'group/add absolute right-2.5 bottom-2.5 flex size-8 items-center justify-center rounded-full shadow-[0_2px_10px_rgb(0_0_0/0.14)] transition-[opacity,translate,background-color,color] duration-200 md:right-3 md:bottom-3 md:size-9'
// Idle: the site's green (like «Кошик»; red is for discounts and the order buttons); on desktops (a mouse) hidden until the card is hovered or the button focused, always shown on phones
const REVEAL =
  'bg-primary text-primary-foreground hover:bg-primary-hover [@media(hover:hover)]:translate-y-1 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:translate-y-0! focus-visible:opacity-100!'
// In the cart (variants): dark green, always shown
const IN_CART = 'bg-primary-hover text-primary-foreground hover:bg-primary'
const ICON = 'size-4 md:size-[18px]'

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
