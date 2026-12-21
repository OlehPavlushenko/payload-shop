// Two parts of the buyer's subscription page (./SubscriptionManage keeps the state and `run`, the POST to
// /next/subscription): the next delivery (date, the box, the sum, payment and address; «Підтвердити доставку»,
// «Пропустити», «Перенести» +1 / +2 weeks or a date; a cancelled subscription shows what it held) and the cancel flow
// (why → one fitting alternative, offered once → «Скасувати підписку», «Залишити підписку» always there).
// Uses lib/subscriptions, formatUAH, components/ui/button and lucide icons.
'use client'

import { CalendarClock, Check, Loader2, Minus, Package, Plus, SkipForward } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'
import { formatUAH } from '@/lib/currency'
import { KYIV_TZ } from '@/lib/dates'
import { CANCEL_REASONS, intervalLabel, type CancelReason } from '@/lib/subscriptions'
import type { SubView } from '@/lib/subscriptionView.server'
import { cn } from '@/utilities/cn'

/** «12 січня» in Kyiv time. */
export const dayUk = (iso: string | null) =>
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

/** The page's action runner: POST /next/subscription, redraw from the answer. */
export type RunAction = (action: string, extra?: Record<string, unknown>) => Promise<void>

/** The next delivery (or, cancelled, what the subscription held). */
export function NextDelivery({
  v,
  status,
  live,
  overdue,
  when,
  missing,
  busy,
  run,
  moving,
  setMoving,
  date,
  setDate,
}: {
  v: SubView
  status: string
  live: boolean
  overdue: boolean
  /** «завтра», «через 5 дн.», «минуло 2 дн.» */
  when: string
  missing: SubView['box']['lines']
  busy: string | null
  run: RunAction
  moving: boolean
  setMoving: React.Dispatch<React.SetStateAction<boolean>>
  date: string
  setDate: (v: string) => void
}) {
  return (
    <>
      {/* The next delivery */}
      <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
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
    </>
  )
}

/** «Скасувати підписку»: the link, then why → one alternative → the cancel. */
export function CancelFlow({
  status,
  busy,
  run,
  rarer,
  cancelling,
  setCancelling,
  reason,
  setReason,
  offered,
  setOffered,
  offer,
}: {
  status: string
  busy: string | null
  run: RunAction
  /** The next longer interval, for «Отримувати рідше» */
  rarer: number | undefined
  cancelling: boolean
  setCancelling: (v: boolean) => void
  reason: CancelReason | null
  setReason: (v: CancelReason) => void
  offered: boolean
  setOffered: (v: boolean) => void
  offer: { label: string; text: string } | undefined
}) {
  return (
    <>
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
        <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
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
                      if (reason === 'tooMuch' && rarer) void run('interval', { days: rarer })
                      else if (reason === 'break') void run('pause', { months: 2 })
                      else void run('skip')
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
    </>
  )
}
