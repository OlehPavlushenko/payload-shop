// Cart signals across the page without prop drilling (window events; browser-only, no libraries):
// - openCartDrawer(): opens the cart drawer (CartModal listens), e.g. after a promo code is won;
// - closeCartDrawer(): closes it (a link to the page already open, e.g. the set's «Змінити» on /bundle/<slug>);
// - announceCartAdd(item): «Додано до кошика» with the product (CartAddedDialog listens), after «У кошик» —
//   not while the drawer is open (adding from its «Вам також сподобається»: the drawer itself shows the line);
//   first the photo flies into the header cart (./flyToCart), then the dialog opens.
import { track } from '@/lib/analytics'

import { flyToCart } from './flyToCart'

export const CART_OPEN_EVENT = 'cart:open'
export const CART_ADDED_EVENT = 'cart:added'
export const CART_CLOSE_EVENT = 'cart:close'

export type CartAdded = { productId?: number; title: string; image?: string | null; options?: string; price: number; quantity: number }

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
  if (typeof window === 'undefined') return
  void flyToCart(item.image).then(() => {
    if (!drawerOpen) window.dispatchEvent(new CustomEvent(CART_ADDED_EVENT, { detail: item }))
  })
}
