// Opens the cart drawer from anywhere (e.g. after «У кошик» on the product page) without prop drilling:
// a window event that CartModal listens to. Browser-only; uses no libraries.
export const CART_OPEN_EVENT = 'cart:open'

export function openCartDrawer() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CART_OPEN_EVENT))
}
