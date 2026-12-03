// A form field's label with the required marker, like the checkout's fields: «Електронна пошта *» where the star is
// decorative (aria-hidden) — the input itself carries aria-required, so screen readers say «обовʼязкове» once.
// Optional extra on the right (e.g. «Забули пароль?»). Uses components/ui/label.
import React from 'react'

import { Label } from '@/components/ui/label'
import { cn } from '@/utilities/cn'

type Props = {
  htmlFor: string
  required?: boolean
  children: React.ReactNode
  /** Something on the right of the label row (a link, a counter). */
  aside?: React.ReactNode
  className?: string
}

export function FieldLabel({ htmlFor, required, children, aside, className }: Props) {
  const label = (
    <Label htmlFor={htmlFor}>
      {children}
      {required && (
        <span aria-hidden className="text-destructive">
          *
        </span>
      )}
    </Label>
  )
  if (!aside) return <div className={className}>{label}</div>
  return (
    <div className={cn('flex items-baseline justify-between gap-3', className)}>
      {label}
      {aside}
    </div>
  )
}
