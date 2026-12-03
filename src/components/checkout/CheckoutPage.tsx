// The checkout page, laid out like BioHarmony's bh-checkout (loyalty-theme/sections/bh-checkout.liquid): a soft
// page with white step cards on the left — 1 «Контактні дані», 2 «Доставка» (carrier cards, branch / postomat /
// courier, city and branch from the carrier directory with quick city buttons; Ukrposhta by index), 3 «Оплата»
// (card via WayForPay, cash on delivery, bank transfer; a comment) — and one sticky card on the right, in zones:
// the cart lines (editable; no inner scroll — the first 3 items, then «Показати ще N» / «Згорнути»), one quiet goals box (free-shipping progress + the nearest hint),
// «Додати до замовлення» (./CheckoutAddons: 2–3 inexpensive products in one click), «Маю промокод» and
// «Маю сертифікат» as links in one row, the totals (Cart/OrderTotals: «Знижки −N ₴» opening the list, payments,
// delivery, «Разом», «Ви економите»), the offer checkbox and the confirm button in the site's main style. The
// shop's notice («Демо-магазин…») is a small grey line by the title. The whole column is sticky; when it's taller
// than the screen its top goes up so its bottom (the button) stays in view (useStickyFit).
// The form is kept on this device (localStorage) so a reload or a later visit doesn't lose it; a signed-in buyer's
// name and email fill in. Errors show beside each label (nothing moves). On «Підтвердити» the order goes to
// POST /next/checkout; card → the page posts WayForPay's fields to its payment page; else → the thank-you page.
// The cart and the used promo code are cleared once the order exists. The form and cart are also kept as an
// unfinished checkout for the manager (useCheckoutDraft: autosave, the resume link), and «Передзвоніть мені»
// (CallbackDialog) sits under the button. Uses the ecommerce plugin's useCart,
// Cart/CartModal (useCartLines, discountRowsOf), Cart/OrderTotals (CartGoals, CodesRow, OrderTotals), Discount (useCartPricing — the
// discounts engine through POST /next/cart/price, with the buyer's email / phone once typed for «first order»
// discounts; PromoCodeField), useAuth,
// lib/checkout/options, Lookup, ui/input, ui/button, Footer/PaymentIcons, formatUAH.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check, ChevronDown, Info, Loader2, ShieldCheck, ShoppingBag } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { discountRowsOf, pricingItems, useCartLines } from '@/components/Cart/CartModal'
import { CartGoals, CodesRow, OrderTotals } from '@/components/Cart/OrderTotals'
import { CheckoutAddons } from './CheckoutAddons'
import { CartItems } from '@/components/Cart/CartSets'
import { PromoCodeField } from '@/components/Discount/PromoCodeField'
import { useCartPricing } from '@/components/Discount/useCartPricing'
import { PaymentIcons } from '@/components/Footer/PaymentIcons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatUAH } from '@/lib/currency'
import { saveDiscountCode } from '@/lib/discount'
import { postToPayment } from '@/lib/checkout/postToPayment'
import { track } from '@/lib/analytics'
import { readAttribution } from '@/lib/attribution'
import {
  CARRIERS,
  checkForm,
  EMPTY_FORM,
  formatPhone,
  METHODS,
  methodFor,
  PAYMENTS,
  type Carrier,
  type CheckoutForm,
  type FormErrors,
  type Method,
  type PaymentType,
} from '@/lib/checkout/options'
import type { Cart } from '@/payload-types'
import { useAuth } from '@/providers/Auth'
import { cn } from '@/utilities/cn'

import { CallbackDialog } from './CallbackDialog'
import { Lookup, type Suggestion } from './Lookup'
import { useCheckoutDraft } from './useCheckoutDraft'
import { clearClaims } from '@/lib/bundles'

import { BonusToggle, EarnNote, GiftCardField, useMoney } from './MoneyFields'

export type CheckoutSettingsProps = {
  notice?: string | null
  termsLink?: string | null
  quickCities: string[]
  carriers: Carrier[]
  payments: PaymentType[]
}

