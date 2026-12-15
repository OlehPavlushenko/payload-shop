// «Повідомити про наявність» in the buy box of a sold-out product: the outline button opens an e-mail field with
// «Повідомити» in the same 48 px row (POST /next/watch → lib/productWatch.server watchByEmail; the letter goes when
// the stock comes back), then «Готово — напишемо на …» in the same row. Under it «або в Telegram» (./WatchTelegram,
// plain) when the shop has a bot. Every state keeps the row's height, so nothing below moves. The address is
// remembered in localStorage (bh-stock-email) to prefill the next time. «company» is a honeypot.
// Client component; ui/input, lucide icons, lib/emailTypos.
'use client'

import { BellRing, Check } from 'lucide-react'
import React, { useState } from 'react'

import { Input } from '@/components/ui/input'
import { emailSuggestion } from '@/lib/emailTypos'
import { cn } from '@/utilities/cn'

import { WatchTelegram } from './WatchTelegram'

const KEY = 'bh-stock-email'
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

type State = 'idle' | 'form' | 'sending' | 'done'

export function StockAlert({ productId, className }: { productId: number; className?: string }) {
  const [state, setState] = useState<State>('idle')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [company, setCompany] = useState('')
  const fix = emailSuggestion(email)

  const open = () => {
    try {
      setEmail(localStorage.getItem(KEY) ?? '')
    } catch {}
    setState('form')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const value = email.trim()
    if (!EMAIL.test(value)) return setError('Перевірте e-mail')
    setError('')
    setState('sending')
    const d = await fetch('/next/watch', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ product: productId, email: value, company }),
    })
      .then((r) => r.json())
      .catch(() => null)
    if (!d?.ok) {
      setError(d?.message ?? 'Не вдалося зберегти, спробуйте ще раз')
      setState('form')
      return
    }
    try {
      localStorage.setItem(KEY, value)
    } catch {}
    setState('done')
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {state === 'idle' && (
        <button
          className="flex h-12 items-center justify-center gap-2 rounded-(--btn-radius) border border-primary bg-card px-4 text-[15px] font-semibold text-primary transition-colors outline-none hover:bg-primary hover:text-primary-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={open}
          type="button"
        >
          <BellRing aria-hidden className="size-4 shrink-0" strokeWidth={1.9} />
          Повідомити про наявність
        </button>
      )}
      {(state === 'form' || state === 'sending') && (
        <form className="flex h-12 gap-2" noValidate onSubmit={submit}>
          <label className="sr-only" htmlFor={`stock-email-${productId}`}>
            E-mail для повідомлення
          </label>
          <Input
            aria-invalid={!!error || undefined}
            autoComplete="email"
            autoFocus
            className="h-12 min-w-0 flex-1 bg-card max-md:h-12"
            id={`stock-email-${productId}`}
            inputMode="email"
            onChange={(e) => {
              setEmail(e.target.value)
              setError('')
            }}
            placeholder="Ваш e-mail"
            type="email"
            value={email}
          />
          {/* A field people don't see; bots fill it */}
          <input
            aria-hidden
            autoComplete="off"
            className="hidden"
            name="company"
            onChange={(e) => setCompany(e.target.value)}
            tabIndex={-1}
            value={company}
          />
          <button
            className="h-12 shrink-0 rounded-(--btn-radius) bg-primary px-5 text-[15px] font-semibold text-primary-foreground transition-colors outline-none hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60"
            disabled={state === 'sending'}
            type="submit"
          >
            Повідомити
          </button>
        </form>
      )}
      {state === 'done' && (
        <p className="flex h-12 items-center gap-2 text-sm font-medium text-primary" role="status">
          <Check aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0 truncate">Готово — напишемо на {email.trim()}</span>
        </p>
      )}
      {/* One line under the row: an error, a typo hint, or the Telegram way */}
      <div className="flex min-h-6 items-center text-sm" aria-live="polite">
        {error ? (
          <span className="text-destructive">{error}</span>
        ) : fix && state !== 'done' && state !== 'idle' ? (
          <span className="text-muted-foreground">
            Можливо, {fix}?{' '}
            <button
              className="font-medium text-heading underline underline-offset-4"
              onClick={() => setEmail(fix)}
              type="button"
            >
              Виправити
            </button>
          </span>
        ) : (
          <WatchTelegram
            kind="stock"
            label="або повідомити в Telegram"
            plain
            productId={productId}
          />
        )}
      </div>
    </div>
  )
}
