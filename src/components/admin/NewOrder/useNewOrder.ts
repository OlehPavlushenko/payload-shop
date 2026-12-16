// The «Нове замовлення» form's state: buyer, channel, goods (product search, quantities), promo code, the server's
// prices (POST /api/orders/manual/preview, debounced), delivery with the carriers' directories (/next/delivery),
// payment, comment and «Створити» (POST /api/orders/manual/create). Uses ./newOrderKit, ./Lookup Option.
'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { uahExact } from '@/lib/admin/format'
import { type Channel } from '@/lib/attribution'
import { CARRIERS, type PaymentType } from '@/lib/checkout/options'

import { type Option } from './Lookup'

import {
  type Line,
  type Found,
  type Preview,
  type Delivery,
  type Errors,
  EMPTY_DELIVERY,
  getJson,
  post,
} from './newOrderKit'

export function useNewOrder() {
  const [phone, setPhone] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [channel, setChannel] = useState<Channel>('phone')
  const [known, setKnown] = useState<{ orders: number; lastNumber: number } | null>(null)
  const [lines, setLines] = useState<Line[]>([])
  const [search, setSearch] = useState('')
  const [code, setCode] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [pricing, setPricing] = useState(false)
  const [d, setD] = useState<Delivery>(EMPTY_DELIVERY)
  const [payment, setPayment] = useState<PaymentType>('cod')
  const [comment, setComment] = useState('')
  const [confirmed, setConfirmed] = useState(true)
  const [errors, setErrors] = useState<Errors>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ id: number; number: number; link: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const setDel = (patch: Partial<Delivery>) => setD((x) => ({ ...x, ...patch }))

  // A known phone: the name, e-mail and the last delivery from the previous order (only into empty fields)
  const lookupBuyer = async () => {
    const digitsOnly = phone.replace(/\D/g, '')
    if (digitsOnly.length < 10) return setKnown(null)
    const r = await getJson<{
      found: boolean
      orders?: number
      lastNumber?: number
      fullName?: string
      email?: string
      delivery?: Partial<Delivery> | null
    }>(`/api/orders/manual/buyer?phone=${encodeURIComponent(phone)}`).catch(() => null)
    if (!r?.found) return setKnown(null)
    setKnown({ orders: r.orders ?? 1, lastNumber: r.lastNumber ?? 0 })
    if (!fullName && r.fullName) setFullName(r.fullName)
    if (!email && r.email) setEmail(r.email)
    const del = r.delivery
    if (del?.carrier && del.carrier in CARRIERS && !d.city) {
      setD({
        ...EMPTY_DELIVERY,
        ...Object.fromEntries(
          Object.entries(del).filter(([k, v]) => k in EMPTY_DELIVERY && typeof v === 'string'),
        ),
      } as Delivery)
    }
  }

  // Product search: a product with variants gives one row per variant
  const loadProducts = useCallback(
    async (q: string): Promise<Option<Omit<Line, 'key' | 'quantity'>>[]> => {
      const r = await getJson<{ products: Found[] }>(
        `/api/orders/manual/products?q=${encodeURIComponent(q)}`,
      )
      return r.products.flatMap((p): Option<Omit<Line, 'key' | 'quantity'>>[] =>
        p.variants.length
          ? p.variants.map((v) => ({
              key: `${p.id}:${v.id}`,
              label: `${p.title} — ${v.label}`,
              hint: `${uahExact(v.price)} · ${v.inventory > 0 ? `є ${v.inventory} шт.` : 'немає'}`,
              value: {
                product: p.id,
                variant: v.id,
                title: p.title,
                options: v.label,
                image: p.image,
                price: v.price,
                inventory: v.inventory,
              },
            }))
          : [
              {
                key: `${p.id}`,
                label: p.title,
                hint: `${uahExact(p.price)} · ${p.inventory > 0 ? `є ${p.inventory} шт.` : 'немає'}${p.sku ? ` · ${p.sku}` : ''}`,
                value: {
                  product: p.id,
                  variant: null,
                  title: p.title,
                  options: '',
                  image: p.image,
                  price: p.price,
                  inventory: p.inventory,
                },
              },
            ],
      )
    },
    [],
  )

  const addLine = (o: Option<Omit<Line, 'key' | 'quantity'>>) => {
    setSearch('')
    setLines((ls) => {
      const have = ls.find((l) => l.key === o.key)
      if (have) return ls.map((l) => (l.key === o.key ? { ...l, quantity: l.quantity + 1 } : l))
      return [...ls, { ...o.value, key: o.key, quantity: 1 }]
    })
  }
  const setQty = (key: string, q: number) =>
    setLines((ls) =>
      ls.map((l) => (l.key === key ? { ...l, quantity: Math.max(1, Math.min(99, q || 1)) } : l)),
    )

  // The server's prices and discounts for these lines (debounced)
  const items = useMemo(
    () => lines.map((l) => ({ product: l.product, variant: l.variant, quantity: l.quantity })),
    [lines],
  )
  useEffect(() => {
    if (!items.length) return
    let live = true
    const t = setTimeout(() => {
      setPricing(true)
      post<Preview>('/api/orders/manual/preview', { items, code, phone, email })
        .then((p) => live && setPreview(p))
        .catch(() => live && setPreview(null))
        .finally(() => live && setPricing(false))
    }, 350)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [items, code, phone, email])

  const cities = useCallback(
    async (q: string) =>
      (
        await getJson<{ id: string; name: string; hint?: string }[]>(
          `/next/delivery?carrier=${d.carrier}&list=cities&q=${encodeURIComponent(q)}`,
        )
      ).map((c) => ({ key: c.id, label: c.name, hint: c.hint, value: c })),
    [d.carrier],
  )
  const points = useCallback(
    async (q: string) =>
      (
        await getJson<{ id: string; name: string }[]>(
          `/next/delivery?carrier=${d.carrier}&list=points&city=${encodeURIComponent(d.cityRef)}&type=${d.method === 'postomat' ? 'postomat' : 'branch'}&q=${encodeURIComponent(q)}`,
        )
      ).map((p) => ({ key: p.id, label: p.name, value: p })),
    [d.carrier, d.cityRef, d.method],
  )

  const submit = async () => {
    setMessage('')
    setErrors({})
    if (!lines.length) return setMessage('Додайте хоча б один товар.')
    setBusy(true)
    try {
      const r = await post<{
        ok: boolean
        id?: number
        number?: number
        link?: string
        message?: string
        errors?: Errors
      }>('/api/orders/manual/create', {
        form: { fullName, phone, email, ...d, payment, comment, dontCall: false, subscribe: false },
        items,
        code,
        channel,
        confirmed,
      })
      if (!r.ok) {
        setErrors(r.errors ?? {})
        setMessage(r.message ?? 'Не вдалося створити замовлення.')
        // The first field with an error into view (on a phone they sit far above the button)
        requestAnimationFrame(() =>
          document
            .querySelector('.no-field.is-invalid')
            ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
        )
        return
      }
      setDone({ id: r.id!, number: r.number!, link: r.link! })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return {
    addLine,
    busy,
    channel,
    cities,
    code,
    comment,
    confirmed,
    copied,
    d,
    done,
    email,
    errors,
    fullName,
    known,
    lines,
    loadProducts,
    lookupBuyer,
    message,
    payment,
    phone,
    points,
    preview,
    pricing,
    search,
    setChannel,
    setCode,
    setComment,
    setConfirmed,
    setCopied,
    setD,
    setDel,
    setEmail,
    setFullName,
    setLines,
    setPayment,
    setPhone,
    setQty,
    setSearch,
    submit,
  }
}
