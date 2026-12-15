// Cash on delivery for this buyer and sum (client hook for ./CheckoutPage): GET /next/checkout/cod with the phone (once
// complete; before that the buyer counts as new) and the sum to pay → { allowed, reason?, prepay } from the shop's
// «захист від відмов» rules (lib/checkout/codGuard). Asked 400 ms after the last change; the last answer stays while a
// new one loads (no flicker). null until the first answer. `onBlocked` runs when cash on delivery turns out not to be
// offered (the page then moves the choice to another payment). Uses React, lib/checkout/options formatPhone.
'use client'

import { useEffect, useRef, useState } from 'react'

import { formatPhone } from '@/lib/checkout/options'

export type CodAdvice = { allowed: boolean; reason?: string; prepay: number }

export function useCodGuard(phone: string, toPayKop: number, onBlocked?: () => void) {
  const p = formatPhone(phone)
  const key =
    toPayKop > 0 ? `phone=${encodeURIComponent(p.length === 17 ? p : '')}&amount=${toPayKop}` : ''
  const [found, setFound] = useState<CodAdvice | null>(null)
  const blocked = useRef(onBlocked)
  useEffect(() => {
    blocked.current = onBlocked
  })

  useEffect(() => {
    if (!key) return
    let live = true
    const t = window.setTimeout(() => {
      fetch(`/next/checkout/cod?${key}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((v: CodAdvice | null) => {
          if (!live || !v) return
          setFound(v)
          if (!v.allowed) blocked.current?.()
        })
        .catch(() => {})
    }, 400)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [key])

  return key ? found : null
}
