// One code field for «Маю промокод» and «Маю сертифікат» (./PromoCodeField, checkout/MoneyFields): the link's icon
// stays inside the field on the left, the code is typed in capitals, «Застосувати» sits inside the field on the
// right (green once something is typed, «…» while checking). An empty field folds back into its link on Esc or when
// focus leaves it. The error is under it in a reserved line. Client component; lucide icon passed in.
'use client'

import { Loader2 } from 'lucide-react'
import React, { useState } from 'react'

import { cn } from '@/utilities/cn'

type Props = {
  icon: React.ReactNode
  label: string
  placeholder: string
  busy: boolean
  error: string | null
  onApply: (code: string) => Promise<boolean>
  onClose: () => void
  onType?: () => void
  className?: string
}

export function CodeInput({
  icon,
  label,
  placeholder,
  busy,
  error,
  onApply,
  onClose,
  onType,
  className,
}: Props) {
  const [value, setValue] = useState('')
  const ready = !!value.trim() && !busy

  return (
    <form
      className={cn('text-sm', className)}
      onBlur={(e) => {
        if (!value.trim() && !e.currentTarget.contains(e.relatedTarget as Node | null)) onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !value.trim()) {
          e.stopPropagation()
          onClose()
        }
      }}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!ready) return
        if (await onApply(value.trim())) setValue('')
      }}
    >
      <label className="relative block">
        <span className="sr-only">{label}</span>
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground [&>svg]:size-4"
        >
          {icon}
        </span>
        <input
          aria-invalid={!!error || undefined}
          autoCapitalize="characters"
          autoComplete="off"
          autoFocus
          className={cn(
            'h-11 w-full rounded-(--radius) border bg-card pr-29 pl-10 font-medium tracking-wide text-heading uppercase transition-colors placeholder:font-normal placeholder:tracking-normal placeholder:normal-case placeholder:text-muted-foreground focus:outline-none focus-visible:ring-[3px] focus-visible:ring-offset-0',
            error
              ? 'border-destructive focus-visible:ring-destructive/15'
              : 'border-input focus:border-primary focus-visible:ring-primary/15',
          )}
          onChange={(e) => {
            setValue(e.target.value)
            onType?.()
          }}
          placeholder={placeholder}
          spellCheck={false}
          value={value}
        />
        <button
          className={cn(
            'absolute top-1.5 right-1.5 bottom-1.5 grid min-w-26 place-items-center rounded-[calc(var(--radius)-4px)] px-3 text-[13px] font-semibold transition-colors',
            ready
              ? 'bg-primary text-primary-foreground hover:bg-primary/90'
              : 'bg-muted text-muted-foreground',
          )}
          disabled={!ready}
          type="submit"
        >
          {busy ? (
            <Loader2 aria-label="Перевіряємо" className="size-4 animate-spin" />
          ) : (
            'Застосувати'
          )}
        </button>
      </label>
      <p className="mt-1 min-h-4 text-xs leading-snug text-destructive" role="alert">
        {error}
      </p>
    </form>
  )
}
