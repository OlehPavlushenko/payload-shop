// Timeline block (the theme's timeline, «Як це працює»): on desktop the intro on the left (sticky while the steps
// scroll by) and the steps down the right; on phones the intro over the steps. Each step has a numbered circle on a
// vertical line (./Steps: the line fills as the page scrolls and lights the steps it has reached). An ordered list.
// With «Ілюстрація зліва» = growth the sticky column also shows ./Growth following the reached step (./WithGrowth).
// Uses ../shared/SectionIntro.
import React from 'react'

import type { TimelineBlock as Props } from '@/payload-types'

import { SectionIntro } from '../shared/SectionIntro'
import { TimelineSteps } from './Steps'
import { TimelineWithGrowth } from './WithGrowth'

export const TimelineBlock: React.FC<Props> = ({ eyebrow, heading, steps, visual }) => {
  if (!steps?.length) return null
  const items = steps.map((s, i) => ({
    id: s.id ?? String(i),
    label: s.year || String(i + 1).padStart(2, '0'),
    title: s.title,
    text: s.text ?? null,
  }))
  const intro = <SectionIntro eyebrow={eyebrow} heading={heading} />
  if (visual === 'growth') return <TimelineWithGrowth intro={intro} steps={items} />
  return (
    <section className="container grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div className="lg:sticky lg:top-28 lg:self-start">{intro}</div>
      <TimelineSteps steps={items} />
    </section>
  )
}
