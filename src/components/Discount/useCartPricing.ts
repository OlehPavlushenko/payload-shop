// useCartPricing({ items, bundles, email?, phone? }): the cart priced by the discounts engine through
// POST /next/cart/price (lib/discounts/cartPricing) — each line's discounts, the summary rows, gifts, free delivery,
// the entered code's state, notes and hints — the same numbers the order will get. The code is the one the shopper
// typed or won (lib/discount storage: popup, wheel); it is re-priced when the cart, the code or the contacts change
// (250 ms after the last change; the previous answer stays meanwhile, so nothing blinks). apply() prices the cart
// with a new code and keeps it when it exists and is on (even if it doesn't apply yet), remove() forgets it.
// Client hook.
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { DISCOUNT_EVENT, normalizeCode, readDiscountCode, saveDiscountCode } from '@/lib/discount'
import type { CartPrice } from '@/lib/discounts/cartPricing'

export type PricingItem = { product: number; variant: number | null; quantity: number }
type Input = { items: PricingItem[]; bundles?: unknown; email?: string; phone?: string }

async function fetchPrice(input: Input, code: string | null): Promise<CartPrice | null> {
  try {
    const res = await fetch('/next/cart/price', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, code }),
    })
    if (!res.ok) return null
    return (await res.json()) as CartPrice
  } catch {
    return null
  }
}

export function useCartPricing(input: Input) {
  const [code, setCode] = useState<string | null>(null)
  const [priced, setPriced] = useState<CartPrice | null>(null)
  const [pricedKey, setPricedKey] = useState('')
  const [checking, setChecking] = useState(false)
  const latest = useRef(0)

  // The stored code, and codes saved elsewhere on the page (popup, wheel) while it is open
  useEffect(() => {
    setCode(readDiscountCode())
    const onChange = (e: Event) => setCode((e as CustomEvent<string | null>).detail)
    window.addEventListener(DISCOUNT_EVENT, onChange)
    return () => window.removeEventListener(DISCOUNT_EVENT, onChange)
  }, [])

  const key = JSON.stringify([input.items, input.bundles ?? null, input.email ?? '', input.phone ?? '', code])
  const inputRef = useRef(input)
  inputRef.current = input

  useEffect(() => {
    if (!input.items.length) {
      setPriced(null)
      setPricedKey(key)
      return
    }
    const run = ++latest.current
    setChecking(true)
    const t = window.setTimeout(async () => {
      const r = await fetchPrice(inputRef.current, code)
      if (run !== latest.current) return
      if (r) {
        setPriced(r)
        setPricedKey(key)
      }
      setChecking(false)
    }, 250)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const apply = useCallback(async (value: string): Promise<{ ok: boolean; message?: string }> => {
    const c = normalizeCode(value)
    if (!c) return { ok: false, message: 'Введіть промокод.' }
    const r = await fetchPrice(inputRef.current, c)
    if (!r) return { ok: false, message: 'Не вдалося перевірити код. Спробуйте ще раз.' }
    const verdict = r.code
    if (verdict?.ok || verdict?.keep) {
      saveDiscountCode(c)
      return { ok: true, message: verdict.message }
    }
    return { ok: false, message: verdict?.message ?? 'Такого промокоду немає. Перевірте написання.' }
  }, [])

  const remove = useCallback(() => saveDiscountCode(null), [])

  // The answer for the cart as it is now (lines match), else null: callers fall back to their own sums
  const fresh = priced && priced.lines.length === input.items.length ? priced : null
  const status = fresh?.code && code && fresh.code.code === normalizeCode(code) ? fresh.code : null
  return { code, status, priced: fresh, current: pricedKey === key, checking, apply, remove }
}

export type CartPricingState = ReturnType<typeof useCartPricing>
