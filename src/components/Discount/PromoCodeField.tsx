// Promo code row for the cart drawer (later the checkout): «Маю промокод» opens a field + «Застосувати»;
// an applied code shows as a chip with its effect («DEMO10 · −10 %») and a remove button; a code waiting for a
// bigger order or a wrong code shows its message. Messages sit in reserved space, so the drawer doesn't jump.
// Takes the useDiscount() state from the parent so the totals and this row agree.
'use client'

import { Tag, X } from 'lucide-react'
import React, { useState } from 'react'

import type { useDiscount } from './useDiscount'
import { cn } from '@/utilities/cn'

type Props = { state: ReturnType<typeof useDiscount>; className?: string }

export function PromoCodeField({ state, className }: Props) {
  const { code, result, checking, apply, remove } = state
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
    if (r.valid || r.message.startsWith('Код діє від')) {
      setValue('')
      setError(null)
      setOpen(false)
    } else setError(r.message)
  }

  if (code) {
    const waiting = result && !result.valid
    return (
      <div className={cn('flex min-h-9 flex-wrap items-center gap-2 text-sm', className)}>
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-secondary pr-1 pl-3 font-semibold text-heading">
          <Tag aria-hidden className="size-3.5" />
          {code}
          {result?.valid && <span className="font-normal text-muted-foreground">· {result.label}</span>}
          <button
            aria-label={`Прибрати промокод ${code}`}
            className="ml-0.5 flex size-6 items-center justify-center rounded-full hover:bg-card"
            onClick={remove}
            type="button"
          >
            <X className="size-3.5" />
          </button>
        </span>
        {checking && !result && <span className="text-muted-foreground">Перевіряємо…</span>}
        {waiting && <span className="text-muted-foreground">{result.message}</span>}
      </div>
    )
  }

  if (!open) {
    return (
      <button
        className={cn('flex min-h-9 items-center gap-1.5 text-sm font-semibold text-heading hover:text-primary', className)}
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
          className="h-10 rounded-[var(--radius)] bg-heading px-4 font-semibold text-background transition-colors hover:bg-primary disabled:opacity-60"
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
