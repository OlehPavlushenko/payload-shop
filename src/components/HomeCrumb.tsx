// The first breadcrumb: a house icon linking to the home page instead of the word «Головна» (shorter, the trail
// reads at once); the word stays as its accessible name and tooltip, and in the JSON-LD (lib/seo, blog Breadcrumbs).
// Used by every breadcrumb trail (blocks/shared/Breadcrumbs, blog/Breadcrumbs, product, search, wishlist).
// Uses next/link and lucide-react.
import { House } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { cn } from '@/utilities/cn'

export function HomeCrumb({ className }: { className?: string }) {
  return (
    <Link
      aria-label="Головна"
      className={cn(
        'inline-flex size-5 items-center justify-center align-[-4px] hover:text-primary',
        className,
      )}
      href="/"
      title="Головна"
    >
      <House aria-hidden className="size-4" strokeWidth={1.75} />
    </Link>
  )
}
