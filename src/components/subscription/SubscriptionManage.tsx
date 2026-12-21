// The buyer's subscription page (/subscription/<key>, opened from a reminder or «Мої підписки»): the next delivery
// (date, the box with quantities, the sum with the subscription discount, payment and address) with «Підтвердити
// доставку» (cash → the order's page; card → WayForPay), «Перенести» (+1 / +2 weeks or a date), «Пропустити»; how
// often (the shop's intervals), how to pay; pause for 1 / 2 / 3 months or resume; cancel in two clicks: why, one
// fitting alternative offered once, «Все одно скасувати» always visible; past orders. Every action goes through
// POST /next/subscription and redraws from the answer; the message line keeps its room (no jumps).
// The next delivery and the cancel flow are drawn by ./SubscriptionParts. Uses lib/subscriptions (labels),
// lib/checkout/postToPayment, formatUAH, components/ui/button, lucide icons.
'use client'

import { PauseCircle, PlayCircle, Repeat } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { postToPayment } from '@/lib/checkout/postToPayment'
import { formatUAH } from '@/lib/currency'
import { SUB_STATUS, intervalLabel, intervalShort, type CancelReason } from '@/lib/subscriptions'
import type { SubView } from '@/lib/subscriptionView.server'
import { cn } from '@/utilities/cn'

import { CancelFlow, dayUk, NextDelivery } from './SubscriptionParts'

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
          'pointer-events-none fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-50 mx-auto max-w-md rounded-lg px-4 py-3 text-center text-sm font-medium shadow-lg transition-opacity',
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

      <NextDelivery
        busy={busy}
        date={date}
        live={live}
        missing={missing}
        moving={moving}
        overdue={overdue}
        run={run}
        setDate={setDate}
        setMoving={setMoving}
        status={status}
        v={v}
        when={when}
      />

      {/* How often, how to pay, pause */}
      {live && (
        <section className="grid gap-4 rounded-lg border border-border bg-card p-5 sm:p-6">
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

      <CancelFlow
        busy={busy}
        cancelling={cancelling}
        offer={offer}
        offered={offered}
        rarer={rarer}
        reason={reason}
        run={run}
        setCancelling={setCancelling}
        setOffered={setOffered}
        setReason={setReason}
        status={status}
      />

      {v.orders.length > 0 && (
        <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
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
    <p className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-heading">
      {children}
    </p>
  )
}
