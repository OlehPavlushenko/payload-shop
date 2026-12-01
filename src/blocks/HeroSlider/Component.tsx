// Hero slider block (server part): keeps only slides with an image and hands them to the client slider.
// Uses the generated HeroSliderBlock type; the slider itself is ./Component.client.tsx.
import React from 'react'

import type { HeroSliderBlock as Props, Media } from '@/payload-types'

import { HeroSliderClient, type Slide } from './Component.client'

const media = (m: unknown): Media | null => (m && typeof m === 'object' && (m as Media).url ? (m as Media) : null)

export const HeroSliderBlock: React.FC<Props> = ({ slides, autoplay }) => {
  const ready: Slide[] = (slides ?? []).flatMap((s) => {
    const image = media(s.image)
    if (!image) return []
    return [
      {
        id: s.id ?? image.url!,
        image: { url: image.url!, alt: image.alt ?? '' },
        mobileImage: media(s.mobileImage) ? { url: media(s.mobileImage)!.url!, alt: '' } : null,
        eyebrow: s.eyebrow ?? null,
        heading: s.heading,
        text: s.text ?? null,
        buttonLabel: s.buttonLabel ?? null,
        buttonUrl: s.buttonUrl ?? null,
      },
    ]
  })
  if (!ready.length) return null

  return (
    <section className="container pt-4 pb-2 md:pt-5">
      <HeroSliderClient autoplay={autoplay ?? 6} slides={ready} />
    </section>
  )
}
