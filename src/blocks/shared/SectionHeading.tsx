// Section heading row for home blocks: the title with a small «… →» link next to it (as in the Loyalty
// theme) and an optional slot on the right (slider arrows). Uses next/link and lucide-react.
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { cn } from '@/utilities/cn'

type Props = {
  heading?: string | null
  linkLabel?: string | null
  href?: string | null
  /** Rendered at the right end of the row (e.g. slider arrows). */
  aside?: React.ReactNode
  className?: string
}

export function SectionHeading({ heading, linkLabel, href, aside, className }: Props) {
  if (!heading && !aside) return null
  return (
    <div className={cn('mb-6 flex items-end justify-between gap-4 md:mb-7', className)}>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-6 gap-y-1">
        {heading && <h2 className="text-2xl leading-tight text-heading md:text-[28px]">{heading}</h2>}
        {linkLabel && href && (
          <Link
            className="group inline-flex items-center gap-1 text-sm font-semibold text-heading hover:text-primary"
            href={href}
          >
            {linkLabel}
            <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
      {aside}
    </div>
  )
}

/** The shop page filtered by a category (category = populated doc or its slug). */
export function categoryHref(category: unknown): string {
  const slug = category && typeof category === 'object' ? (category as { slug?: string | null }).slug : null
  return slug ? `/shop?category=${encodeURIComponent(slug)}` : '/shop'
}
