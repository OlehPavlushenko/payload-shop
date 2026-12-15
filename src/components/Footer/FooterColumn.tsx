// Footer column: a heading and its content. On phones it is an accordion (closed by default, chevron,
// a divider line), like the Loyalty theme's footer; from md up it is always open and the heading is plain text.
// Headings are 15–16 px dark semibold (the tiny grey capitals read as too small beside the links).
'use client'

import { ChevronDown } from 'lucide-react'
import React, { useId, useState } from 'react'

import { cn } from '@/utilities/cn'

export function FooterColumn({
  heading,
  children,
  className,
}: {
  heading: string
  children: React.ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const id = useId()

  return (
    <div className={cn('border-b md:border-0', className)}>
      <h2 className="font-sans text-base font-semibold text-heading md:text-[15px]">
        <button
          aria-controls={id}
          aria-expanded={open}
          className="flex w-full items-center justify-between py-4 text-left md:pointer-events-none md:mb-4 md:py-0"
          onClick={() => setOpen((v) => !v)}
          type="button"
        >
          {heading}
          <ChevronDown
            className={cn('size-4 transition-transform md:hidden', open && 'rotate-180')}
          />
        </button>
      </h2>
      <div className={cn('pb-5 md:block md:pb-0', open ? 'block' : 'hidden')} id={id}>
        {children}
      </div>
    </div>
  )
}
