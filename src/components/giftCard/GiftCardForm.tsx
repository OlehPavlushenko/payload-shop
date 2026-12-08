// The /gift-card form: sum chips (offered sums + «Своя сума»), the recipient (name, e-mail, wishes) and the buyer
// (name, e-mail, phone), a live preview of the certificate as it will arrive, and «Оплатити N ₴» (POST
// /next/gift-card → the WayForPay form via lib/checkout/postToPayment). Errors in reserved lines, the preview keeps
// its size, the button keeps its width (no jumps). Client component; formatUAH.
'use client'

import { Gift, Loader2 } from 'lucide-react'
import React, { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatUAH } from '@/lib/currency'
import { postToPayment } from '@/lib/checkout/postToPayment'
import { cn } from '@/utilities/cn'

type Props = { amounts: number[]; min: number; max: number; months: number; shop: string }
type Errors = Partial<
  Record<'amount' | 'recipientName' | 'recipientEmail' | 'buyerName' | 'buyerEmail', string>
>

const field = 'grid content-start gap-1.5'
const label = 'text-sm font-medium text-heading'

/** A group's heading: a numbered step, as on the checkout (the groups were plain field-sized labels). */
function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <legend className="mb-4 flex items-center gap-3 font-heading text-xl font-semibold tracking-[-0.01em] text-heading">
      <span
        aria-hidden
        className="grid size-8 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary"
      >
        {n}
      </span>
      {children}
    </legend>
  )
}
const err = 'min-h-5 text-xs text-destructive'

