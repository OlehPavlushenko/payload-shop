// «Читати далі» toggle: the children are clamped to a few lines until expanded; the button sits in its own
// row from the first render (no jump). Used by the rich text block and the shop page's SEO text.
'use client'

import { ChevronDown } from 'lucide-react'
import React, { useId, useState } from 'react'

import { cn } from '@/utilities/cn'

export function ReadMore({
  children,
  lines = 3,
  className,
  center,
}: {
  children: React.ReactNode
  lines?: number
  className?: string
  center?: boolean
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className={cn('grid gap-3', center && 'justify-items-center', className)}>
      <div
        className={cn(!open && 'overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical]')}
        id={id}
        style={open ? undefined : { WebkitLineClamp: lines }}
      >
        {children}
      </div>
      <button
        aria-controls={id}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-sm font-semibold text-heading underline underline-offset-4 hover:text-primary"
        onClick={() => setOpen((v) => !v)}
        type="button"
      >
        {open ? 'Згорнути' : 'Читати далі'}
        <ChevronDown aria-hidden className={cn('size-4 transition-transform', open && 'rotate-180')} />
      </button>
    </div>
  )
}
