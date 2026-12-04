// Timeline block (the theme's timeline, «Як це працює»): on desktop the intro on the left (sticky while the steps
// scroll by) and the steps down the right; on phones the intro over the steps. Each step has a numbered circle on a
// vertical line (./Steps: the line fills as the page scrolls and lights the steps it has reached). An ordered list.
// Uses ../shared/SectionIntro.
import React from 'react'

import type { TimelineBlock as Props } from '@/payload-types'

import { SectionIntro } from '../shared/SectionIntro'
import { TimelineSteps } from './Steps'

export const TimelineBlock: React.FC<Props> = ({ eyebrow, heading, steps }) => {
  if (!steps?.length) return null
  return (
    <section className="container grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <SectionIntro eyebrow={eyebrow} heading={heading} />
      </div>
      <TimelineSteps
        steps={steps.map((s, i) => ({
          id: s.id ?? String(i),
          label: s.year || String(i + 1).padStart(2, '0'),
          title: s.title,
          text: s.text ?? null,
        }))}
      />
    </section>
  )
}
