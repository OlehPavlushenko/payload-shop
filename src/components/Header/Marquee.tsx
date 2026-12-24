// Running line of shop benefits under the menu (Header global → marquee). Pure CSS animation: the
// phrases are rendered twice and the track slides by half its width; stops for reduced-motion users
// and on hover. Hidden on cart/checkout pages, where it would only distract.
'use client'

import { usePathname } from 'next/navigation'
import React from 'react'

import type { Header } from '@/payload-types'
import { renderEmphasis } from '@/utilities/emphasis'

type Props = { items: NonNullable<Header['marquee']> }

export function Marquee({ items }: Props) {
  const pathname = usePathname()
  if (!items.length || pathname.startsWith('/checkout')) return null

  const phrases = items.map((item, i) => (
    <li key={item.id ?? i} className="flex shrink-0 items-center gap-6 pr-6">
      <span aria-hidden className="size-1.5 rounded-full bg-muted-foreground/60" />
      <span className="whitespace-nowrap">{renderEmphasis(item.text)}</span>
    </li>
  ))

  return (
    <section
      aria-label="Коротко про магазин"
      data-section="marquee"
      className="marquee overflow-hidden border-b bg-muted text-sm text-heading"
    >
      <div className="marquee__track flex w-max py-2 leading-5">
        <ul className="flex">{phrases}</ul>
        <ul className="flex" aria-hidden>
          {phrases}
        </ul>
      </div>
    </section>
  )
}
