// Promo code row for the checkout: a quiet «Маю промокод» link opens ./CodeInput (the tag icon inside, «Застосувати»
// inside the field); an entered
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

import { CodeInput } from './CodeInput'

type Props = { state: CartPricingState; notes?: string[]; className?: string }

export function PromoCodeField({ state, notes = [], className }: Props) {
  const { code, status, checking, apply, remove } = state
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (code) {
    const applied = !!status?.ok && (status.amount ?? 0) > 0
    const text = [
      status && !status.ok ? status.message : status?.info ? status.message : null,
      ...notes,
    ]
      .filter(Boolean)
      .join(' ')
    return (
      <div className={cn('text-sm', className)}>
        <div className="flex min-h-9 flex-wrap items-center gap-2">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-secondary pr-1 pl-3 font-semibold text-heading">
            <Tag aria-hidden className="size-3.5" />
            {code}
            {applied && (
              <span className="font-normal text-muted-foreground tabular-nums">
                · −{formatUAH(status!.amount!)}
              </span>
            )}
            {status?.ok && !applied && (
              <span className="font-normal text-muted-foreground">· діє</span>
            )}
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
        <p
          aria-live="polite"
          className={cn(
            'mt-0.5 mb-1.5 min-h-4 text-xs leading-snug',
            status && !status.ok && !status.keep ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {text}
        </p>
      </div>
    )
  }

  if (!open) {
    return (
      <button
        className={cn(
          'flex min-h-9 items-center gap-1.5 text-sm font-medium text-heading underline-offset-4 hover:text-primary hover:underline',
          className,
        )}
        onClick={() => setOpen(true)}
        type="button"
      >
        <Tag aria-hidden className="size-4" />
        Маю промокод
      </button>
    )
  }

  return (
    <CodeInput
      busy={busy}
      className={className}
      error={error}
      icon={<Tag />}
      label="Промокод"
      onApply={async (v) => {
        setBusy(true)
        const r = await apply(v)
        setBusy(false)
        if (r.ok) {
          setError(null)
          setOpen(false)
          return true
        }
        setError(r.message ?? null)
        return false
      }}
      onClose={() => {
        setOpen(false)
        setError(null)
      }}
      onType={() => setError(null)}
      placeholder="Введіть промокод"
    />
  )
}
