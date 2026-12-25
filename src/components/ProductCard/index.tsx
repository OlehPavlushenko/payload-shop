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
// What the card knows and does (prices, badges, the cart) is ./useProductCard; this file is only its look — a
// client's theme may replace it (src/themes/slots.json «ProductCard»). Under the eye: «Порівняти» (components/compare). Under the price, for products whose colour photos are tied to
// options: up to 5 swatches + «+N», the photo or the colour by the shop's setting (hover swaps the main photo, a
// click opens the product in that colour); a type that colours one part («Колір коробки») is named above them, with the
// hovered colour.
// `feature`: the big tile of a bento (blocks/ProductList «Бенто»): square on phones, wide (16:10) on small tablets where it spans the row, from 768 px (2 × 2 cell) the photo stretches to
// the tile's height; a larger title and price.
'use client'

import { Check, Eye, Minus, Plus, Star } from 'lucide-react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { PriceTag } from '@/components/product/PriceTag'
import { SocialProofLine } from '@/components/social/SocialProof'
import { CompareCardToggle } from '@/components/compare/CompareCardToggle'
import { WishlistButton } from '@/components/Wishlist'
import { swatchBackground } from '@/lib/swatch'
import { cn } from '@/utilities/cn'

import { useProductCard, type ProductCardData } from './useProductCard'

// The quick view window's code loads only when someone opens it
const QuickView = dynamic(() => import('./QuickView').then((m) => m.QuickView), { ssr: false })

export const BESTSELLER_CATEGORY = 'hit-products'

export type { ProductCardData }

type Props = {
  product: ProductCardData
  /** Pass for the first row so the browser loads those photos first. */
  priority?: boolean
  sizes?: string
  className?: string
  /** The big bento tile: the photo fills the tile's height on desktop, larger title and price. */
  feature?: boolean
  /** A small card in a popup: no «Швидкий перегляд» or «Порівняти» (they would open over the popup). */
  plain?: boolean
}

