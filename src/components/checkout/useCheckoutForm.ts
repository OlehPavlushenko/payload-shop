// The checkout form's state (client hook for ./CheckoutPage): the fields with the shop's first carrier and payment,
// kept on this device (localStorage «bh-checkout-form», the comment left out) so a reload or a later visit doesn't
// lose it; a signed-in buyer's name, email and saved address (lib/checkout/savedAddress) fill in where empty; set / patch re-check the fields once the buyer
// tried to submit; check() marks every error and returns them. The rules are lib/checkout/options checkForm plus
// the directory carriers' «pick from the list».
'use client'

import { useCallback, useEffect, useState } from 'react'

import { useSavedAddresses } from '@/components/addresses/useSavedAddresses'
import { useMounted } from '@/utilities/useBrowser'
import {
  CARRIERS,
  checkForm,
  EMPTY_FORM,
  methodFor,
  type Carrier,
  type CheckoutForm,
  type FormErrors,
  type PaymentType,
} from '@/lib/checkout/options'
import { withSavedAddress } from '@/lib/checkout/savedAddress'

const STORE = 'bh-checkout-form'
/** Fields a carrier / method switch brings up empty. */
const FRESH_FIELDS = ['point', 'zip', 'street', 'house'] as const

/** Client-only rules on top of the shared ones: a directory carrier's city and branch come from its list. */
function clientErrors(f: CheckoutForm): FormErrors {
  const e = checkForm(f)
  const dir = CARRIERS[f.carrier].directory
  if (dir && !e.city && !f.cityRef) e.city = 'Оберіть місто зі списку'
  if (dir && f.method !== 'courier' && !e.point && !f.pointRef) e.point = 'Оберіть зі списку'
  return e
}

type Args = {
  carriers: Carrier[]
  payments: PaymentType[]
  user?: { name?: string | null; email?: string | null } | null
}

export function useCheckoutForm({ carriers, payments, user }: Args) {
  const [form, setForm] = useState<CheckoutForm>(() => ({
    ...EMPTY_FORM,
    carrier: carriers[0] ?? 'np',
    payment: payments[0] ?? 'cod',
  }))
  const [errors, setErrors] = useState<FormErrors>({})
  const [tried, setTried] = useState(false)
  const [restored, setRestored] = useState(false)

  // The saved form (this device) once the page runs in the browser, then the signed-in buyer's name and email
  // where empty (both adjusted while rendering, not in effects)
  const mounted = useMounted()
  if (mounted && !restored) {
    setRestored(true)
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORE) || 'null',
      ) as Partial<CheckoutForm> | null
      if (saved) {
        setForm((f) => {
          const carrier =
            saved.carrier && carriers.includes(saved.carrier) ? saved.carrier : f.carrier
          const payment =
            saved.payment && payments.includes(saved.payment) ? saved.payment : f.payment
          return {
            ...f,
            ...saved,
            carrier,
            payment,
            method: methodFor(carrier, saved.method ?? 'warehouse'),
            comment: '',
          }
        })
      }
    } catch {
      // storage blocked or broken: start empty
    }
  }

  const [filledFor, setFilledFor] = useState<Args['user']>(null)
  if (restored && user && user !== filledFor) {
    setFilledFor(user)
    setForm((f) => ({
      ...f,
      fullName: f.fullName || user.name || '',
      email: f.email || user.email || '',
    }))
  }

  // The newest address of the cabinet, once, into what is still empty (it arrives after the page)
  const addresses = useSavedAddresses()
  const [addressUsed, setAddressUsed] = useState(false)
  if (restored && user && !addressUsed && addresses.length) {
    setAddressUsed(true)
    const newest = addresses[0]
    setForm((f) => withSavedAddress(f, newest))
  }

  useEffect(() => {
    if (!restored) return
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(STORE, JSON.stringify({ ...form, comment: '' }))
      } catch {
        // not kept
      }
    }, 400)
    return () => window.clearTimeout(t)
  }, [form, restored])

  const set = useCallback(
    <K extends keyof CheckoutForm>(k: K, v: CheckoutForm[K]) =>
      setForm((f) => {
        const next = { ...f, [k]: v }
        if (tried) setErrors(clientErrors(next))
        return next
      }),
    [tried],
  )

  const patch = useCallback(
    (p: Partial<CheckoutForm>) =>
      setForm((f) => {
        const next = { ...f, ...p }
        if (tried) {
          const found = clientErrors(next)
          // Another carrier or method: its new, still empty fields are not mistakes yet (shown on the next submit)
          if ((p.carrier && p.carrier !== f.carrier) || (p.method && p.method !== f.method))
            for (const k of FRESH_FIELDS) delete found[k]
          setErrors(found)
        }
        return next
      }),
    [tried],
  )

  /** On submit: from now on the fields are re-checked as they change; returns this form's errors (shown). */
  const check = () => {
    setTried(true)
    const found = clientErrors(form)
    setErrors(found)
    return found
  }

  return { form, setForm, set, patch, errors, setErrors, check, restored }
}

export type CheckoutFormState = ReturnType<typeof useCheckoutForm>
