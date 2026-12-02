// Free delivery: the default threshold and how the shop's setting (CheckoutSettings global «freeShippingFrom», in
// hryvnias; 0 = never free) becomes kopecks. The storefront reads it through providers/ShopSettings
// (useFreeShipping), the checkout's server side through the global. Amounts are kopecks, like prices. No imports.

/** Default: orders from 2 500 ₴ ship free (branch or postomat). */
export const FREE_SHIPPING_THRESHOLD = 250000

/** Kopecks from the global's hryvnias (missing → the default; 0 → never free). */
export const freeShippingKop = (uah: number | null | undefined) =>
  uah == null ? FREE_SHIPPING_THRESHOLD : Math.max(0, Math.round(uah * 100))

/** Is delivery free? A courier is always paid; 0 = no free delivery. */
export const isFreeDelivery = (subtotal: number, threshold: number, courier: boolean) =>
  !courier && threshold > 0 && subtotal >= threshold
