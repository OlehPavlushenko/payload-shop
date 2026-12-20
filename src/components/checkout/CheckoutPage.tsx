// The checkout page, laid out like BioHarmony's bh-checkout (loyalty-theme/sections/bh-checkout.liquid): a soft
// page with white step cards — 1 «Контактні дані» (here), 2 «Доставка» (./DeliveryStep), 3 «Оплата» (./PaymentStep).
// Desktop: one sticky card on the right (./SummaryColumn: lines, goals, add-ons, codes, totals, the offer checkbox and
// the confirm button). Phones and tablets (below 1024 px): the order on top as a collapsible bar with photos and the
// sum (./MobileOrderBar: the lines when opened), the steps, then «Підсумок» at the end (the same card without lines:
// «N товарів · Змінити» opens the bar); a bar fixed at the bottom («Разом · Оформити», ./MobilePayBar) leads there. One layout is rendered at a time (utilities/useBrowser useMediaQuery). The shop's notice («Демо-магазин…») is a small grey line by the title.
// The form's state is ./useCheckoutForm (kept on this device, a signed-in buyer's name and email fill in; errors
// beside each label, nothing moves). On «Підтвердити» the order goes to POST /next/checkout; card → the page posts
// WayForPay's fields to its payment page; else → the thank-you page. The cart and the used promo code are cleared
// once the order exists. The form and cart are also kept as an unfinished checkout for the manager
// (useCheckoutDraft: autosave, the resume link). Uses the ecommerce plugin's useCart, Cart/lines (useCartLines,
// discountRowsOf, pricingItems), Discount/useCartPricing (the discounts engine through POST /next/cart/price, with
// the buyer's email / phone once typed for «first order» discounts), ./MoneyFields useMoney, useAuth,
// lib/checkout/options, ./ui, ui/input and formatUAH. Subscribed lines (subscription/useSubs, app «subscriptions») go with
// the order as `subscribe`, with the consent ticked in ./SummaryColumn.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Info, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'

import { discountRowsOf, lineOptions, pricingItems, useCartLines } from '@/components/Cart/lines'
import { useCartPricing } from '@/components/Discount/useCartPricing'
import { useSubs } from '@/components/subscription/useSubs'
import { Input } from '@/components/ui/input'
import { track } from '@/lib/analytics'
import { adEvent } from '@/lib/ads/browser'
import { readAttribution } from '@/lib/attribution'
import { clearClaims } from '@/lib/bundles'
import { formatPhone } from '@/lib/phone'
import { type Carrier, type CheckoutForm, type PaymentType } from '@/lib/checkout/options'
import { postToPayment } from '@/lib/checkout/postToPayment'
import { saveDiscountCode } from '@/lib/discount'
import { clearSubs, intervalLabel, subsFor } from '@/lib/subscriptions'
import type { Cart } from '@/payload-types'
import { useAuth } from '@/providers/Auth'
import { useMediaQuery } from '@/utilities/useBrowser'

import { DeliveryStep } from './DeliveryStep'
import { MobileOrderBar } from './MobileOrderBar'
import { MobilePayBar } from './MobilePayBar'
import { useMoney } from './MoneyFields'
import { PaymentStep } from './PaymentStep'
import { useCodGuard } from './useCodGuard'
import { SummaryColumn } from './SummaryColumn'
import { CheckRow, EmptyCart, Field, Step, useStickyFit } from './ui'
import { useCheckoutDraft } from './useCheckoutDraft'
import { useCheckoutForm } from './useCheckoutForm'
import { useDeliveryEstimates } from './useDeliveryEstimate'
import { emailSuggestion } from '@/lib/emailTypos'

export type CheckoutSettingsProps = {
  notice?: string | null
  termsLink?: string | null
  quickCities: string[]
  carriers: Carrier[]
  payments: PaymentType[]
  /** The app «Незавершені» (draft autosave, «Передзвоніть мені»). */
  recovery?: boolean
}

const idOf = (v: unknown) =>
  v && typeof v === 'object' ? (v as { id: number }).id : typeof v === 'number' ? v : null

const FIELD_ORDER: (keyof CheckoutForm)[] = [
  'fullName',
  'email',
  'phone',
  'city',
  'point',
  'zip',
  'street',
  'house',
  'payment',
]

