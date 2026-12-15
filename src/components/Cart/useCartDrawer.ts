// What the cart drawer knows and does, without its look (docs/ARCHITECTURE.md step 3): open / closed (closes on
// navigation, opens on CART_OPEN_EVENT after «У кошик», closes on CART_CLOSE_EVENT; tells cartDrawer it is open so
// «Додано до кошика» stays away), whether it sits on /checkout (then its button goes back to the form), the cart's
// lines with sets and «Більше — вигідніше» (./lines useCartLines), the engine's prices (useCartPricing → POST
// /next/cart/price with the subscribed lines, the same as the order; until its first answer the sets and volume counted here), the total,
// everything saved and the discount rows. The default drawer (./CartModal) and a client's own one draw it.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { useCartPricing } from '@/components/Discount/useCartPricing'
import { useSubs } from '@/components/subscription/useSubs'
import { subsFor } from '@/lib/subscriptions'
import type { Cart } from '@/payload-types'

import { CART_CLOSE_EVENT, CART_OPEN_EVENT, setDrawerOpen } from './cartDrawer'
import { discountRowsOf, pricingItems, useCartLines } from './lines'

export function useCartDrawer() {
  const cart = useCart().cart as Cart | undefined
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()

  // Close on navigation (e.g. a product link or «До каталогу»); open on «У кошик».
  const [shownOn, setShownOn] = useState(pathname)
  if (shownOn !== pathname) {
    setShownOn(pathname)
    setIsOpen(false)
  }
  useEffect(() => setDrawerOpen(isOpen), [isOpen])
  // On the checkout page the drawer only edits the cart: its button goes back to the form
  const onCheckout = pathname.startsWith('/checkout')
  useEffect(() => {
    const open = () => setIsOpen(true)
    const close = () => setIsOpen(false)
    window.addEventListener(CART_OPEN_EVENT, open)
    window.addEventListener(CART_CLOSE_EVENT, close)
    return () => {
      window.removeEventListener(CART_OPEN_EVENT, open)
      window.removeEventListener(CART_CLOSE_EVENT, close)
    }
  }, [])

  const {
    items,
    lines,
    productIDs,
    totalQuantity,
    subtotal,
    savings,
    volume,
    bundle,
    bundleGroups,
    bundlePartial,
    bundleClaims,
  } = useCartLines(cart)
  // «Підписка»: the lines the buyer subscribes to (components/subscription/useSubs)
  const subs = subsFor(useSubs(), pricingItems(lines))
  const pricing = useCartPricing({
    items: pricingItems(lines),
    bundles: bundleClaims,
    subscribe: subs,
  })
  const p = pricing.priced
  const total = p ? p.goods : Math.max(0, subtotal - bundle - volume)
  const allSavings = savings + (p ? p.discountTotal : bundle + volume)
  const rows = discountRowsOf(p, bundleGroups, volume)

  return {
    cart,
    isOpen,
    setIsOpen,
    onCheckout,
    items,
    lines,
    productIDs,
    totalQuantity,
    subtotal,
    savings,
    volume,
    bundle,
    bundleGroups,
    bundlePartial,
    bundleClaims,
    pricing,
    p,
    total,
    allSavings,
    rows,
  }
}
