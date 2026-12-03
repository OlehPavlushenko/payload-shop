// «До / після» block: an optional heading, the comparison slider (./Slider) in a reading-width column and a
// caption under it. Skipped when a photo is missing. Server component; types from payload-types.
import React from 'react'

import type { BeforeAfterBlock as Props, Media } from '@/payload-types'

import { BeforeAfterSlider } from './Slider'

const doc = (m: unknown): Media | null => (m && typeof m === 'object' ? (m as Media) : null)

export const BeforeAfterBlock: React.FC<Props> = ({ heading, before, after, beforeLabel, afterLabel, start, caption }) => {
  const b = doc(before)
  const a = doc(after)
  if (!b || !a) return null
  return (
    <div className="container">
      <figure className="mx-auto grid max-w-[900px] gap-4">
        {heading && <h2 className="text-center text-[clamp(1.75rem,1.3rem+1.6vw,2.5rem)] leading-tight text-heading">{heading}</h2>}
        <BeforeAfterSlider after={a} afterLabel={afterLabel} before={b} beforeLabel={beforeLabel} start={start} />
        {caption && <figcaption className="text-center text-sm text-muted-foreground">{caption}</figcaption>}
      </figure>
    </div>
  )
}
