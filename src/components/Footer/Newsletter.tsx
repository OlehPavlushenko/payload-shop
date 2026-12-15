// Newsletter sign-up in the footer's first column (under the shop's description; it was a big green band above the
// footer, which the owner found too pushy): a small heading, a line of text and one pill field with a round arrow
// button inside, the email form that creates a Subscribers doc via
// the REST API (POST /api/subscribers). An already-subscribed email counts as success. Validated like the
// checkout's fields (our own message instead of the browser bubble, in a reserved line under the field); the
// button shows a spinner while sending; the thank-you message replaces the form in the same reserved height, so
// the page doesn't jump. Not shown on sign-in, account and checkout pages (HIDDEN_ON): there it only distracts.
'use client'

import { ArrowRight, Check, CircleAlert, LoaderCircle, Mail } from 'lucide-react'
import { usePathname } from 'next/navigation'
import React, { useState } from 'react'

type Props = { heading: string; text?: string | null }

const HIDDEN_ON = [
  '/login',
  '/create-account',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/find-order',
  '/account',
  '/orders',
  '/checkout',
  '/logout',
]

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function Newsletter({ heading, text }: Props) {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [invalid, setInvalid] = useState(false)
  const path = usePathname()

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
        body: JSON.stringify({ email, source: 'footer' }),
      })
      if (res.ok) return setState('done')
      const body = await res.json().catch(() => null)
      const duplicate = JSON.stringify(body ?? '').includes('email')
      setState(res.status === 400 && duplicate ? 'done' : 'error')
    } catch {
      setState('error')
    }
  }

  if (HIDDEN_ON.some((p) => path === p || path.startsWith(`${p}/`))) return null

  // Short enough for one line in the narrow desktop column (the reserved line must not grow)
  const message = invalid
    ? 'Перевірте email'
    : state === 'error'
      ? 'Не вдалося. Спробуйте ще раз.'
      : ''

  return (
    <div className="mt-6 max-w-sm" data-section="newsletter">
      <p className="text-sm font-semibold text-heading">{heading}</p>
      {text && (
        <p className="mt-1 text-[13px] leading-5 text-muted-foreground text-pretty">{text}</p>
      )}
      {/* The thank-you line takes the form's place in the same height: nothing below moves */}
      <div className="mt-3 min-h-11">
        {state === 'done' ? (
          <p
            className="flex h-11 items-center gap-2 text-sm font-semibold text-primary"
            role="status"
          >
            <Check aria-hidden className="size-4" /> Дякуємо! Ви підписані.
          </p>
        ) : (
          <form className="relative" noValidate onSubmit={onSubmit}>
            <label className="block cursor-text">
              <span className="sr-only">Ваш email</span>
              <Mail
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                aria-describedby="newsletter-msg"
                aria-invalid={invalid || undefined}
                aria-required
                autoComplete="email"
                className="h-11 w-full rounded-full border border-input bg-background pr-12 pl-10 text-sm text-heading placeholder:text-muted-foreground focus:border-primary focus:outline-none aria-invalid:border-sale aria-invalid:focus-visible:ring-sale/40"
                inputMode="email"
                name="email"
                onChange={() => invalid && setInvalid(false)}
                placeholder="Ваш email"
                type="email"
              />
            </label>
            <button
              aria-label="Підписатися"
              className="absolute top-1 right-1 grid size-9 place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
              disabled={state === 'sending'}
              title="Підписатися"
              type="submit"
            >
              {state === 'sending' ? (
                <LoaderCircle aria-hidden className="size-4 animate-spin" />
              ) : (
                <ArrowRight aria-hidden className="size-4" />
              )}
            </button>
          </form>
        )}
      </div>
      {/* One reserved line for the message: appearing never moves the footer */}
      <p
        aria-live="polite"
        className="mt-1.5 flex min-h-5 items-center gap-1.5 text-[13px] leading-5 font-medium text-sale"
        id="newsletter-msg"
        role={message ? 'alert' : undefined}
      >
        {state !== 'done' && message && (
          <>
            <CircleAlert aria-hidden className="size-3.5 shrink-0" />
            {message}
          </>
        )}
      </p>
    </div>
  )
}
