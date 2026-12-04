// The order panel's data and actions (client hook): loads GET /api/orders/:id/manage (order, tracking, the buyer's
// other orders, the sender branch, whether fiscal receipts are on) and runs actions with POST to the same address
// (`busy` names the running one; a delivery price quote is kept in `price`; a new waybill gets a toast); after an
// action the page reloads so the form below shows the same data. Uses @payloadcms/ui toast.
'use client'

import { toast } from '@payloadcms/ui'
import { useCallback, useEffect, useState } from 'react'

import type { Data } from './shared'

export function useOrderManage(id: string | number | undefined) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [price, setPrice] = useState<string>('')

  // The state is set when the answer arrives (callbacks, so the effect below may start the load)
  const refresh = useCallback((): Promise<void> => {
    if (!id) return Promise.resolve()
    return fetch(`/api/orders/${id}/manage`, { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        if (!d.ok) throw new Error(d.message)
        setData(d)
        setError('')
      })
      .catch((e: Error) => setError(e.message || 'Не вдалося завантажити'))
  }, [id])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const act = async (action: string, body: Record<string, unknown> = {}, reload = true) => {
    setBusy(action)
    try {
      const r = await fetch(`/api/orders/${id}/manage`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...body }),
      })
      const d = await r.json()
      if (!d.ok) throw new Error(d.message)
      if (d.quote) {
        setPrice(`${d.quote.cost} ₴${d.quote.codFee ? ` + ${d.quote.codFee} ₴ за повернення грошей` : ''}`)
      }
      if (d.waybill) toast.success(`ТТН ${d.waybill.number} створено`)
      if (reload) window.location.reload()
      return d
    } catch (e) {
      toast.error((e as Error).message || 'Не вдалося')
    } finally {
      setBusy('')
    }
  }

  return { data, error, busy, price, act }
}
