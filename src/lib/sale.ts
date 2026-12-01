// Sale (compare-at) price helpers for the storefront: whether an old price is a real sale and the «−N%»
// discount, the way the theme's snippets/discount-percent rounds it. Amounts in kopecks. No imports.

/** The old price when it is above the price (a sale), else null. */
export function saleCompareAt(price?: number | null, compareAt?: number | null): number | null {
  if (typeof price !== 'number' || typeof compareAt !== 'number') return null
  return compareAt > price ? compareAt : null
}

/** 949 ₴ instead of 1 449 ₴ → 35 (percent off, rounded); 0 when not on sale. */
export function discountPercent(price?: number | null, compareAt?: number | null): number {
  const old = saleCompareAt(price, compareAt)
  if (!old || typeof price !== 'number') return 0
  return Math.round(((old - price) / old) * 100)
}
