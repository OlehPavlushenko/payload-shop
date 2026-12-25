// What the product page's buy box knows, without its look (docs/ARCHITECTURE.md step 3): the chosen variant's price,
// the automatic discount (usePromoBadge; one that lowers every unit lowers the shown price, the usual one crossed
// out), «Більше — вигідніше» tiers, how many more fit in the cart (stock), the quantity (back to 1 on a variant
// change, never over the stock), the free-delivery line counting the cart, the photo for the floating bar, and the
// «view» analytics event. The default buy box (./ProductBuyBox) and a client's own one draw it. Uses
// useProductSelection, useCartRoom, the shop settings, lib/quantityBreaks, lib/discounts/promoBadges, lib/analytics.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { useEffect, useState } from 'react'

import { useCartRoom } from '@/components/Cart/AddToCart'
import { lineImage } from '@/components/Cart/lines'
import { track } from '@/lib/analytics'
import { adEvent } from '@/lib/ads/browser'
import { formatUAH } from '@/lib/currency'
import { promoPrice } from '@/lib/discounts/promoBadges'
import { tiersFor } from '@/lib/quantityBreaks'
import type { Product } from '@/payload-types'
import { useFreeShipping, usePromoBadge, useShopVolume } from '@/providers/ShopSettings'

import { useProductSelection } from './useProductSelection'

export function useBuyBox(product: Product) {
  const { price, compareAt, optionsLabel, selectedVariant } = useProductSelection(product)
  const firstImage = product.gallery?.find(
    (g) => typeof g.image === 'object' && g.image?.url,
  )?.image
  const thumb = typeof firstImage === 'object' ? firstImage : undefined
  const { room, inventory } = useCartRoom(product)
  const freeFrom = useFreeShipping()
  const breaks = tiersFor(product, useShopVolume())
  const promo = usePromoBadge({
    id: product.id,
    categories: product.categories,
    onSale: !!compareAt && compareAt > (price ?? 0),
  })
  // The price the cart will count (an automatic −10% etc.), the usual one crossed out
  const promoted = promoPrice(promo, price)
  const shown = promoted ?? price
  const crossed = promoted ? (compareAt && compareAt > (price ?? 0) ? compareAt : price) : compareAt
  // The floating bar's photo follows the chosen variant
  const barImage = lineImage(product, selectedVariant ?? null) ?? thumb
  const [quantity, setQuantity] = useState(1)
  // The free-delivery line counts what is already in the cart (and this product at the chosen quantity)
  const { cart } = useCart()
  const inCartSum = cart?.subtotal ?? 0
  const freeLine = !freeFrom
    ? 'Доставка за тарифами перевізника'
    : inCartSum >= freeFrom
      ? 'Доставка вже безкоштовна'
      : inCartSum > 0 && inCartSum + (shown ?? 0) * quantity >= freeFrom
        ? 'З цим товаром — доставка безкоштовна'
        : inCartSum > 0
          ? `Ще ${formatUAH(freeFrom - inCartSum)} до безкоштовної доставки`
          : `Безкоштовна доставка від ${formatUAH(freeFrom)}`
  // Where free delivery works (one wording with the cart and checkout: a courier always pays)
  const freeWhere = freeFrom ? 'У відділення й поштомат' : ''

  // A new variant starts from 1 again; never ask for more than fits in stock.
  const variantId = selectedVariant?.id
  const [quantityFor, setQuantityFor] = useState(variantId)
  if (quantityFor !== variantId) {
    setQuantityFor(variantId)
    setQuantity(1)
  }
  const max = Math.max(1, room)

  useEffect(() => {
    track('view', product.id)
    adEvent('view', [{ id: product.id, title: product.title, price: product.priceInUAH ?? 0 }])
    // once per product, not per variant
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id])

  return {
    price,
    compareAt,
    optionsLabel,
    selectedVariant,
    thumb,
    room,
    inventory,
    breaks,
    promo,
    promoted,
    group: promo?.group ?? null,
    shown,
    crossed,
    barImage,
    quantity,
    setQuantity,
    freeLine,
    freeWhere,
    max,
  }
}
