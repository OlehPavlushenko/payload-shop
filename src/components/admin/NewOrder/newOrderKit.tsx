// The «Нове замовлення» form's pieces: its shapes (lines, found products, the server's preview, delivery, errors),
// an empty delivery, a carrier's methods, getJson / post (credentials; Payload's `errors` answers pass through to the
// form, other failures throw with the server's message) and Field (a label with its error line).
// Uses lib/checkout/options.
'use client'

import React from 'react'

import { CARRIERS, type Carrier, type Method } from '@/lib/checkout/options'

export type Line = {
  key: string
  product: number
  variant: number | null
  title: string
  options: string
  image: string | null
  price: number
  inventory: number
  quantity: number
}
export type Found = {
  id: number
  title: string
  sku: string
  price: number
  inventory: number
  image: string | null
  variants: { id: number; label: string; price: number; inventory: number }[]
}
export type Preview = {
  lines: {
    product: number
    variant: number | null
    title: string
    options: string
    price: number
    quantity: number
    total: number
    gift: boolean
  }[]
  subtotal: number
  discountTotal: number
  goods: number
  applied: { title: string; amount: number; code: string | null }[]
  freeShipping: boolean
  code: { ok: boolean; info?: boolean; message?: string } | null
  errors: string[]
}
export type Delivery = {
  carrier: Carrier
  method: Method
  city: string
  cityRef: string
  point: string
  pointRef: string
  zip: string
  street: string
  house: string
  apartment: string
}
export type Errors = Partial<Record<string, string>>

export const EMPTY_DELIVERY: Delivery = {
  carrier: 'np',
  method: 'warehouse',
  city: '',
  cityRef: '',
  point: '',
  pointRef: '',
  zip: '',
  street: '',
  house: '',
  apartment: '',
}

export const methodsOf = (c: Carrier): Method[] => [
  'warehouse',
  ...(CARRIERS[c].postomat ? (['postomat'] as Method[]) : []),
  ...(CARRIERS[c].courier ? (['courier'] as Method[]) : []),
]

export async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { credentials: 'include', ...init })
  const j = await r.json().catch(() => ({}))
  if (!r.ok && !(j && typeof j === 'object' && 'errors' in j))
    throw new Error(
      (j as { message?: string; error?: string }).message ??
        (j as { error?: string }).error ??
        'Помилка',
    )
  return j as T
}
export const post = <T,>(url: string, body: unknown) =>
  getJson<T>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

export function Field({
  label,
  error,
  children,
  wide,
}: {
  label: string
  error?: string
  children: React.ReactNode
  wide?: boolean
}) {
  return (
    <label className={`no-field${wide ? ' no-field--wide' : ''}${error ? ' is-invalid' : ''}`}>
      <span>{label}</span>
      {children}
      <small className="no-field__error" role={error ? 'alert' : undefined}>
        {error ?? ''}
      </small>
    </label>
  )
}