export function ProductCard({ product, priority, sizes, className, feature, plain }: Props) {
  const c = useProductCard(product)
  const {
    href,
    first,
    second,
    preview,
    setPreview,
    swatches,
    swatchLabel,
    photoSwatches,
    soldOut,
    promo,
    variantsInCart,
    justAdded,
    quick,
    setQuick,
    adding,
  } = c
  const cardButton = c.variantButton
  const hovered = preview ? swatches.find((s) => s.url === preview) : undefined
  const status = c.status ? { label: c.status.label, className: STATUS[c.status.kind] } : null
  const inCartBadge =
    variantsInCart > 0 ? (
      <span
        aria-hidden
        className="absolute -top-1.5 -right-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-card px-1 text-[10px] font-bold text-heading tabular-nums shadow ring-2 ring-primary-hover"
      >
        {variantsInCart}
      </span>
    ) : null
  const variantTip = (idle: string) =>
    justAdded ? 'Додано' : variantsInCart > 0 ? `У кошику: ${variantsInCart} — обрати ще` : idle

  return (
    <article
      className={cn(
        'product-card group flex flex-col',
        feature && 'product-card--feature h-full',
        className,
      )}
    >
      <div className={cn('relative', feature && 'flex flex-col md:min-h-0 md:flex-1')}>
        <WishlistButton
          className={cn('absolute top-3 right-3 z-10', plain && 'top-2 right-2 size-8')}
          product={{
            id: product.id,
            slug: product.slug,
            title: product.title,
            image: first?.url ?? undefined,
          }}
        />
        {!plain && (
          <>
            {/* Desktop with a mouse: the eye shows on hover (phones open the product instead) */}
            <button
              aria-label={`Швидкий перегляд: ${product.title}`}
              className="absolute top-14 right-3 z-10 hidden size-10 items-center justify-center rounded-full bg-card text-heading opacity-0 shadow-sm transition-opacity group-hover:opacity-100 hover:text-primary focus-visible:opacity-100 [@media(hover:hover)]:md:flex"
              onClick={() => setQuick(true)}
              type="button"
            >
              <Eye className="size-4.5" strokeWidth={1.75} />
            </button>
            {/* «Порівняти»: on hover on desktop (or when picked); on phones only once picked */}
            <CompareCardToggle
              product={{
                id: product.id,
                slug: product.slug ?? '',
                title: product.title,
                image: first?.url ?? null,
              }}
            />
            {quick && (
              <QuickView onClose={() => setQuick(false)} open={quick} productId={product.id} />
            )}
          </>
        )}
        <Link
          // The badges are drawn inside the link, so its name says them too
          aria-label={[product.title, status?.label, promo?.short].filter(Boolean).join(', ')}
          className={cn(
            'relative block aspect-square overflow-hidden rounded-lg bg-muted',
            feature && 'sm:aspect-16/10 md:aspect-auto md:min-h-80 md:flex-1',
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
          {/* The second photo shows on hover: without a mouse it isn't laid out, so a phone never downloads it */}
          {second && (
            <Image
              alt=""
              aria-hidden
              className="hidden object-cover opacity-0 [@media(hover:hover)]:block transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
              fill
              sizes={sizes ?? '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'}
              src={second.url!}
            />
          )}
          {preview && (
            <Image
              alt=""
              aria-hidden
              className="object-cover"
              fill
              sizes={sizes ?? '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'}
              src={preview}
            />
          )}
          {(status || promo) && (
            <span
              className={cn(
                'absolute top-2.5 left-2.5 flex flex-col items-start gap-1 md:top-3 md:left-3',
                plain && 'top-2 left-2 md:top-2 md:left-2',
              )}
            >
              {status && (
                <span
                  className={cn(
                    'rounded-[6px] px-1.5 py-0.5 text-[11px] leading-4 font-semibold md:px-2 md:text-xs',
                    status.className,
                  )}
                >
                  {status.label}
                </span>
              )}
              {promo && (
                // The tooltip says «до неділі / сьогодні» from the clock: a page rendered earlier (cache) may differ by a day
                <span
                  className="rounded-[6px] bg-sale px-1.5 py-0.5 text-[11px] leading-4 font-semibold text-white md:px-2 md:text-xs"
                  suppressHydrationWarning
                  title={promo.text}
                >
                  {promo.short}
                </span>
              )}
            </span>
          )}
          {soldOut && <span aria-hidden className="absolute inset-0 bg-background/45" />}
        </Link>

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
                {justAdded || variantsInCart > 0 ? (
                  <Check className={ICON} strokeWidth={2.4} />
                ) : (
                  <Plus className={ICON} strokeWidth={2} />
                )}
                {inCartBadge}
                <Tip text={variantTip('Обрати варіант')} />
              </button>
            ) : (
              <Link
                aria-label={`Детальніше: ${product.title}${variantsInCart ? ` (у кошику: ${variantsInCart})` : ''}`}
                className={cn(ROUND, justAdded || variantsInCart > 0 ? IN_CART : REVEAL)}
                href={href}
              >
                {justAdded || variantsInCart > 0 ? (
                  <Check className={ICON} strokeWidth={2.4} />
                ) : (
                  <Plus className={ICON} strokeWidth={2} />
                )}
                {inCartBadge}
                <Tip text={variantTip('Детальніше')} />
              </Link>
            )
          ) : c.inCart ? (
            // In the cart: a stepper growing to the left from the same corner (nothing else moves)
            <div className="absolute right-2.5 bottom-2.5 flex h-8 items-center gap-0.5 rounded-full bg-primary px-0.5 text-primary-foreground shadow-[0_2px_10px_rgb(0_0_0/0.14)] md:right-3 md:bottom-3 md:h-9">
              <button
                aria-label={`Зменшити: ${product.title}`}
                className="grid size-7 place-items-center rounded-full transition-colors hover:bg-white/15 disabled:opacity-60 md:size-8"
                disabled={c.busy}
                onClick={c.inCart.dec}
                type="button"
              >
                <Minus className="size-3.5 md:size-4" />
              </button>
              <span
                aria-live="polite"
                className="px-0.5 text-[13px] font-semibold whitespace-nowrap tabular-nums md:text-sm"
              >
                <span className="max-sm:sr-only">У кошику: </span>
                {c.inCart.quantity}
              </span>
              <button
                aria-label={`Збільшити: ${product.title}`}
                className="grid size-7 place-items-center rounded-full transition-colors hover:bg-white/15 disabled:opacity-60 md:size-8"
                disabled={c.busy || !c.inCart.canAdd}
                onClick={c.inCart.inc}
                type="button"
              >
                <Plus className="size-3.5 md:size-4" />
              </button>
            </div>
          ) : (
            <button
              aria-label={`Додати в кошик: ${product.title}`}
              className={cn(ROUND, REVEAL, 'disabled:opacity-70', adding && 'opacity-100!')}
              disabled={adding || c.busy}
              onClick={c.quickAdd}
              type="button"
            >
              <Plus
                className={cn(ICON, 'transition-transform', adding && 'rotate-90')}
                strokeWidth={2}
              />
              <Tip text="У кошик" />
            </button>
          ))}
      </div>

      <div className="product-card__info flex flex-col gap-1 pt-2.5 md:pt-3">
        <h3
          className={cn(
            'line-clamp-2 font-sans text-sm leading-5 font-medium tracking-normal text-foreground md:text-[15px]',
            // Two lines kept for every title of a row, so its prices stand on one line (the big bento card has no row)
            feature ? 'text-base leading-6 font-semibold md:text-xl md:leading-7' : 'min-h-[2lh]',
          )}
        >
          <Link className="text-heading/90 transition-colors hover:text-primary" href={href}>
            {product.title}
          </Link>
        </h3>
        <PriceTag
          compareAt={c.shownCompareAt}
          prefix={product.enableVariants ? 'від' : undefined}
          price={c.shownPrice}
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
            <span className="text-muted-foreground">({product.ratingCount})</span>
          </p>
        )}
        {swatches.length > 1 && swatchLabel && (
          <p className="mt-1 truncate text-xs leading-4 text-muted-foreground">
            {swatchLabel}
            {hovered && (
              <>
                : <span className="font-medium text-heading">{hovered.label.toLowerCase()}</span>
              </>
            )}
          </p>
        )}
        {swatches.length > 1 && (
          <ul
            aria-label={swatchLabel ?? 'Кольори'}
            className={cn('flex items-center gap-1', swatchLabel ? 'mt-0.5' : 'mt-1')}
            onMouseLeave={() => setPreview(null)}
          >
            {swatches.slice(0, 5).map((sw, i) => (
              <li className="group/sw relative" key={sw.optionId}>
                {/* The ring is drawn inside the dot: outside it a slider would cut it. The colour's name above it on hover / focus (the browser's title tooltip looked out of place) */}
                {!swatchLabel && (
                  <span
                    aria-hidden
                    className={cn(
                      'pointer-events-none absolute bottom-full z-10 mb-2 translate-y-1 rounded-tight bg-heading px-2 py-1 text-xs font-medium whitespace-nowrap text-background opacity-0 shadow-sm transition-[opacity,translate] duration-150 group-hover/sw:translate-y-0 group-hover/sw:opacity-100 group-has-focus-visible/sw:translate-y-0 group-has-focus-visible/sw:opacity-100',
                      // The first one starts at the card's edge: a slider would cut its left half
                      i === 0 ? 'left-0' : 'left-1/2 -translate-x-1/2',
                    )}
                  >
                    {sw.label}
                    <span
                      className={cn(
                        'absolute top-full -translate-x-1/2 border-4 border-transparent border-t-heading',
                        i === 0 ? 'left-2.75' : 'left-1/2',
                      )}
                    />
                  </span>
                )}
                <Link
                  aria-label={`${product.title}: ${sw.label}`}
                  className="relative block size-5.5 overflow-hidden rounded-full border border-border bg-secondary outline-none after:absolute after:inset-0 after:rounded-full after:shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_4px_var(--background)] after:opacity-0 after:transition-opacity hover:after:opacity-100 focus-visible:after:opacity-100"
                  href={`${href}?option=${sw.optionId}`}
                  onFocus={() => setPreview(sw.url)}
                  onMouseEnter={() => setPreview(sw.url)}
                >
                  {photoSwatches || !swatchBackground(sw.swatch, sw.label) ? (
                    <Image
                      alt=""
                      className="scale-[1.6] object-cover"
                      fill
                      sizes="80px"
                      src={sw.url}
                    />
                  ) : (
                    <span
                      aria-hidden
                      className="absolute inset-0"
                      style={{ background: swatchBackground(sw.swatch, sw.label) }}
                    />
                  )}
                </Link>
              </li>
            ))}
            {swatches.length > 5 && (
              <li className="text-xs text-muted-foreground">+{swatches.length - 5}</li>
            )}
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
// The status badge's colours by kind (useProductCard picks one: sale → new → few left)
const STATUS = {
  sale: 'bg-sale text-white',
  new: 'bg-heading text-background',
  few: 'bg-card text-sale shadow-sm',
} as const
// In the cart (variants): dark green, always shown
const IN_CART = 'bg-primary-hover text-primary-foreground hover:bg-primary'
const ICON = 'size-4 md:size-[18px]'

// A small dark label left of the round button, on desktop hover / keyboard focus
function Tip({ text }: { text: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-1/2 right-full mr-2 hidden -translate-y-1/2 rounded-tight bg-heading px-2 py-1 text-xs font-medium whitespace-nowrap text-background opacity-0 shadow-sm transition-opacity group-hover/add:opacity-100 group-focus-visible/add:opacity-100 [@media(hover:hover)]:block"
    >
      {text}
    </span>
  )
}