export function GiftCardForm({ amounts, min, max, months, shop }: Props) {
  const [amount, setAmount] = useState<number>(amounts[1] ?? amounts[0])
  const [own, setOwn] = useState('')
  const [ownOn, setOwnOn] = useState(false)
  const [f, setF] = useState({
    recipientName: '',
    recipientEmail: '',
    message: '',
    buyerName: '',
    buyerEmail: '',
    buyerPhone: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  // One key per form view, so a double submit makes one certificate
  const [key] = useState(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : String(Date.now()),
  )
  const sum = ownOn ? Math.round(Number(own) || 0) : amount
  const set =
    (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setF((x) => ({ ...x, [k]: e.target.value }))

  async function pay(e: React.FormEvent) {
    e.preventDefault()
    if (sending) return
    const found: Errors = {}
    if (!(sum >= min && sum <= max) && !amounts.includes(sum))
      found.amount = `Сума від ${min} до ${max} ₴`
    if (!f.recipientName.trim()) found.recipientName = 'Кому сертифікат?'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.recipientEmail.trim()))
      found.recipientEmail = 'Email, куди надіслати сертифікат'
    if (f.buyerName.trim().length < 2) found.buyerName = 'Ваше імʼя'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.buyerEmail.trim()))
      found.buyerEmail = 'Ваш email для підтвердження'
    setErrors(found)
    setMessage('')
    if (Object.keys(found).length) return
    setSending(true)
    try {
      const res = await fetch('/next/gift-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, amount: sum, key, company: '' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        if (data.errors) setErrors(data.errors)
        setMessage(data.message || 'Не вдалося. Спробуйте ще раз.')
        setSending(false)
        return
      }
      postToPayment(data.payment.action, data.payment.fields)
    } catch {
      setMessage('Немає звʼязку. Спробуйте ще раз.')
      setSending(false)
    }
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:gap-x-10 lg:gap-y-9">
      <header className="grid gap-2 lg:col-start-1">
        <h1 className="text-[2.25rem] leading-[1.1]">Подарунковий сертифікат</h1>
        <p className="max-w-[60ch] text-muted-foreground">
          Подаруйте вибір: електронний сертифікат прийде на email одержувача одразу після оплати.
          Діє {months} місяців, можна витратити частинами.
        </p>
      </header>
      {/* The certificate as it will arrive: under the heading on phones and tablets (it used to come after «Оплатити»),
          at most 420 px wide there; the right column on desktop */}
      <aside
        aria-label="Так виглядатиме сертифікат"
        className="w-full max-w-[420px] max-lg:mx-auto lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-w-none"
      >
        <div className="relative aspect-[1.6] overflow-hidden rounded-[calc(var(--radius)*2)] bg-[linear-gradient(135deg,var(--brand),var(--brand-ink))] p-6 text-white shadow-[0_24px_60px_-20px_rgb(31_51_32/0.55)]">
          <div
            aria-hidden
            className="absolute -top-16 -right-16 size-56 rounded-full bg-white/10"
          />
          <div
            aria-hidden
            className="absolute -bottom-20 -left-10 size-48 rounded-full bg-white/5"
          />
          <div className="relative flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold tracking-wide opacity-90">{shop}</span>
              <Gift aria-hidden className="size-6 opacity-90" />
            </div>
            <div>
              <p className="text-sm opacity-80">Подарунковий сертифікат</p>
              <p className="font-heading text-[2.6rem] leading-none font-bold tabular-nums">
                {sum > 0 ? formatUAH(sum * 100) : '— ₴'}
              </p>
            </div>
            <div className="flex items-end justify-between gap-4 text-sm">
              <span className="line-clamp-1 opacity-90">
                {f.recipientName.trim() ? `для ${f.recipientName.trim()}` : 'для дорогої людини'}
              </span>
              <span className="font-mono tracking-wider opacity-80">GIFT-••••-••••</span>
            </div>
          </div>
        </div>
        <p className="mt-4 line-clamp-3 min-h-[4.5rem] rounded-[var(--radius)] bg-muted px-4 py-3 text-sm text-heading italic">
          {f.message.trim() || 'Тут буде ваше побажання.'}
        </p>
      </aside>
      <form className="grid gap-9 lg:col-start-1" noValidate onSubmit={pay}>
        <fieldset className="grid gap-3">
          <Step n={1}>Сума</Step>
          {/* Offered sums in equal columns, «Своя сума» a full row under them (phones had 2 + 1 and a short field) */}
          <div
            className={cn(
              'grid gap-2',
              amounts.length % 3 === 0 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4',
            )}
          >
            {amounts.map((a) => (
              <button
                aria-pressed={!ownOn && amount === a}
                className={cn(
                  'h-12 rounded-[var(--radius)] border px-2 text-base whitespace-nowrap font-semibold tabular-nums transition-colors',
                  !ownOn && amount === a
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-card text-heading hover:border-primary',
                )}
                key={a}
                onClick={() => {
                  setOwnOn(false)
                  setAmount(a)
                }}
                type="button"
              >
                {formatUAH(a * 100)}
              </button>
            ))}
            <label
              className={cn(
                'col-span-full flex h-12 items-center gap-2 rounded-[var(--radius)] border bg-card px-4 transition-colors focus-within:border-primary',
                ownOn && 'border-primary',
              )}
            >
              <span className="text-sm text-muted-foreground">Своя сума</span>
              <input
                aria-label="Своя сума, гривень"
                className="min-w-0 flex-1 bg-transparent text-base font-semibold text-heading tabular-nums outline-none"
                inputMode="numeric"
                onChange={(e) => {
                  setOwn(e.target.value.replace(/\D/g, '').slice(0, 6))
                  setOwnOn(true)
                }}
                onFocus={() => setOwnOn(true)}
                placeholder={`${min}–${max}`}
                value={own}
              />
              <span className="text-muted-foreground">₴</span>
            </label>
          </div>
          <p className={err}>{errors.amount}</p>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <Step n={2}>Кому</Step>
          <div className={field}>
            <label className={label} htmlFor="gc-rn">
              Імʼя одержувача
            </label>
            <Input
              autoComplete="off"
              id="gc-rn"
              onChange={set('recipientName')}
              placeholder="Олена"
              value={f.recipientName}
            />
            <p className={err}>{errors.recipientName}</p>
          </div>
          <div className={field}>
            <label className={label} htmlFor="gc-re">
              Email одержувача
            </label>
            <Input
              autoComplete="off"
              id="gc-re"
              inputMode="email"
              onChange={set('recipientEmail')}
              placeholder="olena@example.com"
              type="email"
              value={f.recipientEmail}
            />
            <p className={err}>{errors.recipientEmail}</p>
          </div>
          <div className={cn(field, 'sm:col-span-2')}>
            <label className={label} htmlFor="gc-msg">
              Побажання <span className="font-normal text-muted-foreground">(необовʼязково)</span>
            </label>
            <textarea
              className="min-h-24 rounded-[var(--radius)] border border-input bg-card px-3 py-2.5 text-sm text-heading outline-none focus:border-primary"
              id="gc-msg"
              maxLength={300}
              onChange={set('message')}
              placeholder="З днем народження! Обери щось для себе 💚"
              value={f.message}
            />
          </div>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-3">
          <Step n={3}>Від кого</Step>
          <div className={field}>
            <label className={label} htmlFor="gc-bn">
              Ваше імʼя
            </label>
            <Input autoComplete="name" id="gc-bn" onChange={set('buyerName')} value={f.buyerName} />
            <p className={err}>{errors.buyerName}</p>
          </div>
          <div className={field}>
            <label className={label} htmlFor="gc-be">
              Ваш email
            </label>
            <Input
              autoComplete="email"
              id="gc-be"
              inputMode="email"
              onChange={set('buyerEmail')}
              type="email"
              value={f.buyerEmail}
            />
            <p className={err}>{errors.buyerEmail}</p>
          </div>
          <div className={field}>
            <label className={label} htmlFor="gc-bp">
              Телефон <span className="font-normal text-muted-foreground">(необовʼязково)</span>
            </label>
            <Input
              autoComplete="tel"
              id="gc-bp"
              inputMode="tel"
              onChange={set('buyerPhone')}
              value={f.buyerPhone}
            />
          </div>
        </fieldset>

        <div className="grid gap-2">
          <p className="min-h-5 text-sm text-destructive" role="alert">
            {message}
          </p>
          <Button
            className="relative h-14 w-full sm:w-80"
            disabled={sending}
            size="lg"
            type="submit"
          >
            <span className={sending ? 'invisible' : undefined}>
              Оплатити {sum > 0 ? formatUAH(sum * 100) : ''}
            </span>
            {sending && (
              <span className="absolute inset-0 flex items-center justify-center gap-2">
                <Loader2 className="size-4 animate-spin" /> Переходимо до оплати…
              </span>
            )}
          </Button>
          <p className="text-xs text-muted-foreground">
            Оплата карткою через WayForPay. Сертифікат прийде одержувачу на email одразу після
            оплати.
          </p>
        </div>
      </form>
    </div>
  )
}
