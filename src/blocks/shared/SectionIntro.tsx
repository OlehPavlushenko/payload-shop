// Section intro of the Loyalty theme (snippets/section-intro): a small uppercase eyebrow (a green dot before
// muted text: the green alone is too light for 12px text on beige), the heading and an optional muted text, left-aligned or centered. Uses ./Paragraphs.
import React from 'react'

import { cn } from '@/utilities/cn'

import { Paragraphs } from './Paragraphs'
import { Accent } from '@/components/Accent'

type Props = {
  eyebrow?: string | null
  heading?: string | null
  text?: string | null
  /** 'h2': the big section heading (30–36px); 'h3': the theme's smaller intro heading (24px). */
  size?: 'h2' | 'h3'
  align?: 'left' | 'center'
  id?: string
  className?: string
}

export function Eyebrow({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <p
      className={cn(
        'inline-flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase',
        className,
      )}
    >
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-primary" />
      {children}
    </p>
  )
}

export function SectionIntro({
  eyebrow,
  heading,
  text,
  size = 'h2',
  align = 'left',
  id,
  className,
}: Props) {
  if (!eyebrow && !heading && !text) return null
  return (
    <div
      className={cn(
        'grid max-w-160 gap-2',
        align === 'center' && 'mx-auto justify-items-center text-center',
        className,
      )}
    >
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      {heading && (
        <h2
          className={cn('text-heading', size === 'h2' ? 'sec-title' : 'text-2xl leading-8')}
          id={id}
        >
          <Accent text={heading} />
        </h2>
      )}
      {text && <Paragraphs className="mt-1 space-y-3 text-muted-foreground" text={text} />}
    </div>
  )
}
