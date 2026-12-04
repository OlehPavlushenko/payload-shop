// Newsletter band above the footer: heading, text and an email form that creates a Subscribers doc via
// the REST API (POST /api/subscribers). An already-subscribed email counts as success. Validated like the
// checkout's fields (our own message instead of the browser's bubble, a white chip in a reserved line under the form); the
// button keeps its width while sending; the thank-you message replaces the form in the same reserved height, so
// the page doesn't jump. Not shown on sign-in, account and checkout pages (HIDDEN_ON): there it only distracts.
'use client'

import { CircleAlert, Mail } from 'lucide-react'
import { usePathname } from 'next/navigation'
import React, { useState } from 'react'

type Props = { heading: string; text?: string | null }

const HIDDEN_ON = ['/login', '/create-account', '/forgot-password', '/reset-password', '/verify-email', '/find-order', '/account', '/orders', '/checkout', '/logout']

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

  const message = invalid ? 'Перевірте email, напр. name@gmail.com' : state === 'error' ? 'Не вдалося підписатися. Спробуйте ще раз.' : ''

  return (
    <section className="bg-primary text-primary-foreground" data-section="newsletter">
      <div className="container flex flex-col items-center py-14 text-center md:py-16">
        <h2 className="text-2xl leading-8 text-primary-foreground">{heading}</h2>
        {text && <p className="mt-3 max-w-xl text-primary-foreground/85">{text}</p>}
        <div className="mt-7 flex min-h-[7rem] w-full max-w-lg flex-col items-center sm:min-h-[4.5rem]">
          {state === 'done' ? (
            <p className="flex h-12 items-center text-lg font-semibold" role="status">
              Дякуємо! Ви підписані.
            </p>
          ) : (
            <form className="flex w-full flex-col gap-2 sm:flex-row" noValidate onSubmit={onSubmit}>
              <label className="relative flex-1 cursor-text">
                <span className="sr-only">Ваш email</span>
                <Mail aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  aria-describedby="newsletter-msg"
                  aria-invalid={invalid || undefined}
                  aria-required
                  autoComplete="email"
                  className="h-12 w-full rounded-[var(--radius)] border-2 border-transparent bg-card pr-4 pl-10 text-heading placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground aria-invalid:border-sale"
                  inputMode="email"
                  name="email"
                  onChange={() => invalid && setInvalid(false)}
                  placeholder="Ваш email"
                  type="email"
                />
              </label>
              <button
                className="relative h-12 rounded-[var(--radius)] bg-card px-6 font-semibold text-heading transition-colors hover:bg-secondary disabled:opacity-60"
                disabled={state === 'sending'}
                type="submit"
              >
                <span className={state === 'sending' ? 'invisible' : undefined}>Підписатися</span>
                {state === 'sending' && <span className="absolute inset-0 grid place-items-center">Підписуємо…</span>}
              </button>
            </form>
          )}
          {/* One reserved line for the message: appearing never moves the band. On the green band plain text was
              easy to miss, so an error is a small white chip with red text and an icon, under the field's left edge */}
          <p aria-live="polite" className="mt-2.5 flex min-h-7 w-full justify-start" id="newsletter-msg" role={message ? 'alert' : undefined}>
            {state !== 'done' && message && (
              <span className="inline-flex items-center gap-1.5 rounded-2xl bg-card px-3 py-1 text-left text-[13px] leading-5 font-medium text-sale shadow-sm">
                <CircleAlert aria-hidden className="size-4 shrink-0" />
                {message}
              </span>
            )}
          </p>
        </div>
      </div>
    </section>
  )
}
