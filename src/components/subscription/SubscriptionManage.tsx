// The buyer's subscription page (/subscription/<key>, opened from a reminder or «Мої підписки»): the next delivery
// (date, the box with quantities, the sum with the subscription discount, payment and address) with «Підтвердити
// доставку» (cash → the order's page; card → WayForPay), «Перенести» (+1 / +2 weeks or a date), «Пропустити»; how
// often (the shop's intervals), how to pay; pause for 1 / 2 / 3 months or resume; cancel in two clicks: why, one
// fitting alternative offered once, «Все одно скасувати» always visible; past orders. Every action goes through
// POST /next/subscription and redraws from the answer; the message line keeps its room (no jumps).
// Uses lib/subscriptions (labels), lib/checkout/postToPayment, formatUAH, components/ui/button, lucide icons.
'use client'

import { KYIV_TZ } from '@/lib/dates'
import {
  CalendarClock,
  Check,
  Loader2,
  Minus,
  Package,
  PauseCircle,
  PlayCircle,
  Plus,
  Repeat,
  SkipForward,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { postToPayment } from '@/lib/checkout/postToPayment'
import { formatUAH } from '@/lib/currency'
import {
  CANCEL_REASONS,
  SUB_STATUS,
  intervalLabel,
  intervalShort,
  type CancelReason,
} from '@/lib/subscriptions'
import type { SubView } from '@/lib/subscriptions.server'
import { cn } from '@/utilities/cn'

const dayUk = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        timeZone: KYIV_TZ,
      })
    : '—'
const weekday = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('uk-UA', { weekday: 'long', timeZone: KYIV_TZ }) : ''
const plusDays = (iso: string | null, n: number) =>
  new Date(Date.parse(iso ?? new Date().toISOString()) + n * 86_400_000).toISOString().slice(0, 10)
const STAGES: Record<string, string> = {
  processing: 'Нове',
  confirmed: 'Підтверджене',
  shipped: 'Відправлене',
  completed: 'Отримане',
  cancelled: 'Скасоване',
  refunded: 'Повернене',
}

/** One alternative per reason, offered once before the cancel. */
const SAVE_OFFER: Partial<Record<CancelReason, { label: string; text: string }>> = {
  tooMuch: {
    label: 'Отримувати рідше',
    text: 'Залишається забагато? Можна привозити рідше — інтервал зміниться одразу.',
  },
  break: {
    label: 'Пауза на 2 місяці',
    text: 'Робите перерву? Поставимо на паузу — нагадаємо перед відновленням.',
  },
  expensive: {
    label: 'Пропустити наступну',
    text: 'Можна пропустити одну доставку, а підписку зі знижкою залишити.',
  },
}

