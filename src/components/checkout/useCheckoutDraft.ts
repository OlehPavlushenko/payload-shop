// The checkout's unfinished-order keeping (client hook; the server side is lib/checkout/drafts.server):
// - a key for this checkout kept on the device (localStorage «bh-checkout-draft»), new after an order;
// - autosave: 1.5 s after the form or the cart changes, once a phone (+380…) or an email is valid, the form and
//   the cart go to POST /next/checkout/draft — so a manager can call if the buyer leaves;
// - the manager's resume link (/checkout?resume=<key>.<token>): the draft's items replace the cart, its form fills
//   the page, then the address becomes /checkout. While that runs, `resuming` is true (the page shows a note);
// - a «курс закінчується» reminder's link (/checkout?reorder=<n>.<sig>, GET /next/reorder): the order's lines still on
//   sale replace the cart, its delivery fills the form, its one-off code is kept (lib/discount saveDiscountCode).
// Uses the ecommerce plugin's cart actions passed in, lib/attribution and lib/checkout/options.
'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { readAttribution } from '@/lib/attribution'
import { saveDiscountCode } from '@/lib/discount'
import { REORDER_REF } from '@/lib/reorder'
import { digits, formatPhone } from '@/lib/phone'
import { type CheckoutForm } from '@/lib/checkout/options'

const STORE = 'bh-checkout-draft'
const newKey = () => crypto.randomUUID()
const noSubscribe = () => () => {}

export type DraftItem = { product: number | null; variant: number | null; quantity: number }

type Args = {
  form: CheckoutForm
  items: DraftItem[]
  ready: boolean
  setForm: (f: (cur: CheckoutForm) => CheckoutForm) => void
  addItem: (item: { product: number; variant?: number }, quantity?: number) => Promise<unknown>
  clearCart: () => Promise<unknown>
  /** The app «Незавершені» on: autosave the draft (resume links work either way while it is on). */
  enabled?: boolean
}

export function useCheckoutDraft({
  form,
  items,
  ready,
  setForm,
  addItem,
  clearCart,
  enabled = true,
}: Args) {
  const key = useRef('')
  // The manager's resume link in the address (read in the browser only), and the link already handled
  const resumeParam = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(location.search).get('resume'),
    () => null,
  )
  const resumeRef =
    resumeParam && /^[\w-]{8,64}\.[0-9a-f]{16,64}$/.test(resumeParam) ? resumeParam : null
  const reorderParam = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(location.search).get('reorder'),
    () => null,
  )
  const reorderRef = reorderParam && REORDER_REF.test(reorderParam) ? reorderParam : null
  const [handled, setHandled] = useState<string | null>(null)
  const resuming =
    (!!resumeRef && handled !== resumeRef) || (!!reorderRef && handled !== reorderRef)

  useEffect(() => {
    try {
      key.current = JSON.parse(localStorage.getItem(STORE) || '{}').key || ''
    } catch {
      key.current = ''
    }
    if (!key.current) key.current = newKey()
    try {
      localStorage.setItem(STORE, JSON.stringify({ key: key.current }))
    } catch {
      // not kept
    }
  }, [])

  // The resume link: the draft's items replace the cart, its form fills the page, then the address becomes /checkout
  useEffect(() => {
    const ref = resumeRef
    if (!ref) return
    void (async () => {
      try {
        const d = await (
          await fetch(`/next/checkout/resume?ref=${encodeURIComponent(ref)}`, { cache: 'no-store' })
        ).json()
        if (d.ok && d.items?.length) {
          await clearCart().catch(() => {})
          for (const i of d.items)
            await addItem(
              { product: i.product, ...(i.variant ? { variant: i.variant } : {}) },
              i.quantity,
            )
          setForm((f) => ({ ...f, ...d.form, comment: d.form?.comment ?? '' }))
          key.current = d.key
          localStorage.setItem(STORE, JSON.stringify({ key: d.key }))
        }
      } catch {
        // the link didn't work: the page stays as it was
      } finally {
        history.replaceState(null, '', '/checkout')
        setHandled(ref)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link: the cart actions and setForm change with every render
  }, [resumeRef])

  // A reminder's «Повторити замовлення»: the same way, from the old order
  useEffect(() => {
    const ref = reorderRef
    if (!ref) return
    void (async () => {
      try {
        const d = await (
          await fetch(`/next/reorder?ref=${encodeURIComponent(ref)}`, { cache: 'no-store' })
        ).json()
        if (d.ok && d.items?.length) {
          await clearCart().catch(() => {})
          for (const i of d.items)
            await addItem(
              { product: i.product, ...(i.variant ? { variant: i.variant } : {}) },
              i.quantity,
            )
          setForm((f) => ({ ...f, ...d.form, comment: '' }))
          if (d.code) saveDiscountCode(d.code)
        }
      } catch {
        // the link didn't work: the page stays as it was
      } finally {
        history.replaceState(null, '', '/checkout')
        setHandled(ref)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link: the cart actions and setForm change with every render
  }, [reorderRef])

  // Autosave once there's a way to reach the buyer
  const itemsSig = JSON.stringify(items)
  useEffect(() => {
    if (!enabled || !ready || resuming || !items.length) return
    const reachable =
      digits(formatPhone(form.phone)).length === 12 ||
      /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())
    if (!reachable) return
    const t = window.setTimeout(() => {
      void fetch('/next/checkout/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: key.current, form, items, attribution: readAttribution() }),
        keepalive: true,
      }).catch(() => {})
    }, 1500)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- itemsSig stands for items (a new array every render)
  }, [form, itemsSig, ready, resuming, enabled])

  /** After the order: the next checkout is a new draft. */
  const reset = useCallback(() => {
    key.current = newKey()
    try {
      localStorage.setItem(STORE, JSON.stringify({ key: key.current }))
    } catch {
      // not kept
    }
  }, [])

  return { draftKey: key, resuming, reset }
}