const STORE = 'bh-checkout-form'
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : typeof v === 'number' ? v : null)
/** «м. Київ, Київська обл.» → «Київ» (to look the same city up in another carrier's directory). */
const cityCore = (name: string) => name.replace(/^(м\.|с\.|смт\.?|сел\.)\s*/i, '').split(',')[0].trim()

/** Client-only rules on top of the shared ones: a directory carrier's city and branch come from its list. */
function clientErrors(f: CheckoutForm): FormErrors {
  const e = checkForm(f)
  const dir = CARRIERS[f.carrier].directory
  if (dir && !e.city && !f.cityRef) e.city = 'Оберіть місто зі списку'
  if (dir && f.method !== 'courier' && !e.point && !f.pointRef) e.point = 'Оберіть зі списку'
  return e
}

const FIELD_ORDER: (keyof CheckoutForm)[] = ['fullName', 'email', 'phone', 'city', 'point', 'zip', 'street', 'house', 'payment']

export function CheckoutPage({ settings }: { settings: CheckoutSettingsProps }) {
  const router = useRouter()
  const { user } = useAuth()
  const { cart: rawCart, clearCart, isLoading, addItem } = useCart()
  const cart = rawCart as Cart | undefined
  const { items, lines, totalQuantity, subtotal, savings, volume, bundle, bundleGroups, bundlePartial, bundleClaims } = useCartLines(cart)

  const [form, setForm] = useState<CheckoutForm>(() => ({
    ...EMPTY_FORM,
    carrier: settings.carriers[0] ?? 'np',
    payment: settings.payments[0] ?? 'cod',
  }))
  // The engine's prices (as the order will count them); the contacts once they look complete
  const pricing = useCartPricing({
    items: pricingItems(lines),
    bundles: bundleClaims,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()) ? form.email.trim() : undefined,
    phone: form.phone.replace(/\D/g, '').length >= 12 ? form.phone : undefined,
  })
  const p = pricing.priced
  // Goods after every discount (before the engine answers: the sets and «Більше — вигідніше» counted here)
  const goods = p ? p.goods : Math.max(0, subtotal - bundle - volume)
  const [errors, setErrors] = useState<FormErrors>({})
  const [tried, setTried] = useState(false)
  const [terms, setTerms] = useState(true)
  // The summary: all items or the first 3, and the column's sticky top
  const [allItems, setAllItems] = useState(false)
  const [itemCount, setItemCount] = useState(0)
  const itemsRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const ul = itemsRef.current
    if (!ul) return
    const count = () => setItemCount(ul.children.length)
    count()
    const mo = new MutationObserver(count)
    mo.observe(ul, { childList: true })
    return () => mo.disconnect()
  })
  const summaryRef = useStickyFit()
  const [sending, setSending] = useState<false | 'order' | 'pay'>(false)
  const [message, setMessage] = useState<string | null>(null)
  const [restored, setRestored] = useState(false)
  const honeypot = useRef<HTMLInputElement>(null)
  const key = useRef<string>('')
  const draftItems = items.map((i) => ({ product: idOf(i.product), variant: idOf(i.variant), quantity: i.quantity }))
  useEffect(() => {
    if (items.length) track('checkout')
  }, [items.length])
  const draft = useCheckoutDraft({ form, items: draftItems, ready: restored, setForm, addItem, clearCart })

  // The saved form (this device), then the signed-in buyer's name and email where empty
  useEffect(() => {
    key.current = crypto.randomUUID()
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || 'null') as Partial<CheckoutForm> | null
      if (saved) {
        setForm((f) => {
          const carrier = saved.carrier && settings.carriers.includes(saved.carrier) ? saved.carrier : f.carrier
          const payment = saved.payment && settings.payments.includes(saved.payment) ? saved.payment : f.payment
          return { ...f, ...saved, carrier, payment, method: methodFor(carrier, saved.method ?? 'warehouse'), comment: '' }
        })
      }
    } catch {
      // storage blocked or broken: start empty
    }
    setRestored(true)
  }, [settings.carriers, settings.payments])

  useEffect(() => {
    if (!user) return
    setForm((f) => ({ ...f, fullName: f.fullName || user.name || '', email: f.email || user.email || '' }))
  }, [user])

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
        if (tried) setErrors(clientErrors(next))
        return next
      }),
    [tried],
  )

  // ── Carrier and city ──
  const findCity = useCallback(async (carrier: Carrier, name: string): Promise<Suggestion | null> => {
    if (!CARRIERS[carrier].directory) return null
    const core = cityCore(name)
    try {
      const res = await fetch(`/next/delivery?carrier=${carrier}&list=cities&q=${encodeURIComponent(core)}`)
      const list = (await res.json()) as Suggestion[]
      return Array.isArray(list) ? (list.find((c) => cityCore(c.name).toLowerCase() === core.toLowerCase()) ?? null) : null
    } catch {
      return null
    }
  }, [])

  const chooseCarrier = async (carrier: Carrier) => {
    if (carrier === form.carrier) return
    const city = form.city
    patch({ carrier, method: methodFor(carrier, form.method), cityRef: '', point: '', pointRef: '', city: city ? cityCore(city) : '' })
    // The same city in the new carrier's directory
    if (city && CARRIERS[carrier].directory) {
      const found = await findCity(carrier, city)
      if (found) setForm((f) => (f.carrier === carrier ? { ...f, city: found.name, cityRef: found.id } : f))
    }
  }

  const quickCity = async (name: string) => {
    if (!CARRIERS[form.carrier].directory) return patch({ city: name, cityRef: '', point: '', pointRef: '' })
    patch({ city: name, cityRef: '', point: '', pointRef: '' })
    const found = await findCity(form.carrier, name)
    if (found) patch({ city: found.name, cityRef: found.id, point: '', pointRef: '' })
  }

  const cityUrl = useCallback(
    (q: string) => (CARRIERS[form.carrier].directory ? `/next/delivery?carrier=${form.carrier}&list=cities&q=${encodeURIComponent(q)}` : null),
    [form.carrier],
  )
  const pointUrl = useCallback(
    (q: string) =>
      form.cityRef
        ? `/next/delivery?carrier=${form.carrier}&list=points&city=${encodeURIComponent(form.cityRef)}&type=${form.method === 'postomat' ? 'postomat' : 'branch'}&q=${encodeURIComponent(q)}`
        : null,
    [form.carrier, form.cityRef, form.method],
  )

  // ── Totals ──
  const total = goods
  const free = form.method !== 'courier' && !!p?.freeShipping
  // The code goes with the order only when it applies or lost to a better discount (else the server refuses it)
  const codeToSend = pricing.status && (pricing.status.ok || pricing.status.info) ? pricing.status.code : null
  const rows = discountRowsOf(p, bundleGroups, volume)
  // Bonuses and a gift certificate pay part of it (./MoneyFields; the server recounts)
  const money = useMoney(total)

  // ── Submit ──
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (sending) return
    setTried(true)
    setMessage(null)
    const found = clientErrors(form)
    setErrors(found)
    const first = FIELD_ORDER.find((k) => found[k])
    if (first) {
      const el = document.getElementById(`co-${first}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el?.focus({ preventScroll: true })
      return
    }
    if (!terms) return setMessage('Підтвердіть згоду з умовами публічної оферти.')
    if (!items.length) return setMessage('Кошик порожній.')

    setSending('order')
    try {
      const res = await fetch('/next/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: key.current,
          company: honeypot.current?.value ?? '',
          form,
          code: codeToSend,
          useBonus: money.useBonus,
          giftCode: money.gift?.code ?? null,
          attribution: readAttribution(),
          items: draftItems,
          // The sets the buyer put together; the server recounts their discount from the builders' rules
          bundles: bundleClaims,
          draftKey: draft.draftKey.current,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        if (data.errors) setErrors(data.errors)
        setMessage(data.message || 'Не вдалося оформити замовлення. Спробуйте ще раз.')
        setSending(false)
        return
      }
      // The order exists: a new key for any next order, the cart and the used code cleared
      key.current = crypto.randomUUID()
      draft.reset()
      saveDiscountCode(null)
      clearClaims()
      await clearCart().catch(() => {})
      if (data.payment) {
        setSending('pay')
        postToPayment(data.payment.action, data.payment.fields)
      } else {
        router.push(data.redirect)
      }
    } catch {
      setMessage('Немає зв’язку з сервером. Перевірте інтернет і спробуйте ще раз.')
      setSending(false)
    }
  }

  const carrier = CARRIERS[form.carrier]
  const ukrposhta = form.carrier === 'ukrposhta'
  const courier = form.method === 'courier'
  const pointLabel = form.method === 'postomat' ? 'Поштомат' : 'Відділення'

  if (draft.resuming) {
    return (
      <section className="flex min-h-[70vh] items-center justify-center bg-muted">
        <p className="flex items-center gap-3 text-heading">
          <Loader2 className="size-5 animate-spin" /> Відновлюємо ваше замовлення…
        </p>
      </section>
    )
  }
  if (!sending && !isLoading && cart !== undefined && !items.length) {
    return <EmptyCart />
  }
  if (!sending && !items.length && (isLoading || cart === undefined)) {
    return <div className="min-h-[70vh]" />
  }

  return (
    <section className="bg-muted pt-8 pb-16 md:pt-10">
      <div className="container">
        <header className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <h1 className="font-heading text-[clamp(1.9rem,1.4vw+1.3rem,2.6rem)] font-bold text-heading">Оформлення замовлення</h1>
          {settings.notice && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Info aria-hidden className="size-3.5 shrink-0" />
              {settings.notice}
            </p>
          )}
        </header>

        <a
          className="mb-4 flex items-center justify-between gap-3 rounded-[var(--radius)] bg-card px-4 py-3 text-sm shadow-sm lg:hidden"
          href="#co-summary"
        >
          <span>
            Ваше замовлення: {totalQuantity} шт. · <b className="text-heading tabular-nums">{formatUAH(total)}</b>
          </span>
          <span className="text-primary">Переглянути ↓</span>
        </a>

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-8">
          <form className="flex min-w-0 flex-col gap-6" id="checkout-form" noValidate onSubmit={submit}>
            {/* 1. Contacts */}
            <Step n={1} title="Контактні дані">
              {user ? (
                <p className="text-sm text-muted-foreground">
                  Ви увійшли як <b className="text-heading">{user.email}</b>. Замовлення з’явиться у вашому{' '}
                  <Link className="text-primary underline underline-offset-2" href="/orders">кабінеті</Link>.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Вже купували у нас?{' '}
                  <Link className="text-primary underline underline-offset-2" href="/login?redirect=/checkout">Увійдіть</Link> — замовлення
                  збережеться в кабінеті.
                </p>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                <Field error={errors.fullName} id="co-fullName" label="Ім’я та прізвище *">
                  <Input
                    aria-invalid={!!errors.fullName || undefined}
                    autoComplete="name"
                    className="h-12 bg-card"
                    id="co-fullName"
                    onChange={(e) => set('fullName', e.target.value)}
                    placeholder="Олена Коваленко"
                    value={form.fullName}
                  />
                </Field>
                <Field error={errors.phone} id="co-phone" label="Телефон *">
                  <Input
                    aria-invalid={!!errors.phone || undefined}
                    autoComplete="tel"
                    className="h-12 bg-card tabular-nums"
                    id="co-phone"
                    inputMode="tel"
                    onBlur={() => form.phone && set('phone', formatPhone(form.phone))}
                    onChange={(e) => set('phone', e.target.value)}
                    placeholder="+380 __ ___ __ __"
                    type="tel"
                    value={form.phone}
                  />
                </Field>
                <Field error={errors.email} id="co-email" label="Email (необов’язково)">
                  <Input
                    aria-invalid={!!errors.email || undefined}
                    autoComplete="email"
                    className="h-12 bg-card"
                    id="co-email"
                    onChange={(e) => set('email', e.target.value)}
                    placeholder="Надішлемо підтвердження"
                    type="email"
                    value={form.email}
                  />
                </Field>
              </div>
              <div className="flex flex-col gap-2">
                <CheckRow checked={form.dontCall} onChange={(v) => set('dontCall', v)}>
                  Не телефонуйте мені для підтвердження
                </CheckRow>
                <CheckRow checked={form.subscribe} onChange={(v) => set('subscribe', v)}>
                  Хочу отримувати знижки й новини на email
                </CheckRow>
              </div>
              <p className="text-xs text-muted-foreground">Збережемо введені дані, щоб допомогти, якщо оформлення не вдасться завершити.</p>
              <input aria-hidden autoComplete="off" className="absolute -left-[9999px] size-px opacity-0" name="company" ref={honeypot} tabIndex={-1} />
            </Step>

            {/* 2. Delivery */}
            <Step n={2} title="Доставка">
              <div aria-label="Перевізник" className="grid grid-cols-2 gap-2 md:grid-cols-4" role="radiogroup">
                {settings.carriers.map((c) => (
                  <label
                    className={cn(
                      'relative grid cursor-pointer grid-cols-[40px_1fr] items-center gap-x-3 rounded-[14px] border border-border bg-card p-3 transition-colors hover:border-primary/50 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                      form.carrier === c && 'border-primary bg-primary/5 shadow-[inset_0_0_0_1px_var(--primary)]',
                    )}
                    key={c}
                  >
                    <input
                      checked={form.carrier === c}
                      className="sr-only"
                      name="carrier"
                      onChange={() => chooseCarrier(c)}
                      type="radio"
                      value={c}
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
                    <img alt="" className="row-span-2 size-10 rounded-[10px] bg-white object-contain" height={40} src={CARRIERS[c].logo} width={40} />
                    <span className="text-sm leading-tight font-semibold text-heading">{CARRIERS[c].label}</span>
                    <small className="text-xs text-muted-foreground">{CARRIERS[c].days}</small>
                    {form.carrier === c && (
                      <span className="absolute top-2 right-2 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-2.5" strokeWidth={4} />
                      </span>
                    )}
                  </label>
                ))}
              </div>

              <div aria-label="Спосіб доставки" className="flex w-fit max-w-full flex-wrap gap-1 rounded-full bg-muted p-1" role="radiogroup">
                {(Object.keys(METHODS) as Method[]).map((m) => {
                  const offered = methodFor(form.carrier, m) === m
                  return (
                    <label
                      className={cn(
                        'relative rounded-full px-4 py-2 text-sm transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                        form.method === m ? 'bg-card font-semibold text-heading shadow-[0_1px_4px_rgb(0_0_0/0.1)]' : 'text-foreground',
                        offered ? 'cursor-pointer' : 'cursor-not-allowed opacity-40',
                      )}
                      key={m}
                      title={offered ? undefined : `${carrier.label}: недоступно`}
                    >
                      <input
                        checked={form.method === m}
                        className="sr-only"
                        disabled={!offered}
                        name="method"
                        onChange={() => patch({ method: m, point: '', pointRef: '' })}
                        type="radio"
                        value={m}
                      />
                      {METHODS[m]}
                    </label>
                  )
                })}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Field error={errors.city} id="co-city" label="Місто *">
                    {carrier.directory ? (
                      <Lookup
                        id="co-city"
                        invalid={!!errors.city}
                        onChange={(text) => patch({ city: text, cityRef: '', point: '', pointRef: '' })}
                        onPick={(s) => patch({ city: s.name, cityRef: s.id, point: '', pointRef: '' })}
                        placeholder="Почніть вводити назву"
                        url={cityUrl}
                        value={form.city}
                      />
                    ) : (
                      <Input
                        aria-invalid={!!errors.city || undefined}
                        autoComplete="address-level2"
                        className="h-12 bg-card"
                        id="co-city"
                        onChange={(e) => set('city', e.target.value)}
                        placeholder="Наприклад, Київ"
                        value={form.city}
                      />
                    )}
                  </Field>
                  <div className="flex flex-wrap gap-1.5">
                    {settings.quickCities.map((c) => (
                      <button
                        className={cn(
                          'rounded-full border border-border bg-card px-3 py-1 text-xs transition-colors hover:border-primary',
                          cityCore(form.city) === c && 'border-primary bg-primary text-primary-foreground',
                        )}
                        key={c}
                        onClick={() => quickCity(c)}
                        type="button"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                {!courier &&
                  (ukrposhta ? (
                    <Field error={errors.zip} id="co-zip" label="Індекс відділення *">
                      <Input
                        aria-invalid={!!errors.zip || undefined}
                        className="h-12 bg-card tabular-nums"
                        id="co-zip"
                        inputMode="numeric"
                        maxLength={5}
                        onChange={(e) => set('zip', e.target.value.replace(/\D/g, ''))}
                        placeholder="01001"
                        value={form.zip}
                      />
                    </Field>
                  ) : (
                    <Field error={errors.point} id="co-point" label={`${pointLabel} *`}>
                      <Lookup
                        disabled={!form.cityRef}
                        empty={form.method === 'postomat' ? 'Поштоматів не знайдено' : 'Відділень не знайдено'}
                        id="co-point"
                        invalid={!!errors.point}
                        minChars={0}
                        onChange={(text) => patch({ point: text, pointRef: '' })}
                        onPick={(s) => patch({ point: s.name, pointRef: s.id })}
                        placeholder={form.cityRef ? 'Номер або вулиця' : 'Спершу оберіть місто'}
                        url={pointUrl}
                        value={form.point}
                      />
                    </Field>
                  ))}

                {courier && (
                  <>
                    <Field error={errors.street} id="co-street" label="Вулиця *">
                      <Input
                        aria-invalid={!!errors.street || undefined}
                        autoComplete="address-line1"
                        className="h-12 bg-card"
                        id="co-street"
                        onChange={(e) => set('street', e.target.value)}
                        placeholder="вул. Шевченка"
                        value={form.street}
                      />
                    </Field>
                    <div className="grid grid-cols-2 gap-4 md:col-start-2">
                      <Field error={errors.house} id="co-house" label="Будинок *">
                        <Input
                          aria-invalid={!!errors.house || undefined}
                          className="h-12 bg-card"
                          id="co-house"
                          onChange={(e) => set('house', e.target.value)}
                          placeholder="12"
                          value={form.house}
                        />
                      </Field>
                      <Field id="co-apartment" label="Квартира">
                        <Input
                          className="h-12 bg-card"
                          id="co-apartment"
                          onChange={(e) => set('apartment', e.target.value)}
                          placeholder="5"
                          value={form.apartment}
                        />
                      </Field>
                    </div>
                  </>
                )}
              </div>
            </Step>

            {/* 3. Payment */}
            <Step n={3} title="Оплата">
              <div aria-label="Спосіб оплати" className="flex flex-col gap-2" role="radiogroup">
                {settings.payments.map((p) => (
                  <label
                    className={cn(
                      'flex cursor-pointer items-center gap-4 rounded-[14px] border border-border bg-card px-4 py-3.5 transition-colors hover:border-primary/50 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                      form.payment === p && 'border-primary bg-primary/5 shadow-[inset_0_0_0_1px_var(--primary)]',
                    )}
                    key={p}
                  >
                    <input
                      checked={form.payment === p}
                      className="size-[18px] shrink-0 accent-primary"
                      id={p === settings.payments[0] ? 'co-payment' : undefined}
                      name="payment"
                      onChange={() => set('payment', p)}
                      type="radio"
                      value={p}
                    />
                    <span className="flex flex-1 flex-col gap-0.5">
                      <b className="text-sm font-semibold text-heading">{PAYMENTS[p].label}</b>
                      <small className="text-xs text-muted-foreground">{PAYMENTS[p].hint}</small>
                    </span>
                    {p === 'card' && (
                      <span className="hidden shrink-0 md:block">
                        <PaymentIcons />
                      </span>
                    )}
                  </label>
                ))}
              </div>
              <details className="group" open={!!form.comment || undefined}>
                <summary className="w-fit cursor-pointer list-none text-sm text-primary [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">+ </span>
                  <span className="hidden group-open:inline">− </span>
                  Додати коментар до замовлення
                </summary>
                <textarea
                  aria-label="Коментар до замовлення"
                  className="mt-2 w-full rounded-[var(--radius)] border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  maxLength={1000}
                  onChange={(e) => set('comment', e.target.value)}
                  placeholder="Наприклад, зручний час для дзвінка"
                  rows={2}
                  value={form.comment}
                />
              </details>
            </Step>
          </form>

          {/* Summary */}
          <aside aria-label="Ваше замовлення" className="flex min-w-0 flex-col gap-4 self-start lg:sticky" id="co-summary" ref={summaryRef}>
            <div className="overflow-hidden rounded-[var(--radius)] bg-card shadow-[0_1px_2px_rgb(31_51_32/0.04),0_8px_24px_rgb(31_51_32/0.06)]">
              <div className="flex flex-col gap-5 p-5 md:p-6">
                <h2 className="flex items-baseline gap-1.5 text-lg font-bold text-heading">
                  Ваше замовлення <span className="text-sm font-normal text-muted-foreground tabular-nums">({totalQuantity})</span>
                </h2>
                <div>
                  <ul
                    aria-label="Товари"
                    className={cn('-my-2', !allItems && '[&>li:nth-child(n+4)]:hidden')}
                    id="co-items"
                    ref={itemsRef}
                  >
                    <CartItems groups={bundleGroups} lines={lines} partial={bundlePartial} priced={p} />
                  </ul>
                  {itemCount > 3 && (
                    <button
                      aria-controls="co-items"
                      aria-expanded={allItems}
                      className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-heading underline-offset-4 hover:text-primary hover:underline"
                      onClick={() => setAllItems(!allItems)}
                      type="button"
                    >
                      {allItems ? 'Згорнути' : `Показати ще ${itemCount - 3}`}
                      <ChevronDown aria-hidden className={cn('size-4 transition-transform', allItems && 'rotate-180')} />
                    </button>
                  )}
                </div>
                <CartGoals
                  className="rounded-xl bg-muted px-3.5 py-3"
                  freeByCode={!!p?.freeShipping}
                  hints={p?.hints ?? []}
                  subtotal={goods}
                  threshold={p ? p.freeShippingFrom : undefined}
                />
                <CheckoutAddons inCart={lines.map((l) => l.product.id)} />
                <div className="flex flex-col gap-1 border-t border-border pt-3">
                  <CodesRow>
                    <PromoCodeField notes={p?.notes} state={pricing} />
                    <GiftCardField state={money} />
                  </CodesRow>
                  <BonusToggle state={money} total={total} />
                </div>
                <OrderTotals
                  after={<EarnNote state={money} />}
                  delivery={free ? 'Безкоштовно' : 'За тарифами перевізника'}
                  discounts={rows}
                  goods={p ? p.subtotal : subtotal}
                  payments={[
                    ...(money.bonusUse > 0 ? [{ id: 'bonus', label: 'Оплачено бонусами', amount: money.bonusUse }] : []),
                    ...(money.giftUse > 0 ? [{ id: 'gift', label: `Сертифікат ${money.gift?.code}`, amount: money.giftUse }] : []),
                  ]}
                  savings={savings + rows.reduce((s, r) => s + r.amount, 0)}
                  total={money.toPay}
                  totalLabel={money.toPay < total ? 'До оплати' : 'Разом'}
                />
              </div>

              <div className="flex flex-col gap-3 px-5 pb-5 md:px-6 md:pb-6">
                <CheckRow checked={terms} onChange={setTerms}>
                  Погоджуюсь з умовами{' '}
                  <a className="text-primary underline underline-offset-2" href={settings.termsLink || '/terms-and-conditions'} target="_blank">
                    публічної оферти
                  </a>
                </CheckRow>
                <Button
                  className="h-13 w-full text-base font-semibold tabular-nums"
                  size="lg"
                  disabled={!!sending}
                  form="checkout-form"
                  type="submit"
                >
                  {sending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      {sending === 'pay' ? 'Переходимо до оплати…' : 'Оформлюємо…'}
                    </>
                  ) : form.payment === 'card' && money.toPay > 0 ? (
                    <>Оплатити {formatUAH(money.toPay)}</>
                  ) : (
                    'Підтвердити замовлення'
                  )}
                </Button>
                <p
                  aria-live="assertive"
                  className={cn(
                    'rounded-[10px] text-sm text-destructive',
                    message ? 'bg-destructive/8 px-3 py-2.5' : 'sr-only',
                  )}
                  role="alert"
                >
                  {message}
                </p>
                <CallbackDialog draftKey={draft.draftKey.current} form={form} highlight={!!message} items={draftItems} />
              </div>
            </div>
            <ul className="flex flex-col gap-1.5 px-2 text-xs text-muted-foreground">
              {['Офіційна продукція CHOICE', 'Безпечна оплата через WayForPay', 'Повернення протягом 14 днів'].map((t) => (
                <li className="flex items-center gap-2" key={t}>
                  <ShieldCheck className="size-3.5 text-primary" />
                  {t}
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </section>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-[var(--radius)] bg-card p-5 shadow-[0_1px_2px_rgb(31_51_32/0.04),0_8px_24px_rgb(31_51_32/0.06)] md:p-8">
      <legend className="float-left mb-1 flex w-full items-center gap-3 border-b border-border pb-4 text-lg font-semibold text-heading">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">{n}</span>
        {title}
      </legend>
      {children}
    </fieldset>
  )
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label className="text-sm text-foreground" htmlFor={id}>
          {label}
        </label>
        <span aria-live="polite" className="truncate text-xs text-destructive" id={`${id}-error`}>
          {error}
        </span>
      </div>
      {children}
    </div>
  )
}

function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm text-muted-foreground">
      <input checked={checked} className="mt-0.5 size-4 shrink-0 accent-primary" onChange={(e) => onChange(e.target.checked)} type="checkbox" />
      <span>{children}</span>
    </label>
  )
}

/** A sticky column that may be taller than the screen: its top sits under the header (--sticky-top) when it fits,
 * else it goes up so the column's bottom stays 16 px above the screen's bottom. */
function useStickyFit() {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-top')) || 24
      el.style.top = `${Math.min(header, window.innerHeight - el.offsetHeight - 16)}px`
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    window.addEventListener('resize', fit)
    // The header showing / hiding changes --sticky-top
    const mo = new MutationObserver(fit)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
    return () => {
      ro.disconnect()
      mo.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [])
  return ref
}

function EmptyCart() {
  return (
    <section className="bg-muted py-16">
      <div className="container">
        <div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-[var(--radius)] bg-card px-6 py-14 text-center">
          <ShoppingBag className="size-12 text-muted-foreground" strokeWidth={1.25} />
          <h1 className="font-heading text-2xl font-bold text-heading">У кошику поки порожньо</h1>
          <p className="text-sm text-muted-foreground">Додайте товари, і тут можна буде оформити замовлення.</p>
          <Button asChild className="px-8" size="lg">
            <Link href="/shop">До каталогу</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
