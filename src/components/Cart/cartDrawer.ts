// Cart signals across the page without prop drilling (window events; browser-only, no libraries):
// - openCartDrawer(): opens the cart drawer (CartModal listens), e.g. after a promo code is won;
// - closeCartDrawer(): closes it (a link to the page already open, e.g. the set's «Змінити» on /bundle/<slug>);
// - announceCartAdd(item): «Додано в кошик» with the product (CartAddedDialog listens: the drawer on desktop, a
//   bottom panel on phones), after «У кошик» — not while the drawer is open (adding from its «Вам також
//   сподобається»: the drawer itself shows the line); first the photo flies into the header cart (./flyToCart);
// - markAddedLine / wasJustAdded / LINE_ADDED_EVENT: the drawer's line of the product just added lights up once — a
//   new line checks on mount, a line already shown (or added from the drawer's own recommendations) hears the event.
import { track } from '@/lib/analytics'
import { adEvent } from '@/lib/ads/browser'

import { flyToCart } from './flyToCart'

export const CART_OPEN_EVENT = 'cart:open'
export const CART_ADDED_EVENT = 'cart:added'
export const CART_CLOSE_EVENT = 'cart:close'
export const LINE_ADDED_EVENT = 'cart:line-added'

// categories: for the automatic discount's price in «Додано в кошик» (the cart's own product copy has none)
export type CartAdded = {
  productId?: number
  variantId?: number
  title: string
  image?: string | null
  options?: string
  price: number
  quantity: number
  categories?: unknown
}

let drawerOpen = false
export const setDrawerOpen = (open: boolean) => {
  drawerOpen = open
}

export function openCartDrawer() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CART_OPEN_EVENT))
}

export function closeCartDrawer() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CART_CLOSE_EVENT))
}

export function announceCartAdd(item: CartAdded) {
  if (item.productId) track('cart', item.productId)
  if (item.productId)
    adEvent('cart', [
      {
        id: item.productId,
        variant: item.variantId,
        title: item.title,
        options: item.options,
        price: item.price,
        quantity: item.quantity,
      },
    ])
  if (typeof window === 'undefined') return
  // Buying now: the promo popup stays away for this visit (components/Promo/usePopupTrigger)
  try {
    sessionStorage.setItem('bh-carted', '1')
  } catch {}
  // Added inside the open drawer (its recommendations): no dialog, the line itself shows «Додано»
  if (drawerOpen) markAddedLine(item)
  void flyToCart(item.image).then(() => {
    if (!drawerOpen) window.dispatchEvent(new CustomEvent(CART_ADDED_EVENT, { detail: item }))
  })
}

// The product just added: the drawer's matching line flashes once when it mounts within a few seconds
let added: { productId?: number; variantId?: number; at: number } | null = null

export function markAddedLine(item: Pick<CartAdded, 'productId' | 'variantId'>) {
  added = { productId: item.productId, variantId: item.variantId, at: Date.now() }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(LINE_ADDED_EVENT))
}

export function wasJustAdded(productId: number, variantId?: number | null) {
  if (!added || Date.now() - added.at > 4000 || added.productId !== productId) return false
  return added.variantId == null || added.variantId === variantId
}
