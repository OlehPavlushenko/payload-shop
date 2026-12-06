// «Демо: Теракота»'s announcement bar (replaces the «AnnouncementBar» slot, src/themes/slots.json): one quiet line
// in the accent colour with all the messages side by side, separated by dots, instead of the default's dark bar
// that changes messages. The same props and the same free-delivery rule (withFreeShipping) as the default.
'use client'

import React from 'react'

import { withFreeShipping } from '@/components/Header/AnnouncementBar'
import type { Header } from '@/payload-types'
import { useFreeShipping } from '@/providers/ShopSettings'
import { renderEmphasis } from '@/utilities/emphasis'

export function AnnouncementBar({ items }: { items: NonNullable<Header['announcements']> }) {
  const threshold = useFreeShipping()
  const texts = items.flatMap((i) => {
    const t = withFreeShipping(i.text, threshold)
    return t === null ? [] : [t]
  })
  if (!texts.length) return null
  return (
    <div className="bg-primary text-primary-foreground" data-section="announcements">
      <p className="container flex h-8 items-center justify-center gap-3 overflow-hidden text-[12px] whitespace-nowrap sm:text-[13px]">
        {texts.map((t, i) => (
          // Phones: the first message only; wider screens: up to three
          <span className={i === 0 ? 'truncate' : i < 3 ? 'hidden items-center gap-3 lg:inline-flex' : 'hidden'} key={i}>
            {i > 0 && <span aria-hidden>·</span>}
            {renderEmphasis(t)}
          </span>
        ))}
      </p>
    </div>
  )
}
