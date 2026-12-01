// useDiscount(subtotal): the shopper's promo code (from src/lib/discount storage — typed in the cart or won in
// the popup / spin wheel) checked against the current subtotal by POST /api/discounts/validate. Re-checks when
// the subtotal or the code changes (e.g. «−100 ₴ від 1000 ₴» turns on/off as items change). apply() validates a
// new code first and keeps it only if it exists; remove() forgets it. Client hook.
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import {
  DISCOUNT_EVENT,
  normalizeCode,
  readDiscountCode,
  saveDiscountCode,
  type DiscountResult,
} from '@/lib/discount'

async function validate(code: string, subtotal: number): Promise<DiscountResult> {
  try {
    const res = await fetch('/api/discounts/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, subtotal }),
    })
    if (!res.ok) throw new Error(String(res.status))
    return (await res.json()) as DiscountResult
  } catch {
    return { valid: false, code, message: 'Не вдалося перевірити код. Спробуйте ще раз.' }
  }
}

export function useDiscount(subtotal: number) {
  const [code, setCode] = useState<string | null>(null)
  const [result, setResult] = useState<DiscountResult | null>(null)
  const [checking, setChecking] = useState(false)
  const latest = useRef(0)

  // The stored code, and codes saved elsewhere on the page (popup, wheel) while it is open.
  useEffect(() => {
    setCode(readDiscountCode())
    const onChange = (e: Event) => setCode((e as CustomEvent<string | null>).detail)
    window.addEventListener(DISCOUNT_EVENT, onChange)
    return () => window.removeEventListener(DISCOUNT_EVENT, onChange)
  }, [])

  useEffect(() => {
    if (!code) {
      setResult(null)
      return
    }
    const run = ++latest.current
    setChecking(true)
    const t = window.setTimeout(async () => {
      const r = await validate(code, subtotal)
      if (run === latest.current) {
        setResult(r)
        setChecking(false)
      }
    }, 250)
    return () => window.clearTimeout(t)
  }, [code, subtotal])

  const apply = useCallback(
    async (input: string): Promise<DiscountResult> => {
      const c = normalizeCode(input)
      const r = await validate(c, subtotal)
      // A code that exists but needs a bigger order is kept: it switches on when the cart grows.
      const exists = r.valid || (!r.valid && r.message.startsWith('Код діє від'))
      if (exists) saveDiscountCode(c)
      return r
    },
    [subtotal],
  )

  const remove = useCallback(() => saveDiscountCode(null), [])

  const discount = result?.valid ? result.discount : 0
  return { code, result, checking, apply, remove, discount, freeShipping: !!(result?.valid && result.freeShipping) }
}
