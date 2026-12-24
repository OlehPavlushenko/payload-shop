// Trust bar block: short promises (icon, title, text) in a quiet strip — no fill, hairlines above and below, the
// icon in a soft green circle. Desktop: up to 4 in a row split by thin lines; phones: one row that scrolls sideways
// (about 1.5 items show, so it reads as more), ~68 px tall instead of a 2×2 block. Uses the TrustBarBlock type and
// ../shared/icons.
import React from 'react'

import type { TrustBarBlock as Props } from '@/payload-types'

import { BlockIcon } from '../shared/icons'

export const TrustBarBlock: React.FC<Props> = ({ items }) => {
  if (!items?.length) return null
  return (
    <section className="border-y bg-background">
      {/* Focusable, so the phone strip scrolls from a keyboard too */}
      <ul
        aria-label="Переваги магазину"
        className="container flex snap-x snap-mandatory scroll-px-[clamp(1rem,4vw,3rem)] overflow-x-auto scrollbar-none lg:grid lg:grid-cols-4 lg:overflow-visible focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        tabIndex={0}
      >
        {items.map((item) => (
          <li
            className="flex w-max shrink-0 snap-start items-center gap-3 py-3.5 pr-6 lg:w-auto lg:border-l lg:px-6 lg:py-5 lg:first:border-l-0 lg:first:pl-0"
            key={item.id ?? item.title}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <BlockIcon className="size-4.5" name={item.icon} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-heading">{item.title}</p>
              {item.text && (
                <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground max-lg:whitespace-nowrap">
                  {item.text}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
