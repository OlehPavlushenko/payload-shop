// Rich text block (the theme's rich-text): a heading and muted paragraphs in a readable column, left or
// centered, regular or small; long text can be collapsed with «Читати далі». Uses ../shared/Paragraphs and
// ../shared/ReadMore. «Кнопки Telegram / Viber» (contactButtons) adds the shop's Telegram and Viber buttons under the
// text (from the Footer global, as the FAQ's consultant card: blocks/Faq helpLinks) — for «напишіть нам» sections.
import { MessageCircle, Send } from 'lucide-react'
import React from 'react'

import type { RichTextSectionBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { helpLinks } from '../Faq/Component'
import { Paragraphs } from '../shared/Paragraphs'
import { ReadMore } from '../shared/ReadMore'
import { Accent } from '@/components/Accent'

export const RichTextSection = async ({
  heading,
  text,
  alignment,
  size,
  collapse,
  contactButtons,
}: Props) => {
  if (!heading && !text) return null
  const center = alignment === 'center'
  const help = contactButtons ? await helpLinks() : null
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
      <div
        className={cn(
          'mx-auto grid max-w-215 gap-4 [&>div]:max-w-[72ch]',
          center && 'justify-items-center text-center',
        )}
      >
        {heading && (
          <h2 className="sec-title text-heading">
            <Accent text={heading} />
          </h2>
        )}
        {collapse && (text?.length ?? 0) > 280 ? <ReadMore center={center}>{body}</ReadMore> : body}
        {help && (help.telegram || help.viber) && (
          <div className="mt-2 flex flex-wrap gap-2.5">
            {help.telegram && (
              <a
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1878AB] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                href={help.telegram}
                rel="noopener noreferrer"
                target="_blank"
              >
                <Send aria-hidden className="size-4" />
                Написати в Telegram
              </a>
            )}
            {help.viber && (
              <a
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#6650E0] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                href={help.viber}
                rel="noopener noreferrer"
                target="_blank"
              >
                <MessageCircle aria-hidden className="size-4" />
                Написати у Viber
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
