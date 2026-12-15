// Cart lines on the server: cartLinesIn turns what a browser sent ({ product, variant, quantity }[]) into clean lines
// (integer ids, 1–99 pieces, at most 50) for the checkout (placeOrder.server), the checkout drafts (drafts.server),
// the cart pricing route (/next/cart/price), «Перевірити» of a promo code (collections/Discounts) and the discount
// preview in the admin (lib/discounts/adminEndpoints); giftInfo reads a gift line's product link and photo.
// Uses the Payload Local API.
import type { Payload } from 'payload'

import type { Media, Product } from '@/payload-types'

export type CartLineInput = { product: number; variant: number | null; quantity: number }

/** The buyer's cart lines, checked: integer product (and variant) ids, 1–99 pieces; at most `max` lines. */
export function cartLinesIn(raw: unknown, max = 50): CartLineInput[] {
  return (Array.isArray(raw) ? raw : [])
    .map((x) => (x ?? {}) as { product?: unknown; variant?: unknown; quantity?: unknown })
    .map((x) => ({
      product: Number(x.product),
      variant: x.variant ? Number(x.variant) : null,
      quantity: Math.floor(Number(x.quantity)),
    }))
    .filter(
      (x) =>
        Number.isInteger(x.product) &&
        x.quantity > 0 &&
        x.quantity <= 99 &&
        (x.variant === null || Number.isInteger(x.variant)),
    )
    .slice(0, max)
}

/** A gift line's product: its title, page slug and first photo (null when the product is gone). */
export async function giftInfo(payload: Payload, product: number) {
  const p = (await payload
    .findByID({ collection: 'products', id: product, depth: 1, overrideAccess: true })
    .catch(() => null)) as Product | null
  if (!p) return null
  const img = p.gallery?.[0]?.image
  return {
    title: p.title,
    slug: p.slug ?? '',
    image: img && typeof img === 'object' ? ((img as Media).url ?? null) : null,
  }
}
