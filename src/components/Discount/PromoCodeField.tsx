// Promo code row for the cart drawer and the checkout: a quiet «Маю промокод» link opens a field + an outline
// «Застосувати»; an entered
// code shows as a chip with what it takes («KRASA15 · −148,20 ₴») and a remove button; a code that doesn't apply
// yet or lost to a better discount shows the engine's text (docs/DISCOUNTS.md §5.3) under it, with the notes
// («… не діє разом із кодом …»). Messages sit in reserved space, so the drawer doesn't jump.
// Takes the useCartPricing() state from the parent so the totals and this row agree. Uses formatUAH.
'use client'

import { Tag, X } from 'lucide-react'
import React, { useState } from 'react'

import type { CartPricingState } from './useCartPricing'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'

type Props = { state: CartPricingState; notes?: string[]; className?: string }

export function PromoCodeField({ state, notes = [], className }: Props) {
  const { code, status, checking, apply, remove } = state
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!value.trim()) return
    setBusy(true)
    const r = await apply(value)
    setBusy(false)
    if (r.ok) {
      setValue('')
      setError(null)
      setOpen(false)
    } else setError(r.message ?? null)
  }

  if (code) {
    const applied = !!status?.ok && (status.amount ?? 0) > 0
    const text = [status && !status.ok ? status.message : status?.info ? status.message : null, ...notes].filter(Boolean).join(' ')
    return (
      <div className={cn('text-sm', className)}>
        <div className="flex min-h-9 flex-wrap items-center gap-2">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-secondary pr-1 pl-3 font-semibold text-heading">
            <Tag aria-hidden className="size-3.5" />
            {code}
            {applied && <span className="font-normal text-muted-foreground tabular-nums">· −{formatUAH(status!.amount!)}</span>}
            {status?.ok && !applied && <span className="font-normal text-muted-foreground">· діє</span>}
            <button
              aria-label={`Прибрати промокод ${code}`}
              className="ml-0.5 flex size-6 items-center justify-center rounded-full hover:bg-card"
              onClick={remove}
              type="button"
            >
              <X className="size-3.5" />
            </button>
          </span>
          {checking && !status && <span className="text-muted-foreground">Перевіряємо…</span>}
        </div>
        {/* Always there while a code is entered: its text swaps in without moving what is below */}
        <p aria-live="polite" className={cn('mt-0.5 min-h-4 text-xs leading-snug', status && !status.ok && !status.keep ? 'text-destructive' : 'text-muted-foreground')}>
          {text}
        </p>
      </div>
    )
  }

  if (!open) {
    return (
      <button
        className={cn('flex min-h-9 items-center gap-1.5 text-sm font-medium text-heading underline-offset-4 hover:text-primary hover:underline', className)}
        onClick={() => setOpen(true)}
        type="button"
      >
        <Tag aria-hidden className="size-4" />
        Маю промокод
      </button>
    )
  }

  return (
    <form className={cn('text-sm', className)} onSubmit={onSubmit}>
      <div className="flex gap-2">
        <label className="flex-1">
          <span className="sr-only">Промокод</span>
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            autoCapitalize="characters"
            autoComplete="off"
            className="h-10 w-full rounded-[var(--radius)] border border-input bg-card px-3 text-heading uppercase placeholder:normal-case placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            onChange={(e) => {
              setValue(e.target.value)
              setError(null)
            }}
            placeholder="Промокод"
            value={value}
          />
        </label>
        <button
          className="h-10 rounded-[var(--radius)] border border-input bg-card px-4 font-semibold text-heading transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
          disabled={busy || !value.trim()}
          type="submit"
        >
          {busy ? 'Перевіряємо…' : 'Застосувати'}
        </button>
      </div>
      <p className="mt-1.5 min-h-5 text-xs text-destructive" role="alert">
        {error}
      </p>
    </form>
  )
}
