// Newsletter band above the footer: heading, text and an email form that creates a Subscribers doc via
// the REST API (POST /api/subscribers). An already-subscribed email counts as success. The thank-you
// message replaces the form in the same reserved height, so the page doesn't jump.
'use client'

import { Mail } from 'lucide-react'
import React, { useState } from 'react'

type Props = { heading: string; text?: string | null }

export function Newsletter({ heading, text }: Props) {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const email = (e.currentTarget.elements.namedItem('email') as HTMLInputElement).value.trim()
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

  return (
    <section className="bg-primary text-primary-foreground" data-section="newsletter">
      <div className="container flex flex-col items-center py-14 text-center md:py-16">
        <h2 className="text-2xl leading-8 text-primary-foreground">{heading}</h2>
        {text && <p className="mt-3 max-w-xl text-primary-foreground/85">{text}</p>}
        <div className="mt-7 flex min-h-[5.5rem] w-full max-w-lg flex-col items-center sm:min-h-12">
          {state === 'done' ? (
            <p className="flex h-12 items-center text-lg font-semibold" role="status">
              Дякуємо! Ви підписані.
            </p>
          ) : (
            <form className="flex w-full flex-col gap-2 sm:flex-row" onSubmit={onSubmit}>
              <label className="relative flex-1">
                <span className="sr-only">Ваш email</span>
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  className="h-12 w-full rounded-[var(--radius)] border-0 bg-card pr-4 pl-10 text-heading placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground"
                  name="email"
                  placeholder="Ваш email"
                  required
                  type="email"
                />
              </label>
              <button
                className="h-12 rounded-[var(--radius)] bg-card px-6 font-semibold text-heading transition-colors hover:bg-secondary disabled:opacity-60"
                disabled={state === 'sending'}
                type="submit"
              >
                Підписатися
              </button>
            </form>
          )}
          {state === 'error' && (
            <p className="mt-2 text-sm text-primary-foreground/90" role="alert">
              Не вдалося підписатися. Спробуйте ще раз.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
