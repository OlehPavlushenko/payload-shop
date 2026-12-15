// The «Скоро відкриття» page's interactive parts (app/(soon)/coming-soon):
// - Countdown: days / hours / minutes / seconds to the opening date, in fixed tiles (digits fill in after mount);
// - NotifyForm: «Повідомити про відкриття» — e-mail → POST /api/subscribers (source «coming-soon»), the thank-you
//   line takes the form's place at the same height;
// - PasswordForm: «Є пароль?» opens a field → POST /next/store-access → the cookie is set → the shop opens (/);
//   «Невірний пароль» appears in a reserved line under the field.
// lucide icons.
'use client'

import { KYIV_TZ } from '@/lib/dates'
import { ArrowRight, KeyRound, Mail } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const field =
  'h-12 w-full rounded-(--radius) border bg-card pr-4 pl-10 text-heading placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 aria-invalid:border-sale'
const button =
  'inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-(--btn-radius) bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-70'

export function Countdown({ to }: { to: string }) {
  const end = new Date(to).getTime()
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = window.setTimeout(tick, 0)
    const t = window.setInterval(tick, 1000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(t)
    }
  }, [])
  const left = now === null ? null : Math.max(0, end - now)
  const parts = [
    { label: 'днів', v: left === null ? null : Math.floor(left / 86400_000) },
    { label: 'годин', v: left === null ? null : Math.floor(left / 3600_000) % 24 },
    { label: 'хвилин', v: left === null ? null : Math.floor(left / 60_000) % 60 },
    { label: 'секунд', v: left === null ? null : Math.floor(left / 1000) % 60 },
  ]
  const date = new Date(to).toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    timeZone: KYIV_TZ,
  })

  return (
    <div className="mt-9 w-full" data-section="countdown">
      <p className="text-sm font-semibold tracking-wide text-primary uppercase">
        Відкриваємося {date}
      </p>
      <div aria-live="off" className="mt-3 grid grid-cols-4 gap-2 sm:gap-3" role="timer">
        {parts.map((p) => (
          <div className="rounded-(--radius) border bg-card px-1 py-3 sm:py-4" key={p.label}>
            <div className="font-heading text-3xl font-bold text-heading tabular-nums sm:text-4xl">
              {p.v === null ? <span className="opacity-0">00</span> : String(p.v).padStart(2, '0')}
            </div>
            <div className="mt-1 text-xs text-muted-foreground sm:text-sm">{p.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function NotifyForm() {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [invalid, setInvalid] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem('email') as HTMLInputElement
    const email = input.value.trim()
    if (!EMAIL.test(email)) {
      setInvalid(true)
      input.focus()
      return
    }
    setInvalid(false)
    setState('sending')
    try {
      const res = await fetch('/api/subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source: 'coming-soon' }),
      })
      if (res.ok) return setState('done')
      const body = await res.json().catch(() => null)
      // Already subscribed counts as done
      setState(
        res.status === 400 && JSON.stringify(body ?? '').includes('email') ? 'done' : 'error',
      )
    } catch {
      setState('error')
    }
  }

  const message = invalid
    ? 'Вкажіть правильний e-mail, напр. name@gmail.com'
    : state === 'error'
      ? 'Не вдалося підписатися. Спробуйте ще раз.'
      : ''

  return (
    <div
      className="mt-9 w-full rounded-[calc(var(--radius)*2)] border bg-card p-5 text-left sm:p-6"
      data-section="notify"
    >
      <h2 className="text-lg font-semibold text-heading">Повідомити про відкриття</h2>
      {/* Form and thank-you share one reserved height */}
      <div className="mt-3 min-h-33 sm:min-h-[4.75rem]">
        {state === 'done' ? (
          <p className="flex h-12 items-center gap-2 font-semibold text-primary" role="status">
            Дякуємо! Напишемо, щойно відкриємося.
          </p>
        ) : (
          <form className="flex flex-col gap-2 sm:flex-row" noValidate onSubmit={onSubmit}>
            <label className="relative flex-1">
              <span className="sr-only">Ваш e-mail</span>
              <Mail
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                aria-describedby="notify-msg"
                aria-invalid={invalid || undefined}
                autoComplete="email"
                className={field}
                inputMode="email"
                name="email"
                onChange={() => invalid && setInvalid(false)}
                placeholder="Ваш e-mail"
                type="email"
              />
            </label>
            <button className={button} disabled={state === 'sending'} type="submit">
              Повідомити мене
            </button>
          </form>
        )}
        <p className="mt-1.5 min-h-5 text-sm text-sale" id="notify-msg" role="alert">
          {state === 'done' ? '' : message}
        </p>
      </div>
    </div>
  )
}

export function PasswordForm() {
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const password = input.current?.value.trim() ?? ''
    if (!password) {
      setError('Введіть пароль')
      return
    }
    setSending(true)
    setError('')
    try {
      const res = await fetch('/next/store-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      const body = (await res.json().catch(() => null)) as { ok?: boolean; message?: string } | null
      if (res.ok && body?.ok) {
        // A full load: the cookie is new and the shop has its own root layout
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = '/'
        return
      }
      setError(body?.message || 'Невірний пароль')
    } catch {
      setError('Немає звʼязку. Спробуйте ще раз.')
    }
    setSending(false)
  }

  return (
    <div className="mt-8 w-full" data-section="password">
      <button
        aria-controls="store-password"
        aria-expanded={open}
        className="inline-flex items-center gap-2 text-sm font-semibold text-heading underline-offset-4 hover:text-primary hover:underline"
        onClick={() => setOpen((v) => !v)}
        type="button"
      >
        <KeyRound aria-hidden className="size-4" />Є пароль? Увійти до магазину
      </button>
      <div
        className={`grid transition-[grid-template-rows] duration-200 ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
        id="store-password"
      >
        <div className="overflow-hidden">
          <form
            className="mx-auto mt-4 flex max-w-sm gap-2 px-px pt-px"
            inert={!open}
            noValidate
            onSubmit={onSubmit}
          >
            <label className="relative flex-1">
              <span className="sr-only">Пароль</span>
              <KeyRound
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                aria-describedby="password-msg"
                aria-invalid={!!error || undefined}
                autoComplete="current-password"
                className={field}
                name="password"
                onChange={() => error && setError('')}
                placeholder="Пароль"
                ref={input}
                type="password"
              />
            </label>
            <button
              aria-label="Увійти"
              className={`${button} px-4`}
              disabled={sending}
              type="submit"
            >
              <ArrowRight aria-hidden className="size-5" />
            </button>
          </form>
          <p className="mt-1.5 min-h-5 text-sm text-sale" id="password-msg" role="alert">
            {error}
          </p>
        </div>
      </div>
    </div>
  )
}
