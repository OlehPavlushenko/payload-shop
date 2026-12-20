// Stats block (the theme's stats): intro, then big figures with a label under a thin line — 2 per row on
// phones, 3 in a row from tablets when there are three, all in one row on desktop. Uses ../shared/SectionIntro.
import React from 'react'

import type { StatsBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { tieNumbers } from '@/utilities/tieNumbers'

import { SectionIntro } from '../shared/SectionIntro'

export const StatsBlock: React.FC<Props> = ({ eyebrow, heading, text, items }) => {
  if (!items?.length) return null
  const cols = Math.min(items.length, 4)
  return (
    <section className="container">
      {/* A section heading like the others (the small h3 size read as a caption between big headings) */}
      <SectionIntro className="mb-8 md:mb-10" eyebrow={eyebrow} heading={heading} text={text} />
      <ul
        className={cn(
          'grid grid-cols-2 gap-x-4 gap-y-8 lg:gap-6',
          cols === 3 && 'md:grid-cols-3',
          cols === 4 && 'lg:grid-cols-4',
          cols === 2 && 'lg:grid-cols-2',
        )}
      >
        {items.map((s, i) => (
          <li
            className="grid content-start gap-1 border-t border-[#d3dfcb] pt-4 dark:border-border"
            key={s.id ?? i}
          >
            <p className="font-heading text-[clamp(36px,24px+2.4vw,60px)] leading-[1.1] font-bold tracking-[-0.025em] text-heading">
              {s.value}
            </p>
            <p className="text-sm font-semibold text-balance text-heading">{tieNumbers(s.label)}</p>
            {s.note && <p className="text-xs text-muted-foreground">{s.note}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
