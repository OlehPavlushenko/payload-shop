// Announcement bar above the header in dark ink (deep green-black, not the button green, so the page carries less
// green): one message at a time, auto-advancing every 5 s with
// previous/next arrows. Messages crossfade inside a fixed-height bar, so nothing below moves.
// Uses renderEmphasis for **bold** words; pauses while hovered and for reduced-motion users. The free-delivery sum
// follows the checkout setting («Безкоштовна доставка від»): «{поріг доставки}» in a message, or the sum already
// written after «безкоштовна доставка … від», becomes the current one; with free delivery off such a message hides.
'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'

import { formatUAH } from '@/lib/currency'
import type { Header } from '@/payload-types'
import { useFreeShipping } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'
import { renderEmphasis } from '@/utilities/emphasis'

type Props = { items: NonNullable<Header['announcements']> }

const TOKEN = /\{поріг доставки\}/i
const WRITTEN = /(безкоштовн\S*\s+доставк[\s\S]*?від\s*)(\d[\d\s ]*\s?₴)/i

/** The message with today's free-delivery sum, or null when it promises free delivery the shop no longer gives. */
export function withFreeShipping(text: string, threshold: number): string | null {
  const sum = formatUAH(threshold)
  if (TOKEN.test(text))
    return threshold > 0 ? text.replace(new RegExp(TOKEN.source, 'gi'), sum) : null
  if (WRITTEN.test(text))
    return threshold > 0 ? text.replace(WRITTEN, (_, lead: string) => `${lead}${sum}`) : null
  return text
}

export function AnnouncementBar({ items: all }: Props) {
  const threshold = useFreeShipping()
  const items = all.flatMap((item) => {
    const text = withFreeShipping(item.text, threshold)
    return text === null ? [] : [{ ...item, text }]
  })
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = items.length

  useEffect(() => {
    if (count < 2 || paused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), 5000)
    return () => window.clearInterval(timer)
  }, [count, paused])

  if (!count) return null

  return (
    <div
      className="bg-(--ink) text-(--cream)"
      data-section="announcements"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="container flex h-8 items-center gap-1 text-[11.5px] min-[380px]:gap-2 min-[380px]:text-[12px] min-[420px]:text-[13px] sm:text-sm">
        {count > 1 && (
          <button
            type="button"
            aria-label="Попереднє оголошення"
            className="-mx-2 grid size-8 shrink-0 place-items-center opacity-70 hover:opacity-100"
            onClick={() => setIndex((i) => (i - 1 + count) % count)}
          >
            <ChevronLeft className="size-4" />
          </button>
        )}
        <div className="relative h-full flex-1 overflow-hidden" aria-live="polite">
          {items.map((item, i) => {
            const content = <span className="truncate">{renderEmphasis(item.text)}</span>
            return (
              <div
                key={item.id ?? i}
                aria-hidden={i !== index}
                className={cn(
                  'absolute inset-0 flex items-center justify-center transition-opacity',
                  // The old message fades out first, then the new one fades in: never both at once.
                  i === index
                    ? 'opacity-100 delay-300 duration-300'
                    : 'pointer-events-none opacity-0 duration-200',
                )}
              >
                {item.url ? (
                  <Link
                    className="flex min-w-0 hover:underline"
                    href={item.url}
                    tabIndex={i === index ? 0 : -1}
                  >
                    {content}
                  </Link>
                ) : (
                  content
                )}
              </div>
            )
          })}
        </div>
        {count > 1 && (
          <button
            type="button"
            aria-label="Наступне оголошення"
            className="-mx-2 grid size-8 shrink-0 place-items-center opacity-70 hover:opacity-100"
            onClick={() => setIndex((i) => (i + 1) % count)}
          >
            <ChevronRight className="size-4" />
          </button>
        )}
      </div>
    </div>
  )
}
