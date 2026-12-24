// Section heading row for home blocks: the title (with an optional eyebrow over it, ./SectionIntro) on the left
// with the «Дивитися всі →» link right after it on its baseline (desktop: the link belongs to the title, the far
// right is for the slider arrows); on phones a short «Усі →» sits at the right end of the row. Optional slot `aside`
// (slider arrows) at the right. Uses next/link and lucide-react.
import { categoryPath } from '@/lib/categoryPath'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { cn } from '@/utilities/cn'

import { Eyebrow } from './SectionIntro'
import { Accent, plainText } from '@/components/Accent'

type Props = {
  eyebrow?: string | null
  heading?: string | null
  linkLabel?: string | null
  href?: string | null
  /** Rendered at the right end of the row (e.g. slider arrows). */
  aside?: React.ReactNode
  className?: string
}

export function SectionHeading({ eyebrow, heading, linkLabel, href, aside, className }: Props) {
  if (!heading && !aside) return null
  const link =
    linkLabel && href ? (
      <Link
        className="group inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap text-heading underline decoration-heading/25 underline-offset-[5px] transition-colors hover:text-primary hover:decoration-primary md:text-[15px]"
        href={href}
      >
        {linkLabel}
        <ArrowRight
          aria-hidden
          className="size-3.5 transition-transform group-hover:translate-x-0.5"
        />
      </Link>
    ) : null
  return (
    <div className={cn('mb-6 flex items-end justify-between gap-4 md:mb-9', className)}>
      {heading ? (
        <div className="grid min-w-0 gap-2.5">
          {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
          <div className="flex items-baseline gap-x-7">
            <h2 className="sec-title min-w-0 text-heading">
              <Accent text={heading} />
            </h2>
            {link && <span className="shrink-0 max-md:hidden">{link}</span>}
          </div>
        </div>
      ) : (
        <span />
      )}
      {(link || aside) && (
        <div className="flex shrink-0 items-center gap-4 pb-1 md:gap-6 md:pb-1.5">
          {/* Phones: a short «Усі →» so a two-word title («Популярне зараз») stays on one line at 360 px */}
          {link && heading && linkLabel && href && (
            <Link
              aria-label={`Усі: ${plainText(heading)}`}
              className="inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap text-heading underline decoration-heading/25 underline-offset-[5px] md:hidden"
              href={href}
            >
              Усі
              <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          )}
          {link && !heading && link}
          {aside}
        </div>
      )}
    </div>
  )
}

/** A category's page (a populated doc): /brands/<slug> for a brand, else /catalog/<slug>; no category → /shop. */
export function categoryHref(category: unknown): string {
  const c =
    category && typeof category === 'object'
      ? (category as { slug?: string | null; kind?: string | null })
      : null
  return c?.slug ? categoryPath(encodeURIComponent(c.slug), c.kind) : '/shop'
}