export function SubscriptionManage({ initial }: { initial: SubView }) {
  const router = useRouter()
  const [view, setView] = useState(initial)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [moving, setMoving] = useState(false)
  const [date, setDate] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState<CancelReason | null>(null)
  const [offered, setOffered] = useState(false)

  // The answer to the last action shows as a floating note (no room kept in the page), gone after a while
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), msg.ok ? 4000 : 8000)
    return () => clearTimeout(t)
  }, [msg])

  async function run(action: string, extra: Record<string, unknown> = {}) {
    if (busy) return
    setBusy(action)
    setMsg(null)
    try {
      const res = await fetch('/next/subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: view.key, action, ...extra }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setMsg({ ok: false, text: data.message || 'Не вдалося. Спробуйте ще раз.' })
        setBusy(null)
        return
      }
      if (data.pay) return postToPayment(data.pay.action, data.pay.fields)
      if (data.redirect) return router.push(data.redirect)
      setView(data.view)
      setMsg({ ok: true, text: data.message || 'Збережено.' })
      setMoving(false)
      setCancelling(false)
    } catch {
      setMsg({ ok: false, text: 'Немає зв’язку. Перевірте інтернет.' })
    }
    setBusy(null)
  }

  const v = view
  const status = v.status ?? 'active'
  const live = status === 'active' || status === 'paused'
  const left = Math.round(
    (Date.parse((v.nextDate ?? '').slice(0, 10)) -
      Date.parse(new Date().toISOString().slice(0, 10))) /
      86_400_000,
  )
  const overdue = status === 'active' && left < 0
  const when =
    left < 0
      ? `минуло ${-left} дн.`
      : left === 0
        ? 'сьогодні'
        : left === 1
          ? 'завтра'
          : `через ${left} дн.`
  const missing = v.box.lines.filter((l) => !l.available)
  const offer = reason ? SAVE_OFFER[reason] : undefined
  const rarer = v.rules.intervals.find((d) => d > v.days)
  const choices = [...new Set([...v.rules.intervals, v.days])].sort((a, b) => a - b)

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="font-heading text-[clamp(1.6rem,0.8vw+1.3rem,2rem)] font-bold text-heading">
          Ваша підписка
        </h1>
        <span
          className={cn(
            'rounded-full px-3 py-1 text-xs font-semibold',
            status === 'active'
              ? 'bg-primary/10 text-primary'
              : status === 'cancelled'
                ? 'bg-destructive/10 text-destructive'
                : 'bg-secondary text-muted-foreground',
          )}
        >
          {SUB_STATUS[status].label}
        </span>
        {overdue && (
          <span className="rounded-full bg-sale/10 px-3 py-1 text-xs font-semibold text-sale">
            Чекає вашого підтвердження
          </span>
        )}
        <span className="flex w-full items-center gap-1.5 text-sm text-muted-foreground">
          <Repeat aria-hidden className="size-4" />
          {intervalLabel(v.days)} · доставок: {v.count}
        </span>
      </header>

      {/* The answer to the last action: a floating note, so nothing in the page moves */}
      <p
        aria-live="polite"
        className={cn(
          'pointer-events-none fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-50 mx-auto max-w-md rounded-(--radius) px-4 py-3 text-center text-sm font-medium shadow-lg transition-opacity',
          msg ? 'opacity-100' : 'opacity-0',
          msg?.ok === false ? 'bg-destructive text-white' : 'bg-heading text-background',
        )}
      >
        {msg?.text}
      </p>

      {status === 'pending' && (
        <Note>
          Підписка почнеться, щойно перше замовлення буде оплачене. Якщо оплата не пройшла —
          відкрийте замовлення нижче й спробуйте ще раз.
        </Note>
      )}
      {status === 'cancelled' && (
        <Note>
          Підписку скасовано. Щоб отримувати товари знову, оформіть їх підпискою на сторінці товару.
        </Note>
      )}

      {/* The next delivery */}
      <section className="rounded-(--radius) border border-border bg-card p-5 sm:p-6">
        {/* A cancelled subscription has no next delivery: only what it held */}
        {status === 'cancelled' ? (
          <h2 className="text-base font-semibold text-heading">Що було в підписці</h2>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
            <div className="min-w-0">
              <p className="text-sm whitespace-nowrap text-muted-foreground">
                {status === 'paused' ? 'На паузі до' : 'Наступна доставка'}
              </p>
              <p className="mt-1 font-heading text-2xl font-bold text-heading">
                {dayUk(status === 'paused' ? v.pausedUntil : v.nextDate)}
                {status === 'active' && (
                  <span
                    className={cn(
                      'block text-base font-normal sm:ml-2 sm:inline',
                      overdue ? 'text-sale' : 'text-muted-foreground',
                    )}
                  >
                    <span className="max-sm:hidden">· </span>
                    {overdue
                      ? `${when} — підтвердьте або перенесіть`
                      : `${when}, ${weekday(v.nextDate)}`}
                  </span>
                )}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">До сплати</p>
              <p className="mt-1 flex items-baseline justify-end gap-2">
                {v.box.subtotal > v.box.goods && (
                  <s className="text-sm text-muted-foreground">{formatUAH(v.box.subtotal)}</s>
                )}
                <span className="font-heading text-2xl font-bold text-heading">
                  {formatUAH(v.box.goods)}
                </span>
              </p>
              {v.box.percent > 0 && (
                <p className="text-xs font-semibold text-sale">−{v.box.percent}% за підписку</p>
              )}
            </div>
          </div>
        )}

        <ul className="mt-5 divide-y divide-border border-y border-border">
          {v.box.lines.map((l, i) => (
            <li
              className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3"
              key={`${l.product}-${l.variant}`}
            >
              <span className="relative size-14 shrink-0 overflow-hidden rounded-md bg-secondary">
                {l.image ? (
                  <Image alt="" className="object-cover" fill sizes="56px" src={l.image} />
                ) : (
                  <Package className="m-auto mt-4 size-6 text-muted-foreground" />
                )}
              </span>
              <span className="min-w-0 flex-1 basis-40">
                {l.slug ? (
                  <Link
                    className="line-clamp-2 text-sm font-medium text-heading hover:text-primary"
                    href={`/products/${l.slug}`}
                  >
                    {l.title}
                  </Link>
                ) : (
                  <span className="line-clamp-2 text-sm font-medium text-heading">{l.title}</span>
                )}
                <span
                  className={cn(
                    'block text-xs',
                    l.available ? 'text-muted-foreground' : 'text-destructive',
                  )}
                >
                  {l.available ? `${formatUAH(l.price)} за шт.` : 'Зараз немає в наявності'}
                </span>
              </span>
              <span className="flex w-full items-center justify-between gap-3 pl-17 sm:ml-auto sm:w-auto sm:pl-0">
                {live ? (
                  <span className="flex items-center rounded-full border border-border">
                    <button
                      aria-label="Менше"
                      className="flex size-9 items-center justify-center rounded-full text-heading hover:text-primary disabled:opacity-40"
                      disabled={!!busy || l.quantity <= 1}
                      onClick={() => run('quantity', { line: i, quantity: l.quantity - 1 })}
                      type="button"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold tabular-nums">
                      {l.quantity}
                    </span>
                    <button
                      aria-label="Більше"
                      className="flex size-9 items-center justify-center rounded-full text-heading hover:text-primary disabled:opacity-40"
                      disabled={!!busy || l.quantity >= 20}
                      onClick={() => run('quantity', { line: i, quantity: l.quantity + 1 })}
                      type="button"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground">× {l.quantity}</span>
                )}
                <span className="w-20 shrink-0 text-right text-sm font-semibold text-heading tabular-nums">
                  {formatUAH(l.total)}
                </span>
              </span>
            </li>
          ))}
        </ul>

        <dl className="mt-4 grid gap-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
          <dt className="text-muted-foreground">Доставка</dt>
          <dd className="text-heading">{v.delivery || '—'}</dd>
          <dt className="text-muted-foreground">Отримувач</dt>
          <dd className="text-heading">
            {v.contact.fullName}, {v.contact.phone}
          </dd>
          <dt className="text-muted-foreground">Оплата</dt>
          <dd className="text-heading">
            {v.payment === 'cod' ? 'При отриманні' : 'Карткою після підтвердження'}
          </dd>
        </dl>

        {missing.length > 0 && status === 'active' && (
          <p className="mt-4 rounded-md bg-secondary px-3 py-2 text-sm text-heading">
            Зараз немає: {missing.map((l) => l.title).join(', ')}. Перенесіть доставку або напишіть
            нам — підберемо заміну.
          </p>
        )}

        {status === 'active' && (
          <div className="mt-5 flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <Button
                className="col-span-2 h-12"
                disabled={!!busy}
                onClick={() => run('confirm')}
                size="lg"
              >
                {busy === 'confirm' ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Check className="size-4" />
                )}
                {v.payment === 'card' ? 'Підтвердити й оплатити' : 'Підтвердити доставку'}
              </Button>
              <Button
                className="h-12"
                disabled={!!busy}
                onClick={() => setMoving((x) => !x)}
                variant="outline"
              >
                <CalendarClock className="size-4" />
                Перенести
              </Button>
              <Button
                className="h-12"
                disabled={!!busy}
                onClick={() => run('skip')}
                variant="outline"
              >
                <SkipForward className="size-4" />
                Пропустити
              </Button>
            </div>
            {moving && (
              <div className="grid grid-cols-2 gap-2 rounded-md bg-secondary/60 p-3 sm:flex sm:flex-wrap sm:items-center">
                <span className="col-span-2 text-sm text-heading">Нова дата:</span>
                {[7, 14].map((n) => (
                  <Button
                    disabled={!!busy}
                    key={n}
                    onClick={() => run('move', { date: plusDays(v.nextDate, n) })}
                    size="sm"
                    variant="outline"
                  >
                    +{n / 7} тижн. ({dayUk(plusDays(v.nextDate, n))})
                  </Button>
                ))}
                <input
                  aria-label="Своя дата"
                  className="h-9 min-w-0 rounded-md border border-border bg-card px-2 text-sm"
                  max={plusDays(null, 120)}
                  min={plusDays(null, 1)}
                  onChange={(e) => setDate(e.target.value)}
                  type="date"
                  value={date}
                />
                <Button disabled={!!busy || !date} onClick={() => run('move', { date })} size="sm">
                  Зберегти
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* How often, how to pay, pause */}
      {live && (
        <section className="grid gap-4 rounded-(--radius) border border-border bg-card p-5 sm:p-6">
          <div>
            <h2 className="text-sm font-semibold text-heading">Привозити кожні</h2>
            <div
              className="mt-2 grid gap-2 sm:flex sm:flex-wrap"
              style={{
                gridTemplateColumns: `repeat(${Math.min(4, choices.length)}, minmax(0, 1fr))`,
              }}
            >
              {choices.map((d) => (
                <button
                  aria-pressed={d === v.days}
                  className={cn(
                    'h-10 rounded-(--btn-radius) border px-2 text-[13px] sm:px-4 sm:text-sm',
                    d === v.days
                      ? 'border-primary bg-primary/10 font-semibold text-primary'
                      : 'border-border text-heading hover:border-primary',
                  )}
                  disabled={!!busy || d === v.days || !v.rules.intervals.includes(d)}
                  key={d}
                  onClick={() => run('interval', { days: d })}
                  type="button"
                >
                  {intervalShort(d)}
                </button>
              ))}
            </div>
          </div>
          {v.rules.cod && (
            <div>
              <h2 className="text-sm font-semibold text-heading">Оплата</h2>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                {(['card', 'cod'] as const).map((p) => (
                  <button
                    aria-pressed={p === v.payment}
                    className={cn(
                      'h-10 rounded-(--btn-radius) border px-2 text-[13px] sm:px-4 sm:text-sm',
                      p === v.payment
                        ? 'border-primary bg-primary/10 font-semibold text-primary'
                        : 'border-border text-heading hover:border-primary',
                    )}
                    disabled={!!busy || p === v.payment}
                    key={p}
                    onClick={() => run('payment', { payment: p })}
                    type="button"
                  >
                    {p === 'card' ? 'Карткою онлайн' : 'При отриманні'}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div>
            <h2 className="text-sm font-semibold text-heading">
              {status === 'paused' ? 'Підписка на паузі' : 'Пауза'}
            </h2>
            <div
              className={cn(
                'mt-2 gap-2',
                status === 'paused' ? 'flex' : 'grid grid-cols-3 sm:flex sm:flex-wrap',
              )}
            >
              {status === 'paused' ? (
                <Button disabled={!!busy} onClick={() => run('resume')} variant="outline">
                  <PlayCircle className="size-4" />
                  Відновити зараз
                </Button>
              ) : (
                [1, 2, 3].map((m) => (
                  <Button
                    className="px-2 text-[13px] sm:px-4 sm:text-sm"
                    disabled={!!busy}
                    key={m}
                    onClick={() => run('pause', { months: m })}
                    variant="outline"
                  >
                    <PauseCircle className="size-4 max-sm:hidden" />
                    {m === 1 ? 'На місяць' : `На ${m} місяці`}
                  </Button>
                ))
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Перед кожною доставкою надішлемо нагадування за {v.rules.remindDays} дні. Замовлення
            створюємо лише після вашого підтвердження.
          </p>
        </section>
      )}

      {/* Cancel: why → one alternative → «Все одно скасувати» */}
      {status !== 'cancelled' && !cancelling && (
        <button
          className="self-start text-sm text-muted-foreground underline underline-offset-2 hover:text-heading"
          onClick={() => setCancelling(true)}
          type="button"
        >
          Скасувати підписку
        </button>
      )}
      {status !== 'cancelled' && cancelling && (
        <section className="rounded-(--radius) border border-border bg-card p-5 sm:p-6">
          {
            <div className="flex flex-col gap-3">
              <h2 className="text-base font-semibold text-heading">Чому скасовуєте?</h2>
              {/* Reasons are small answer pills; the two decisions below are real buttons, apart from them */}
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CANCEL_REASONS) as CancelReason[]).map((r) => (
                  <button
                    aria-pressed={r === reason}
                    className={cn(
                      'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px]',
                      r === reason
                        ? 'border-primary bg-primary/10 font-semibold text-primary'
                        : 'border-border bg-muted text-heading hover:border-primary',
                    )}
                    key={r}
                    onClick={() => setReason(r)}
                    type="button"
                  >
                    {r === reason && <Check aria-hidden className="size-3.5" />}
                    {CANCEL_REASONS[r]}
                  </button>
                ))}
              </div>
              {reason && offer && status === 'active' && !(reason === 'tooMuch' && !rarer) && (
                <div className="flex flex-wrap items-center gap-3 rounded-md bg-secondary/60 p-3">
                  <p className="min-w-0 flex-1 text-sm text-heading">{offer.text}</p>
                  <Button
                    disabled={!!busy}
                    onClick={() => {
                      setOffered(true)
                      if (reason === 'tooMuch' && rarer) run('interval', { days: rarer })
                      else if (reason === 'break') run('pause', { months: 2 })
                      else run('skip')
                    }}
                    size="sm"
                  >
                    {reason === 'tooMuch' && rarer
                      ? `${offer.label}: ${intervalLabel(rarer)}`
                      : offer.label}
                  </Button>
                </div>
              )}
              <div className="mt-1 grid gap-2 border-t border-border pt-4 sm:flex sm:flex-wrap sm:items-center">
                <Button className="h-11" disabled={!!busy} onClick={() => setCancelling(false)}>
                  Залишити підписку
                </Button>
                <Button
                  className="h-11 border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
                  disabled={!!busy || !reason}
                  onClick={() => run('cancel', { reason, saved: offered })}
                  variant="outline"
                >
                  {busy === 'cancel' && <Loader2 className="size-4 animate-spin" />}
                  Скасувати підписку
                </Button>
                <p
                  className={cn(
                    'text-xs text-muted-foreground sm:basis-full',
                    reason && 'invisible',
                  )}
                >
                  Оберіть причину — так ми зрозуміємо, що покращити.
                </p>
              </div>
            </div>
          }
        </section>
      )}

      {v.orders.length > 0 && (
        <section className="rounded-(--radius) border border-border bg-card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-heading">Замовлення за підпискою</h2>
          <ul className="mt-3 divide-y divide-border">
            {v.orders.map((o) => (
              <li
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
                key={o.number}
              >
                <Link className="font-medium text-heading hover:text-primary" href={o.link}>
                  №{o.number} · {dayUk(o.date)}
                </Link>
                <span className="text-muted-foreground">
                  {STAGES[o.status] ?? o.status}
                  {o.paid ? ' · оплачено' : ''} ·{' '}
                  <b className="font-semibold text-heading">{formatUAH(o.amount)}</b>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-(--radius) border border-border bg-card px-4 py-3 text-sm text-heading">
      {children}
    </p>
  )
}
