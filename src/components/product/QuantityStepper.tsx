// Quantity stepper «− 1 +» with a typed-in number kept between min and max; labelled for screen readers.
// Plain React and lucide icons; the parent owns the value.
'use client'

import { cn } from '@/utilities/cn'
import { MinusIcon, PlusIcon } from 'lucide-react'
import React from 'react'

type Props = {
  value: number
  onChange: (value: number) => void
  min?: number
  max: number
  label?: string
  className?: string
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  label = 'Кількість',
  className,
}: Props) {
  const clamp = (n: number) =>
    Math.min(Math.max(min, Number.isFinite(n) ? n : min), Math.max(min, max))
  const step =
    'flex h-full w-11 items-center justify-center text-heading transition-colors outline-none hover:text-primary disabled:opacity-40 disabled:hover:text-heading focus-visible:ring-[3px] focus-visible:ring-ring/50 rounded-(--radius)'

  return (
    <div
      aria-label={label}
      className={cn(
        'flex h-12 shrink-0 items-center rounded-(--btn-radius) border border-border bg-card',
        className,
      )}
      role="group"
    >
      <button
        aria-label="Зменшити кількість"
        className={step}
        disabled={value <= min}
        onClick={() => onChange(clamp(value - 1))}
        type="button"
      >
        <MinusIcon className="size-4" />
      </button>
      <input
        aria-label={label}
        className="h-full w-8 bg-transparent text-center text-base text-heading tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        inputMode="numeric"
        max={max}
        min={min}
        onChange={(e) => onChange(clamp(parseInt(e.target.value, 10)))}
        type="number"
        value={value}
      />
      <button
        aria-label="Збільшити кількість"
        className={step}
        disabled={value >= max}
        onClick={() => onChange(clamp(value + 1))}
        type="button"
      >
        <PlusIcon className="size-4" />
      </button>
    </div>
  )
}
