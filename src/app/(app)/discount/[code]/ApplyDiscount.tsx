// Client part of /discount/<CODE>: saves the code (src/lib/discount) and replaces the URL with the target page.
// Shows a short note while redirecting (no layout to jump).
'use client'

import { useRouter } from 'next/navigation'
import React, { useEffect } from 'react'

import { normalizeCode, saveDiscountCode } from '@/lib/discount'

export function ApplyDiscount({ code, redirectTo }: { code: string; redirectTo: string }) {
  const router = useRouter()
  useEffect(() => {
    saveDiscountCode(code)
    router.replace(redirectTo)
  }, [code, redirectTo, router])

  return (
    <p className="container py-24 text-center text-muted-foreground" role="status">
      Промокод <strong className="text-heading">{normalizeCode(code)}</strong> збережено —
      застосуємо його в кошику.
    </p>
  )
}
