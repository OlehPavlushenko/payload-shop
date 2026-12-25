// What a product card knows and does, without its look (docs/ARCHITECTURE.md step 3: «hook + look»): the photos,
// the price after an automatic discount and the old one, ONE status badge by priority (sale → «Новинка» → «Залишилось
// N»), the automatic discount's chip, sold out, the cart line of a simple product (stepper), how many units of a
// product with variants are in the cart and the ✓ for 3 seconds after one was added elsewhere, quick add with the
// «Додано до кошика» announcement, the colour swatches and the hovered swatch's photo, the quick view switch and the
// «Новинка» clock. The default card (./index.tsx) and a client's own card (clients/<client>/theme/ProductCard.tsx)
// draw the same model. Uses the ecommerce plugin's useCart, the shop settings (providers/ShopSettings), lib/sale,
// lib/discounts/promoBadges and components/Cart/cartDrawer.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { useEffect, useState } from 'react'
import { toast } from '@/lib/toast'

import { announceCartAdd, CART_ADDED_EVENT, type CartAdded } from '@/components/Cart/cartDrawer'
import { optionPhotos } from '@/components/product/variantPhotos'
import { promoPrice } from '@/lib/discounts/promoBadges'
import { isPartColour } from '@/lib/swatch'
import { discountPercent } from '@/lib/sale'
import type { Media, Product } from '@/payload-types'
import {
  useNewDays,
  usePromoBadge,
  useRenderedAt,
  useVariantDisplay,
} from '@/providers/ShopSettings'

export type ProductCardData = Pick<
  Product,
  'id' | 'title' | 'slug' | 'gallery' | 'priceInUAH' | 'enableVariants' | 'inventory' | 'categories'
> &
  // Optional so callers that don't select it still type-check; select it to show sales.
  Partial<
    Pick<Product, 'compareAtPriceInUAH' | 'ratingAvg' | 'ratingCount' | 'createdAt' | 'isNew'>
  >

/** The card's one status badge: its text and kind (the look picks the colours). */
export type CardStatus = { kind: 'sale' | 'new' | 'few'; label: string }

const media = (m: unknown): Media | null => (m && typeof m === 'object' ? (m as Media) : null)
const lineProductId = (p: unknown) => (typeof p === 'object' && p ? (p as { id?: number }).id : p)

export function useProductCard(product: ProductCardData) {
  const { addItem, isLoading, cart, incrementItem, decrementItem, removeItem } = useCart()
  const [adding, setAdding] = useState(false)
  const [quick, setQuick] = useState(false)
  // «Новинка» counts its days up to the server's render (the same in the HTML and on hydration, also for a
  // cached page); a clock read once as a fallback
  const renderedAt = useRenderedAt()
  const [clock] = useState(Date.now)
  const now = renderedAt ?? clock
  // A swatch under hover: its photo over the main one
  const [preview, setPreview] = useState<string | null>(null)
  const newDays = useNewDays()
  const { swatchFor, cardButton, typeLabel, onCards } = useVariantDisplay()

  // Photos only: a gallery row with a video has a poster with the reel's caption on it, not for the card's hover
  const images = (product.gallery ?? [])
    .filter((g) => !(g as { video?: unknown }).video)
    .map((g) => media(g.image))
    .filter((m): m is Media => !!m?.url)
  const [first, second] = images
  const swatches =
    product.enableVariants && onCards ? optionPhotos(product.gallery).filter((p) => p.label) : []
  // «Колір коробки»: the dots colour one part of the product, so the card says which; a plain «Колір» needs no words
  const swatchType = typeLabel(swatches[0]?.typeId)
  const swatchLabel = isPartColour(swatchType) ? swatchType : null
  const href = `/products/${product.slug}`
  const soldOut = !product.enableVariants && (product.inventory ?? 0) <= 0
  const price = product.priceInUAH
  const compareAt = product.enableVariants ? null : product.compareAtPriceInUAH
  const percent = discountPercent(price, compareAt)
  const promo = usePromoBadge({
    id: product.id,
    categories: product.categories,
    onSale: percent > 0,
  })
  // An automatic discount on every unit lowers the card price too (the usual price crossed out)
  const promoted = promoPrice(promo, price)
  const isNew =
    !!product.isNew ||
    (!!newDays && !!product.createdAt && now - Date.parse(product.createdAt) < newDays * 86400_000)
  const left =
    !product.enableVariants && !soldOut && (product.inventory ?? 0) <= 5
      ? (product.inventory ?? 0)
      : 0
  const status: CardStatus | null =
    percent > 0
      ? { kind: 'sale', label: `−${percent}%` }
      : isNew
        ? { kind: 'new', label: 'Новинка' }
        : left > 0
          ? { kind: 'few', label: `Залишилось ${left}` }
          : null

  // A simple product already in the cart: its line (the «+» becomes «− У кошику: N +»)
  const line = product.enableVariants
    ? undefined
    : (cart?.items ?? []).find((i) => lineProductId(i.product) === product.id)
  // A product with variants: how many units of all its variants are in the cart
  const variantsInCart = product.enableVariants
    ? (cart?.items ?? []).reduce(
        (n, i) => n + (lineProductId(i.product) === product.id ? (i.quantity ?? 0) : 0),
        0,
      )
    : 0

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

  async function quickAdd(e?: { preventDefault(): void }) {
    e?.preventDefault()
    setAdding(true)
    try {
      await addItem({ product: product.id })
      announceCartAdd({
        productId: product.id,
        title: product.title,
        image: first?.url ?? null,
        price: price ?? 0,
        quantity: 1,
        categories: product.categories,
      })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setAdding(false)
    }
  }

  const lineQty = line?.quantity ?? 0
  return {
    href,
    first,
    second,
    preview,
    setPreview,
    swatches,
    swatchLabel,
    photoSwatches: swatchFor() === 'photo',
    /** With variants: open the quick view («quick») or the product page («page») — the shop's setting. */
    variantButton: cardButton,
    soldOut,
    price,
    compareAt,
    /** The price to show and the one to cross out (after an automatic discount). */
    shownPrice: promoted ?? price,
    shownCompareAt: promoted ? (compareAt ?? price) : compareAt,
    status,
    promo,
    variantsInCart,
    justAdded,
    quick,
    setQuick,
    adding,
    busy: isLoading,
    quickAdd,
    /** The simple product's cart line, with − / + that never go above the stock. */
    inCart: line?.id
      ? {
          quantity: lineQty,
          canAdd: lineQty < (product.inventory ?? 0),
          inc: () => incrementItem(line.id!),
          dec: () => (lineQty <= 1 ? removeItem(line.id!) : decrementItem(line.id!)),
        }
      : null,
  }
}

export type ProductCardModel = ReturnType<typeof useProductCard>
