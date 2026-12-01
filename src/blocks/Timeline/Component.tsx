// Timeline block (the theme's timeline): steps on a line with a ringed dot each (the last one filled) — down
// the left side on phones, across from desktop; an ordered list. Uses ../shared/SectionIntro.
import React from 'react'

import type { TimelineBlock as Props } from '@/payload-types'

import { SectionIntro } from '../shared/SectionIntro'

export const TimelineBlock: React.FC<Props> = ({ eyebrow, heading, steps }) => {
  if (!steps?.length) return null
  return (
    <section className="container">
      <SectionIntro className="mb-8" eyebrow={eyebrow} heading={heading} size="h3" />
      <ol
        className="relative grid gap-8 pl-8 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-0.5 before:bg-[#d3dfcb] lg:grid-cols-[repeat(var(--steps),minmax(0,1fr))] lg:gap-6 lg:pt-8 lg:pl-0 lg:before:top-[7px] lg:before:right-0 lg:before:bottom-auto lg:before:left-0 lg:before:h-0.5 lg:before:w-auto dark:before:bg-border"
        style={{ '--steps': steps.length } as React.CSSProperties}
      >
        {steps.map((s, i) => (
          <li className="relative grid content-start gap-1.5" key={s.id ?? i}>
            <span
              aria-hidden
              className={`absolute top-0.5 -left-8 size-4 rounded-full border-[3px] border-primary lg:-top-8 lg:left-0 ${
                i === steps.length - 1 ? 'bg-primary' : 'bg-secondary'
              }`}
            />
            {s.year && <p className="text-sm font-semibold text-primary">{s.year}</p>}
            <h3 className="text-lg leading-7 text-heading">{s.title}</h3>
            {s.text && <p className="text-sm text-muted-foreground">{s.text}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}
