// What the cart will ask for the picked goods of «Разом вигідніше» (./BoughtTogether) when automatic promotions touch
// them («2+1», −10% on a brand): the discounts don't add up, so the sum comes from the discounts engine on the server
// (POST /next/cart/price, nothing is saved), without the buyer's code or cart. null until the answer for exactly these
// goods, on a failure, or while `ask` is false — the block then shows its own estimate. Uses utilities/api.
'use client'

import { useEffect, useState } from 'react'

import { api } from '@/utilities/api'

type Item = { product: number; variant?: number }
type Claim = { slug: string; products: number[]; variants: (number | null)[] }

export function useTogetherPrice(items: Item[], claim: Claim | null, ask: boolean): number | null {
  const body = JSON.stringify({
    items: items.map((i) => ({ product: i.product, variant: i.variant ?? null, quantity: 1 })),
    bundles: claim ? [claim] : [],
  })
  const [answer, setAnswer] = useState<{ body: string; total: number } | null>(null)

  useEffect(() => {
    if (!ask) return
    const stop = new AbortController()
    const t = window.setTimeout(() => {
      api<{ lines: { total: number }[] }>('/next/cart/price', JSON.parse(body), {
        signal: stop.signal,
      })
        .then((r) => setAnswer({ body, total: r.lines.reduce((s, l) => s + l.total, 0) }))
        // The estimate stays; the cart counts the exact sum anyway
        .catch(() => undefined)
    }, 150)
    return () => {
      window.clearTimeout(t)
      stop.abort()
    }
  }, [ask, body])

  return ask && answer?.body === body ? answer.total : null
}
