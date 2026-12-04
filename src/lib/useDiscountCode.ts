// useDiscountCode(): the discount code the cart uses (entered in the drawer, or won in the popup / spin wheel),
// following every change on the page (the lib/discount event); null on the server and during hydration.
// Client React hook on useSyncExternalStore and lib/discount.
import { useSyncExternalStore } from 'react'

import { currentDiscountCode, DISCOUNT_EVENT } from '@/lib/discount'

const subscribe = (onChange: () => void) => {
  window.addEventListener(DISCOUNT_EVENT, onChange)
  return () => window.removeEventListener(DISCOUNT_EVENT, onChange)
}

export function useDiscountCode(): string | null {
  return useSyncExternalStore(subscribe, currentDiscountCode, () => null)
}