export function CheckoutPage({ settings }: { settings: CheckoutSettingsProps }) {
  const router = useRouter()
  const { user } = useAuth()
  const { cart: rawCart, clearCart, isLoading, addItem } = useCart()
  const cart = rawCart as Cart | undefined
  const cartLines = useCartLines(cart)
  const { items, lines, subtotal, volume, bundle, bundleGroups, bundleClaims } = cartLines
  const desktop = useMediaQuery('(min-width: 1024px)')
  const [orderOpen, setOrderOpen] = useState(false)

  const formState = useCheckoutForm({
    carriers: settings.carriers,
    payments: settings.payments,
    user,
  })
  const { form, setForm, set, setErrors, errors, check, restored } = formState
  // The engine's prices (as the order will count them); the contacts once they look complete
  // «Підписка»: the lines the buyer subscribes to (lib/subscriptions; the consent box shows while there are any)
  const subs = subsFor(useSubs(), pricingItems(lines))
  const pricing = useCartPricing({
    items: pricingItems(lines),
    bundles: bundleClaims,
    subscribe: subs,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()) ? form.email.trim() : undefined,
    phone: form.phone.replace(/\D/g, '').length >= 12 ? form.phone : undefined,
  })
  const p = pricing.priced
  // Goods after every discount (before the engine answers: the sets and «Більше — вигідніше» counted here)
  const goods = p ? p.goods : Math.max(0, subtotal - bundle - volume)
  const [terms, setTerms] = useState(true)
  // The subscription consent: unticked until the buyer ticks it (card rules, docs/subscriptions.md)
  const [subConsent, setSubConsent] = useState(false)
  // Tried to order without ticking it: the box itself lights up
  const [subMissing, setSubMissing] = useState(false)
  const subLines = subs
    .map((x) => {
      const l = lines.find(
        (y) => y.product.id === x.product && (y.variant?.id ?? null) === x.variant,
      )
      return l
        ? `${l.product.title}${l.variant ? ` (${lineOptions(l.variant)})` : ''}, ${intervalLabel(x.days)}`
        : ''
    })
    .filter(Boolean)
    .join('; ')
  const summaryRef = useStickyFit()
  const [sending, setSending] = useState<false | 'order' | 'pay'>(false)
  const [message, setMessage] = useState<string | null>(null)
  const honeypot = useRef<HTMLInputElement>(null)
  const key = useRef<string>('')
  const draftItems = items.map((i) => ({
    product: idOf(i.product),
    variant: idOf(i.variant),
    quantity: i.quantity,
  }))
  useEffect(() => {
    if (!items.length) return
    track('checkout')
    adEvent(
      'checkout',
      items.map((i) => {
        const p = i.product as { id: number; title: string; priceInUAH?: number | null }
        const v =
          typeof i.variant === 'object' && i.variant
            ? (i.variant as { id: number; priceInUAH?: number | null })
            : null
        return {
          id: p.id,
          variant: v?.id,
          title: p.title,
          price: v?.priceInUAH ?? p.priceInUAH ?? 0,
          quantity: i.quantity,
        }
      }),
    )
    // once when the page opens with goods, not on every quantity change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length])
  const draft = useCheckoutDraft({
    form,
    items: draftItems,
    ready: restored,
    setForm,
    addItem,
    clearCart,
    enabled: settings.recovery !== false,
  })
  // A key for this order (the server answers a repeated submit once)
  useEffect(() => {
    key.current = crypto.randomUUID()
  }, [])

  // ── Totals ──
  const total = goods
  const free = form.method !== 'courier' && !!p?.freeShipping
  // The code goes with the order only when it applies or lost to a better discount (else the server refuses it)
  const codeToSend =
    pricing.status && (pricing.status.ok || pricing.status.info) ? pricing.status.code : null
  const rows = discountRowsOf(p, bundleGroups, volume)
  // Bonuses and a gift certificate pay part of it (./MoneyFields; the server recounts)
  const money = useMoney(total)
  // «Можливо, gmail.com?» under the e-mail field
  const emailFix = emailSuggestion(form.email)
  // What Nova Poshta will charge at the post office, per method (on the method pills) and for the chosen one (the
  // summary, the payment hint); shown, not added to the shop's total
  const estimates = useDeliveryEstimates(form, money.toPay)
  const estimate = estimates?.[form.method] ?? null
  // Cash on delivery for this buyer and sum (the shop's «захист від відмов»): a prepayment, or not offered — then the
  // choice moves to the first other payment way
  const cod = useCodGuard(form.phone, money.toPay, () => {
    if (form.payment !== 'cod') return
    const other = settings.payments.find((x) => x !== 'cod')
    if (other) set('payment', other)
  })

  // ── Submit ──
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (sending) return
    setMessage(null)
    const found = check()
    const first = FIELD_ORDER.find((k) => found[k])
    if (first) {
      const el = document.getElementById(`co-${first}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el?.focus({ preventScroll: true })
      return
    }
    if (subs.length && !subConsent) {
      setSubMissing(true)
      return setMessage('Підтвердіть умови підписки — галочка над кнопкою.')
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
          subscribe: subs,
          subscribeConsent: subs.length ? subConsent : undefined,
          // What the page showed: the server refuses (409) when its total is higher
          expectedGoods: p ? p.goods : undefined,
          draftKey: draft.draftKey.current,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        if (data.errors) setErrors(data.errors)
        // A refused order may mean the prices moved: the summary shows the server's numbers again
        if (res.status === 409) pricing.refresh()
        setMessage(data.message || 'Не вдалося оформити замовлення. Спробуйте ще раз.')
        setSending(false)
        return
      }
      // The order exists: a new key for any next order, the cart and the used code cleared
      key.current = crypto.randomUUID()
      draft.reset()
      saveDiscountCode(null)
      clearClaims()
      clearSubs()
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
    return <div className="min-h-svh" />
  }

  return (
    <section className="bg-muted pt-8 pb-10 md:pt-10 lg:pb-16">
      <div className="container">
        <header className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <h1 className="font-heading text-[clamp(1.6rem,0.8vw+1.3rem,2rem)] font-bold text-heading">
            Оформлення замовлення
          </h1>
          {settings.notice && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Info aria-hidden className="size-3.5 shrink-0" />
              {settings.notice}
            </p>
          )}
        </header>

        {!desktop && (
          <MobileOrderBar
            cart={cartLines}
            open={orderOpen}
            priced={p}
            setOpen={setOrderOpen}
            total={money.toPay}
          />
        )}

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-8">
          <form
            className="flex min-w-0 flex-col gap-6"
            id="checkout-form"
            noValidate
            onSubmit={submit}
          >
            {/* 1. Contacts */}
            <Step n={1} title="Контактні дані">
              {user ? (
                <p className="text-sm text-muted-foreground">
                  Ви увійшли як <b className="text-heading">{user.email}</b>. Замовлення з’явиться у
                  вашому{' '}
                  <Link className="text-primary underline underline-offset-2" href="/orders">
                    кабінеті
                  </Link>
                  .
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Вже купували у нас?{' '}
                  <Link
                    className="text-primary underline underline-offset-2"
                    href="/login?redirect=/checkout"
                  >
                    Увійдіть
                  </Link>{' '}
                  — замовлення збережеться в кабінеті.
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
                    placeholder="Наприклад, 067 123 45 67"
                    type="tel"
                    value={form.phone}
                  />
                </Field>
                <Field
                  error={errors.email}
                  hint={
                    emailFix ? (
                      <>
                        <span className="min-w-0 truncate">
                          Можливо, <b className="font-medium text-heading">{emailFix}</b>?
                        </span>
                        <button
                          className="inline-flex min-h-8 items-center font-medium text-primary underline underline-offset-2"
                          onClick={() => set('email', emailFix)}
                          type="button"
                        >
                          Виправити
                        </button>
                      </>
                    ) : (
                      // The same line holds «Можливо, …?» later: nothing below moves when it appears
                      'Сюди прийде підтвердження й номер ТТН'
                    )
                  }
                  id="co-email"
                  label="Email (необов’язково)"
                >
                  <Input
                    aria-invalid={!!errors.email || undefined}
                    autoComplete="email"
                    className="h-12 bg-card"
                    id="co-email"
                    onChange={(e) => set('email', e.target.value)}
                    placeholder="name@gmail.com"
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
              <p className="text-xs text-muted-foreground">
                Збережемо введені дані, щоб допомогти, якщо оформлення не вдасться завершити.
              </p>
              <input
                aria-hidden
                autoComplete="off"
                className="absolute -left-[9999px] size-px opacity-0"
                name="company"
                ref={honeypot}
                tabIndex={-1}
              />
            </Step>

            <DeliveryStep
              carriers={settings.carriers}
              freeShipping={!!p?.freeShipping}
              prices={estimates}
              quickCities={settings.quickCities}
              state={formState}
            />
            <PaymentStep
              cod={cod}
              estimate={estimate}
              payments={settings.payments}
              state={formState}
            />
          </form>

          <SummaryColumn
            estimate={estimate}
            prepay={form.payment === 'cod' && cod?.allowed ? cod.prepay : 0}
            cart={cartLines}
            columnRef={summaryRef}
            draftItems={draftItems}
            draftKey={draft.draftKey.current}
            form={form}
            free={free}
            message={message}
            money={money}
            pricing={pricing}
            rows={rows}
            sending={sending}
            setTerms={setTerms}
            terms={terms}
            termsLink={settings.termsLink}
            subscription={
              subs.length
                ? { lines: subLines, checked: subConsent, set: setSubConsent, missing: subMissing }
                : null
            }
            callback={settings.recovery !== false}
            total={total}
            withItems={desktop}
            onEditItems={() => {
              setOrderOpen(true)
              document
                .getElementById('co-order')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
          />
        </div>
      </div>
      {!desktop && (
        <MobilePayBar
          hidden={!!sending}
          label={money.toPay < total ? 'До оплати' : 'Разом'}
          total={money.toPay}
        />
      )}
    </section>
  )
}
