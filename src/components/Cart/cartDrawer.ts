// Cart signals across the page without prop drilling (window events; browser-only, no libraries):
// - openCartDrawer(): opens the cart drawer (CartModal listens), e.g. after a promo code is won;
// - announceCartAdd(item): «Додано до кошика» with the product (CartAddedDialog listens), after «У кошик» —
//   not while the drawer is open (adding from its «Вам також сподобається»: the drawer itself shows the line).
import { track } from '@/lib/analytics'

export const CART_OPEN_EVENT = 'cart:open'
export const CART_ADDED_EVENT = 'cart:added'

export type CartAdded = { productId?: number; title: string; image?: string | null; options?: string; price: number; quantity: number }

let drawerOpen = false
export const setDrawerOpen = (open: boolean) => {
  drawerOpen = open
}

export function openCartDrawer() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CART_OPEN_EVENT))
}

export function announceCartAdd(item: CartAdded) {
  if (item.productId) track('cart', item.productId)
  if (typeof window !== 'undefined' && !drawerOpen) window.dispatchEvent(new CustomEvent(CART_ADDED_EVENT, { detail: item }))
}
