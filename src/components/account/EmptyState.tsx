// An empty cabinet section: an icon in a soft circle, a heading, one line and a button (usually to the catalogue).
// Server component; lucide icon passed in.
import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'

export function EmptyState({
  icon: Icon,
  title,
  text,
  href,
  cta,
}: {
  icon: LucideIcon
  title: string
  text: string
  href: string
  cta: string
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-(--radius) border border-dashed border-border bg-card px-6 py-14 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-secondary text-primary">
        <Icon aria-hidden className="size-7" strokeWidth={1.6} />
      </span>
      <h2 className="mt-2 text-lg font-semibold text-heading">{title}</h2>
      <p className="max-w-sm text-sm text-pretty text-muted-foreground">{text}</p>
      <Button asChild className="mt-3">
        <Link href={href}>{cta}</Link>
      </Button>
    </div>
  )
}
