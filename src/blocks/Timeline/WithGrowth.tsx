// The timeline with a picture under its intro (field «Ілюстрація зліва» = growth): the left column (sticky on
// desktop) shows ./Growth at the stage the buyer has scrolled to, the steps run down the right (./Steps tells how
// many are lit). Phones: the intro, then the picture (a shorter card, sticky under the header — the left column is display: contents
// there so the whole section is its scroll range) with the steps scrolling under it. Client component; the intro comes rendered.
'use client'

import React, { useState } from 'react'

import { Growth } from './Growth'
import { TimelineSteps } from '../lazy'

type Step = { id: string; label: string; title: string; text: string | null }

export function TimelineWithGrowth({ intro, steps }: { intro: React.ReactNode; steps: Step[] }) {
  const [reached, setReached] = useState(steps.length)
  const stage = Math.max(1, reached)
  return (
    <section className="container grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div className="max-lg:contents lg:sticky lg:top-28 lg:grid lg:gap-8 lg:self-start">
        {intro}
        <Growth
          className="max-lg:sticky max-lg:top-[4.75rem] max-lg:z-20"
          label={steps[stage - 1]?.title ?? ''}
          stage={stage}
          total={steps.length}
        />
      </div>
      <TimelineSteps onReached={setReached} steps={steps} />
    </section>
  )
}
