// «Впізнаєте себе?» block (server): the section intro and the tappable statements (./SelfCheckClient).
// Uses ../shared/SectionIntro.
import React from 'react'

import type { SelfCheckBlock as Props } from '@/payload-types'

import { SectionIntro } from '../shared/SectionIntro'
import { SelfCheckClient } from '../lazy'

export function SelfCheckBlock({
  eyebrow,
  heading,
  text,
  items,
  idle,
  result,
  buttonLabel,
  buttonUrl,
}: Props) {
  if (!items?.length) return null
  return (
    <section className="container">
      <SectionIntro
        align="center"
        className="mb-8 md:mb-10"
        eyebrow={eyebrow}
        heading={heading}
        text={text}
      />
      <SelfCheckClient
        button={buttonLabel && buttonUrl ? { label: buttonLabel, url: buttonUrl } : null}
        idle={idle ?? ''}
        items={items.map((i) => i.text)}
        result={result ?? ''}
      />
    </section>
  )
}
