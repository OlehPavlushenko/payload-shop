// What the buyer will pay Nova Poshta, at the checkout (client hook for ./CheckoutPage): once a Nova Poshta city is
// chosen, GET /next/delivery?list=price (lib/checkout/novaposhta.server estimate) for the method, the sum to pay
// and cash on delivery → { cost, codFee } in whole hryvnias, or null (another carrier, no city yet, the carrier
// didn't answer). The cash on delivery fee is always asked for (the page shows it only with «Накладений платіж», so
// switching payment changes nothing here); the sum is sent rounded up to 100 ₴ (the server keeps answers by it),
// asked 400 ms after the last change; the last answer stays on screen while a new one loads (no flicker). Uses React.
'use client'

import { useEffect, useState } from 'react'

import type { CheckoutForm } from '@/lib/checkout/options'

export type DeliveryEstimate = { cost: number; codFee: number }

export function useDeliveryEstimate(
  form: Pick<CheckoutForm, 'carrier' | 'method' | 'cityRef'>,
  toPayKop: number,
) {
  const amount = Math.max(100, Math.ceil(toPayKop / 100 / 100) * 100)
  const key =
    form.carrier === 'np' && form.cityRef
      ? `city=${encodeURIComponent(form.cityRef)}&method=${form.method}&amount=${amount}&cod=1`
      : ''
  const [found, setFound] = useState<{ key: string; value: DeliveryEstimate | null }>({
    key: '',
    value: null,
  })

  useEffect(() => {
    if (!key) return
    let live = true
    const t = window.setTimeout(() => {
      fetch(`/next/delivery?carrier=np&list=price&${key}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((value: DeliveryEstimate | null) => {
          if (live) setFound({ key, value: value && value.cost > 0 ? value : null })
        })
        .catch(() => {})
    }, 400)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [key])

  // No Nova Poshta city: nothing; else the latest answer (an older one while the new one loads)
  return key ? found.value : null
}
