// «Додати до замовлення?» inside the cart drawer, under the lines, like the theme's snippets/cart-upsell: the cart's
// recommendations (useRecommended — the shop's picks, similar products, bestsellers) minus those already in the cart.
// On every width the first 3 as small rows (./RecRow: photo, title, price, outlined «+») under the order card, quieter
// than the buyer's own lines (remark №3: they looked the same and the added product was lost among them) — more only
// distracts from the order (checkout-review 2026-12-09). Phones used to get a card slider: its cards kept empty strips,
// cut the titles and the footer cut them in half on the first screen (visual-qa 2026-12-13), so rows there too.
// Nothing when no products are left. Uses useRecommended, ./RecRow, ./cart.css (the rows' hover hints).
'use client'

import React from 'react'

import { RecRow } from './RecRow'
import { useRecommended } from './useCartExtras'
import './cart.css'

const ROWS = 3
const heading = 'font-sans text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase'

export function CartUpsell({ inCartIDs, open }: { inCartIDs: number[]; open: boolean }) {
  const products = useRecommended(inCartIDs, open)
  if (!products.length) return null

  return (
    <section aria-labelledby="cart-upsell-title" className="pt-5 pb-3">
      <h2 className={`${heading} mb-1`} id="cart-upsell-title">
        Додати до замовлення?
      </h2>
      <ul className="-mx-2">
        {products.slice(0, ROWS).map((p) => (
          <RecRow key={p.id} product={p} />
        ))}
      </ul>
    </section>
  )
}
