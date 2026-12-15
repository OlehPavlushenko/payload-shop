// Five stars filled to a rating (4.3 → four and a third), for the product page, cards and reviews. The grey row
// is overlaid by a gold row clipped to the rating's width. Plain component (no client code); lucide icons.
import { Star } from 'lucide-react'
import React from 'react'

import { cn } from '@/utilities/cn'

export function Stars({
  value,
  size = 16,
  className,
}: {
  value: number
  size?: number
  className?: string
}) {
  const row = (fill: boolean) =>
    Array.from({ length: 5 }, (_, i) => (
      <Star
        aria-hidden
        className={cn(
          'shrink-0',
          fill ? 'fill-amber-400 text-amber-400' : 'fill-border text-border',
        )}
        key={i}
        size={size}
        strokeWidth={1.5}
      />
    ))
  const pct = Math.max(0, Math.min(100, (value / 5) * 100))
  return (
    <span
      aria-label={`Оцінка ${value.toLocaleString('uk-UA')} з 5`}
      className={cn('relative inline-flex w-fit shrink-0 self-start', className)}
      role="img"
    >
      <span className="flex gap-0.5">{row(false)}</span>
      <span
        className="absolute inset-y-0 left-0 flex gap-0.5 overflow-hidden"
        style={{ width: `${pct}%` }}
      >
        {row(true)}
      </span>
    </span>
  )
}
