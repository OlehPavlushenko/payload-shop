// «Читати далі» toggle: the children are clamped to a few lines until expanded; the button sits in its own
// row from the first render. A text that fits in those lines needs no button: it is dropped once measured
// (before the visitor can reach it). Used by the rich text block and the catalogue's SEO text.
'use client'

import { ChevronDown } from 'lucide-react'
import React, { useId, useLayoutEffect, useRef, useState } from 'react'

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
  const [fits, setFits] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const id = useId()
  // Clamped but nothing hidden: no button
  useLayoutEffect(() => {
    const el = box.current
    if (el && !open) setFits(el.scrollHeight <= el.clientHeight + 1)
  }, [open, children])
  return (
    <div className={cn('grid gap-3', center && 'justify-items-center', className)}>
      <div
        className={cn(
          !open && 'overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical]',
        )}
        id={id}
        ref={box}
        style={open ? undefined : { WebkitLineClamp: lines }}
      >
        {children}
      </div>
      {!fits && (
        <button
          aria-controls={id}
          aria-expanded={open}
          className="inline-flex items-center gap-1 text-sm font-semibold text-heading underline underline-offset-4 hover:text-primary"
          onClick={() => setOpen((v) => !v)}
          type="button"
        >
          {open ? 'Згорнути' : 'Читати далі'}
          <ChevronDown
            aria-hidden
            className={cn('size-4 transition-transform', open && 'rotate-180')}
          />
        </button>
      )}
    </div>
  )
}
