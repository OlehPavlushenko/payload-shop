// useCartPricing({ items, bundles, subscribe?, email?, phone? }): the cart priced by the discounts engine through
// POST /next/cart/price (lib/discounts/cartPricing) — each line's discounts, the summary rows, gifts, free delivery,
// the entered code's state, notes and hints — the same numbers the order will get. The code is the one the shopper
// typed or won (lib/discount storage: popup, wheel); it is re-priced when the cart, the code or the contacts change
// (250 ms after the last change; the previous answer stays meanwhile, so nothing blinks). apply() prices the cart
// with a new code and keeps it when it exists and is on (even if it doesn't apply yet), remove() forgets it.
// The last answer is also kept for the tab (sessionStorage bh-priced, by cart + code without the contacts): a
// reloaded checkout or the drawer → /checkout step starts with those numbers instead of the plain sums, so the
// lines don't render without discounts and gifts and then jump (`current` stays false until the fresh answer).
// Client hook; the code comes from lib/useDiscountCode.
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { normalizeCode, saveDiscountCode } from '@/lib/discount'
import type { CartPrice } from '@/lib/discounts/cartPricing'
import { useDiscountCode } from '@/lib/useDiscountCode'

export type PricingItem = { product: number; variant: number | null; quantity: number }
type Input = {
  items: PricingItem[]
  bundles?: unknown
  subscribe?: unknown
  email?: string
  phone?: string
}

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

const STORE = 'bh-priced'
type Kept = { cart: string; price: CartPrice }

/** The tab's last answer (module copy + sessionStorage, so a reload keeps it) */
let kept: Kept | null = (() => {
  try {
    return typeof window === 'undefined'
      ? null
      : (JSON.parse(sessionStorage.getItem(STORE) || 'null') as Kept | null)
  } catch {
    return null
  }
})()

function keep(cart: string, price: CartPrice) {
  kept = { cart, price }
  try {
    sessionStorage.setItem(STORE, JSON.stringify(kept))
  } catch {}
}

export function useCartPricing(input: Input) {
  // The stored code, and codes saved elsewhere on the page (popup, wheel) while it is open
  const code = useDiscountCode()
  const [priced, setPriced] = useState<CartPrice | null>(null)
  const [pricedKey, setPricedKey] = useState('')
  // The last request that finished (answered or not): while it isn't this cart's, the price is being checked
  const [doneKey, setDoneKey] = useState<string | null>(null)
  const latest = useRef(0)
  // Bumped by refresh(): the same cart asked again (the order was refused because a price changed)
  const [round, setRound] = useState(0)

  const key = JSON.stringify([
    input.items,
    input.bundles ?? null,
    input.subscribe ?? null,
    input.email ?? '',
    input.phone ?? '',
    code,
  ])
  // The same cart and code, whoever is buying (the kept answer's key)
  const cart = JSON.stringify([input.items, input.bundles ?? null, input.subscribe ?? null, code])
  const inputRef = useRef(input)
  useEffect(() => {
    inputRef.current = input
  })

  // An empty cart has no price (adjusted while rendering, not in an effect)
  const empty = !input.items.length
  if (empty && (priced !== null || pricedKey !== key)) {
    setPriced(null)
    setPricedKey(key)
  }
  const checking = !empty && doneKey !== key

  useEffect(() => {
    if (empty) return
    const run = ++latest.current
    const t = window.setTimeout(async () => {
      const r = await fetchPrice(inputRef.current, code)
      if (run !== latest.current) return
      if (r) {
        setPriced(r)
        setPricedKey(key)
        keep(cart, r)
      }
      setDoneKey(key)
    }, 250)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` already holds the items, the contacts and the code
  }, [key, round])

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
    return {
      ok: false,
      message: verdict?.message ?? 'Такого промокоду немає. Перевірте написання.',
    }
  }, [])

  const remove = useCallback(() => saveDiscountCode(null), [])
  const refresh = useCallback(() => setRound((n) => n + 1), [])

  // The answer for the cart as it is now (lines match), else null: callers fall back to their own sums
  // (before the first answer: the tab's kept one for this very cart)
  const shown = priced ?? (!empty && kept?.cart === cart ? kept.price : null)
  const fresh = shown && shown.lines.length === input.items.length ? shown : null
  const status = fresh?.code && code && fresh.code.code === normalizeCode(code) ? fresh.code : null
  return {
    code,
    status,
    priced: fresh,
    current: pricedKey === key,
    checking,
    apply,
    remove,
    refresh,
  }
}

export type CartPricingState = ReturnType<typeof useCartPricing>
