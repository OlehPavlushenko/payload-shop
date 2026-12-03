// «Крутіть колесо — отримайте знижку» popup (the theme's bh-spin-wheel): the wheel (segments from the Promo
// global, drawn as a conic-gradient with turned labels) beside eyebrow, heading, text and an email form.
// «Крутити колесо» → POST /next/spin decides the prize on the server; the disc spins ~4 s and stops with that
// segment under the pointer (no animation for reduced-motion users). A prize: its code as a dashed chip,
// saved for the cart (saveDiscountCode) — «Код застосовано до кошика» + «До кошика» (opens the cart drawer).
// An empty segment: the miss text. The result is remembered (`bh-wheel-code`), so the wheel doesn't return; the
// server keeps one spin per e-mail and gives personal one-time codes (app/(app)/next/spin).
// Opening rules: usePopupTrigger. Styles: ./wheel.css.
'use client'

import { ShoppingBag } from 'lucide-react'
import React, { useId, useRef, useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { saveDiscountCode } from '@/lib/discount'
import type { Promo } from '@/payload-types'

import { CodeChip, PopupDialog } from './PopupDialog'
import { store, usePopupTrigger, WHEEL_CODE_KEY } from './usePopupTrigger'
import './wheel.css'

type Props = { settings: NonNullable<Promo['wheel']> }
type Result = { index: number; code: string; label: string; empty: boolean; already: boolean }

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function SpinWheel({ settings }: Props) {
  const segments = settings.segments ?? []
  const [won] = useState(() => (typeof window === 'undefined' ? null : store.get(WHEEL_CODE_KEY)))
  const { open, close } = usePopupTrigger(
    'wheel',
    settings.triggers ?? {},
    !!settings.enabled && segments.length > 1,
    !!won,
  )
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [turn, setTurn] = useState(0)
  const titleId = useId()
  const formRef = useRef<HTMLFormElement>(null)

  if (segments.length < 2) return null
  const n = segments.length
  const step = 360 / n
  const stops = segments
    .map((s, i) => `${s.color || '#6a9a5f'} ${i * step}deg ${(i + 1) * step}deg`)
    .join(', ')

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem('email') as HTMLInputElement
    const email = input.value.trim()
    if (!EMAIL.test(email)) {
      setError('Вкажіть правильний email')
      input.focus()
      return
    }
    setError('')
    setSpinning(true)
    try {
      const res = await fetch('/next/spin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = (await res.json()) as Result & { error?: string }
      if (!res.ok || data.error) throw new Error(data.error || 'Колесо зараз не крутиться. Спробуйте за хвилину.')
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!data.already) {
        // That segment's middle under the top pointer, after six full turns.
        const target = 360 - (data.index * step + step / 2)
        setTurn((t) => t + 360 * 6 + ((((target - (t % 360)) % 360) + 360) % 360))
        await new Promise((r) => window.setTimeout(r, still ? 50 : 4300))
      }
      // Remembered in the browser too (a miss as «-»), so the wheel doesn't come back; the server keeps it per e-mail
      store.set(WHEEL_CODE_KEY, data.code || '-')
      if (!data.empty) saveDiscountCode(data.code)
      setResult(data)
    } catch (err) {
      setError((err as Error).message || 'Колесо зараз не крутиться. Спробуйте за хвилину.')
    } finally {
      setSpinning(false)
    }
  }

  return (
    <PopupDialog className="w-[min(92vw,880px)]" labelledBy={titleId} onClose={close} open={open}>
      <div className="grid items-center gap-6 p-7 md:grid-cols-2 md:gap-9 md:p-10">
        <div className="bh-wheel__stage" aria-hidden>
          <span className="bh-wheel__pointer" />
          <div
            className="bh-wheel__disc"
            style={
              {
                '--n': n,
                background: `conic-gradient(${stops})`,
                transform: `rotate(${turn}deg)`,
              } as React.CSSProperties
            }
          >
            {segments.map((s, i) => {
              const angle = ((i * 2 + 1) * 180) / n - 90
              return (
                <span
                  key={s.id ?? i}
                  className={`bh-wheel__label${angle > 90 && angle < 270 ? ' bh-wheel__label--flip' : ''}`}
                  style={{ '--i': i, color: s.textColor || '#ffffff' } as React.CSSProperties}
                >
                  <span>{s.label}</span>
                </span>
              )
            })}
          </div>
          <span className="bh-wheel__hub">🎁</span>
        </div>

        <div className="grid gap-3">
          {settings.eyebrow && (
            <p className="text-xs font-bold tracking-[0.08em] text-sale uppercase">
              {settings.eyebrow}
            </p>
          )}
          <h2 className="pr-8 text-[26px] leading-[1.1] md:text-[32px]" id={titleId}>
            {settings.heading}
          </h2>
          {settings.text && <p className="text-muted-foreground">{settings.text}</p>}

          {result ? (
            <div className="mt-1 grid gap-3" role="status">
              {result.empty ? (
                <p className="text-[17px] leading-normal text-heading">
                  {result.already ? 'З цим email колесо вже крутили — приз випадає один раз. ' : ''}
                  {settings.missText}
                </p>
              ) : (
                <>
                  <p className="text-xl text-heading">
                    Ваш приз: <strong className="text-sale">{result.label}</strong>
                  </p>
                  <CodeChip code={result.code} />
                  <p className="text-sm text-primary">
                    {result.already ? 'Цей email уже з нами — ось ваш приз. ' : ''}
                    Код застосовано до кошика — знижка буде при оформленні.
                    {result.code.includes('-') && ' Код особистий: діє 14 днів і лише з цим email.'}
                  </p>
                </>
              )}
              <div className="flex flex-col gap-2 sm:flex-row">
                {!result.empty && (
                  <button
                    className="inline-flex h-12 items-center sm:flex-1 justify-center gap-2 rounded-[var(--radius)] bg-primary px-5 font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
                    onClick={() => {
                      close()
                      openCartDrawer()
                    }}
                    type="button"
                  >
                    <ShoppingBag aria-hidden className="size-4" />
                    До кошика
                  </button>
                )}
                <button
                  className="inline-flex h-12 items-center sm:flex-1 justify-center rounded-[var(--radius)] border bg-card px-5 font-medium text-heading transition-colors hover:border-primary hover:text-primary"
                  onClick={close}
                  type="button"
                >
                  До покупок
                </button>
              </div>
            </div>
          ) : (
            <form ref={formRef} className="mt-1 grid gap-2.5" noValidate onSubmit={onSubmit}>
              <input
                aria-describedby={`${titleId}-msg`}
                aria-invalid={!!error}
                aria-label="Email"
                aria-required
                autoComplete="email"
                inputMode="email"
                className="h-12 rounded-[var(--radius)] border border-input bg-card px-4 text-heading placeholder:text-muted-foreground focus:border-primary focus:outline-none aria-invalid:border-sale"
                disabled={spinning}
                name="email"
                placeholder="Ваш email"
                required
                type="email"
              />
              <button
                aria-busy={spinning}
                className="h-[52px] rounded-[var(--radius)] bg-sale px-6 font-bold tracking-[0.05em] text-white uppercase shadow-[0_10px_24px_rgb(188_71_73/0.28)] transition-colors hover:bg-[#a33a3c] disabled:opacity-80"
                disabled={spinning}
                type="submit"
              >
                {spinning ? 'Крутимо…' : settings.buttonLabel || 'Крутити колесо'}
              </button>
              {/* The error takes the note's place (one grid cell): nothing below moves. */}
              <div className="grid text-xs leading-5" id={`${titleId}-msg`}>
                <p
                  className={
                    error ? 'invisible [grid-area:1/1]' : '[grid-area:1/1] text-muted-foreground'
                  }
                >
                  {settings.note}
                </p>
                <p className="text-sm text-destructive [grid-area:1/1]" role="alert">
                  {error}
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </PopupDialog>
  )
}
