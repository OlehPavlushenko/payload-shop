// Thank-you page actions for an order that isn't settled (components used by app/(app)/checkout/thank-you):
// - PaymentRetry: after a declined card (or prepayment: then only «Спробувати ще раз») — «Спробувати ще раз» (a new WayForPay attempt) or «Оплачу при
//   отриманні» (the order switches to cash on delivery), through POST /next/checkout/retry;
// - WaitForPayment: while the bank hasn't answered — re-reads the page every 5 s for a minute.
// Uses lib/checkout/postToPayment, next/navigation, ui/button.
'use client'

import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { postToPayment } from '@/lib/checkout/postToPayment'

export function PaymentRetry({
  order,
  token,
  prepay = false,
}: {
  order: number
  token: string
  prepay?: boolean
}) {
  const router = useRouter()
  const [busy, setBusy] = useState<null | 'card' | 'cod'>(null)
  const [error, setError] = useState<string | null>(null)

  async function act(action: 'card' | 'cod') {
    setBusy(action)
    setError(null)
    try {
      const res = await fetch('/next/checkout/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order, t: token, action }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) throw new Error(data.message)
      // Cash on delivery with a prepayment answers with its card payment too
      if (data.payment) postToPayment(data.payment.action, data.payment.fields)
      else {
        router.refresh()
        setBusy(null)
      }
    } catch (e) {
      setError((e as Error).message || 'Не вдалося. Спробуйте ще раз.')
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap justify-center gap-3">
        <Button className="min-w-55" disabled={!!busy} onClick={() => act('card')} size="lg">
          {busy === 'card' && <Loader2 className="size-4 animate-spin" />}
          Спробувати ще раз
        </Button>
        {/* A prepayment order is already «при отриманні»: only its prepayment is retried */}
        {!prepay && (
          <Button
            className="min-w-55"
            disabled={!!busy}
            onClick={() => act('cod')}
            size="lg"
            variant="outline"
          >
            {busy === 'cod' && <Loader2 className="size-4 animate-spin" />}
            Оплачу при отриманні
          </Button>
        )}
      </div>
      <p aria-live="polite" className="min-h-5 text-sm text-destructive">
        {error}
      </p>
    </div>
  )
}

export function WaitForPayment() {
  const router = useRouter()
  useEffect(() => {
    let n = 0
    const t = window.setInterval(() => {
      if (++n > 12) return window.clearInterval(t)
      router.refresh()
    }, 5000)
    return () => window.clearInterval(t)
  }, [router])
  return null
}
