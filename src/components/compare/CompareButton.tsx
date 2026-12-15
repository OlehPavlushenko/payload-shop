// «Порівняти» toggle (client) for product cards (a round icon on the photo) and the product page (a text button):
// adds / removes the product from the comparison (./store, at most 4); when the list is full, a toast says so and
// links to /compare. Same size in both states, so nothing moves. Uses sonner and lucide-react.
'use client'

import { ArrowRightLeft, Check } from 'lucide-react'
import Link from 'next/link'
import React from 'react'
import { toast } from '@/lib/toast'

import { cn } from '@/utilities/cn'

import {
  COMPARE_MAX,
  compareHref,
  getCompare,
  toggleCompare,
  useCompare,
  type CompareItem,
} from './store'

export function CompareButton({
  product,
  variant = 'icon',
  className,
}: {
  product: CompareItem
  variant?: 'icon' | 'text'
  className?: string
}) {
  const on = useCompare().some((i) => i.id === product.id)

  function onClick(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    const r = toggleCompare(product)
    if (r === 'full') {
      toast(`Порівнювати можна до ${COMPARE_MAX} товарів`, {
        description: 'Приберіть один із доданих, щоб додати цей.',
        action: {
          label: 'Порівняти',
          onClick: () => window.location.assign(compareHref(getCompare())),
        },
      })
    }
  }

  if (variant === 'text') {
    return (
      <button
        aria-pressed={on}
        className={cn(
          'inline-flex h-8 items-center gap-1.5 text-sm transition-colors',
          on ? 'font-medium text-primary' : 'text-muted-foreground hover:text-heading',
          className,
        )}
        onClick={onClick}
        type="button"
      >
        {on ? (
          <Check aria-hidden className="size-4" />
        ) : (
          <ArrowRightLeft aria-hidden className="size-4" strokeWidth={1.8} />
        )}
        {on ? 'У порівнянні' : 'Порівняти'}
        {on && (
          <Link
            className="ml-1 underline-offset-4 hover:underline"
            href={compareHref(getCompare())}
            onClick={(e) => e.stopPropagation()}
          >
            · дивитися
          </Link>
        )}
      </button>
    )
  }

  return (
    <button
      aria-label={on ? `Прибрати з порівняння: ${product.title}` : `Порівняти: ${product.title}`}
      aria-pressed={on}
      className={cn(
        'flex size-10 items-center justify-center rounded-full shadow-sm transition-[opacity,color,background-color]',
        on ? 'bg-primary text-primary-foreground' : 'bg-card text-heading hover:text-primary',
        className,
      )}
      onClick={onClick}
      title={on ? 'У порівнянні' : 'Порівняти'}
      type="button"
    >
      <ArrowRightLeft className="size-4.25" strokeWidth={1.9} />
    </button>
  )
}
