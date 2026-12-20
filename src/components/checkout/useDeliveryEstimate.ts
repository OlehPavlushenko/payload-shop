// What the buyer will pay Nova Poshta, at the checkout (client hook for ./CheckoutPage): once a Nova Poshta city is
// chosen, GET /next/delivery?list=price (lib/checkout/novaposhta.server estimate) for every method at once — the
// method pills show each one's price, the summary the chosen one's — with the sum to pay and cash on delivery →
// { warehouse, postomat, courier: { cost, codFee } | null } in whole hryvnias, or null (another carrier, no city yet).
// A method the carrier didn't answer for is null. The cash on delivery fee is always asked for (the page shows it
// only with «Накладений платіж», so switching payment changes nothing here); the sum is sent rounded up to 100 ₴ (the
// server keeps answers by it), asked 400 ms after the last change; the last answers stay on screen while new ones
// load (no flicker). Uses React and lib/checkout/options.
'use client'

import { useEffect, useState } from 'react'

import { METHODS, type CheckoutForm, type Method } from '@/lib/checkout/options'

export type DeliveryEstimate = { cost: number; codFee: number }
export type DeliveryEstimates = Record<Method, DeliveryEstimate | null>

const ALL = Object.keys(METHODS) as Method[]

const priceOf = (query: string, method: Method) =>
  fetch(`/next/delivery?carrier=np&list=price&method=${method}&${query}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((v: DeliveryEstimate | null) => (v && v.cost > 0 ? v : null))
    .catch(() => null)

export function useDeliveryEstimates(
  form: Pick<CheckoutForm, 'carrier' | 'cityRef'>,
  toPayKop: number,
): DeliveryEstimates | null {
  const amount = Math.max(100, Math.ceil(toPayKop / 100 / 100) * 100)
  const key =
    form.carrier === 'np' && form.cityRef
      ? `city=${encodeURIComponent(form.cityRef)}&amount=${amount}&cod=1`
      : ''
  const [found, setFound] = useState<{ key: string; value: DeliveryEstimates | null }>({
    key: '',
    value: null,
  })

  useEffect(() => {
    if (!key) return
    let live = true
    const t = window.setTimeout(() => {
      void Promise.all(ALL.map((m) => priceOf(key, m))).then((prices) => {
        if (!live) return
        const value = Object.fromEntries(ALL.map((m, i) => [m, prices[i]])) as DeliveryEstimates
        setFound({ key, value: prices.some(Boolean) ? value : null })
      })
    }, 400)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [key])

  // No Nova Poshta city: nothing; else the latest answers (older ones while the new ones load)
  return key ? found.value : null
}
