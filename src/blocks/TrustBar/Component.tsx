// Trust bar block: a full-width soft green band with short promises (icon, title, text), 2 columns on phones
// and up to 4 in a row on desktop. Uses the TrustBarBlock type and ../shared/icons.
import React from 'react'

import type { TrustBarBlock as Props } from '@/payload-types'

import { BlockIcon } from '../shared/icons'

export const TrustBarBlock: React.FC<Props> = ({ items }) => {
  if (!items?.length) return null
  return (
    <section className="mt-6 bg-secondary md:mt-4">
      <ul className="container grid grid-cols-2 gap-x-4 gap-y-5 py-6 md:py-8 lg:grid-cols-4 lg:gap-8">
        {items.map((item) => (
          <li className="flex items-start gap-3" key={item.id ?? item.title}>
            <BlockIcon className="mt-0.5 size-5 shrink-0 text-heading" name={item.icon} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-heading">{item.title}</p>
              {item.text && <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{item.text}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
