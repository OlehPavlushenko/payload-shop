// Rich text block (the theme's rich-text): a heading and muted paragraphs in a readable column, left or
// centered, regular or small; long text can be collapsed with «Читати далі». Uses ../shared/Paragraphs and
// ../shared/ReadMore.
import React from 'react'

import type { RichTextSectionBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { Paragraphs } from '../shared/Paragraphs'
import { ReadMore } from '../shared/ReadMore'

export const RichTextSection: React.FC<Props> = ({ heading, text, alignment, size, collapse }) => {
  if (!heading && !text) return null
  const center = alignment === 'center'
  const body = (
    <Paragraphs
      className={cn(
        'space-y-4 text-muted-foreground',
        size === 'small' ? 'text-sm leading-5' : 'text-base leading-6',
      )}
      text={text}
    />
  )
  return (
    <section className="container">
      <div className={cn('mx-auto grid max-w-[860px] gap-4 [&>div]:max-w-[72ch]', center && 'justify-items-center text-center')}>
        {heading && <h2 className="text-[30px] leading-[1.1] text-heading md:text-[36px]">{heading}</h2>}
        {collapse && (text?.length ?? 0) > 280 ? <ReadMore center={center}>{body}</ReadMore> : body}
      </div>
    </section>
  )
}
