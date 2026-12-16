// Image + text block (the theme's image-text, split): a rounded photo or muted looping video (the photo is
// its poster) on one side — narrow, half or wide — eyebrow, heading, paragraphs and an outline button on the
// other, vertically centered. Phones: the media edge to edge above the text. A drawn picture instead (components/InfoVisual) when «Ілюстрація замість фото» is set. Uses components/Media,
// components/ui/button and ../shared (BackgroundVideo, Paragraphs, SectionIntro).
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { InfoVisual, isInfoVisual } from '@/components/InfoVisual'
import { Media } from '@/components/Media'
import { Button } from '@/components/ui/button'
import type { ImageTextBlock as Props, Media as MediaDoc } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { BackgroundVideo } from '../shared/BackgroundVideo'
import { Paragraphs } from '../shared/Paragraphs'
import { Eyebrow } from '../shared/SectionIntro'
import { Accent } from '@/components/Accent'

// Large phones / small tablets (sm, one column) get a wide photo with page margins instead of a screen-tall square
const ratios: Record<string, string> = {
  '1': 'aspect-square sm:aspect-[16/10] md:aspect-square',
  '4/3': 'aspect-4/3 sm:aspect-[16/10] md:aspect-[4/3]',
  '4/5': 'aspect-4/5 sm:aspect-[16/10] md:aspect-[4/5]',
}
const columns = {
  small: { left: 'md:grid-cols-[2fr_3fr]', right: 'md:grid-cols-[3fr_2fr]', sizes: '40vw' },
  medium: { left: 'md:grid-cols-2', right: 'md:grid-cols-2', sizes: '50vw' },
  large: { left: 'md:grid-cols-[3fr_2fr]', right: 'md:grid-cols-[2fr_3fr]', sizes: '60vw' },
}

const doc = (m: unknown): MediaDoc | null => (m && typeof m === 'object' ? (m as MediaDoc) : null)

export const ImageTextBlock: React.FC<Props> = (props) => {
  const {
    image,
    video,
    imagePosition,
    imageWidth,
    ratio,
    eyebrow,
    heading,
    text,
    buttonLabel,
    buttonUrl,
    visual,
  } = props
  const drawn = isInfoVisual(visual) ? visual : null
  const img = doc(image)
  const vid = doc(video)
  const right = imagePosition === 'right'
  const col = columns[imageWidth ?? 'medium'] ?? columns.medium
  // No photo, video or drawing (not chosen yet): the text alone, not beside an empty column
  const hasMedia = !!(img || vid || drawn)

  return (
    <section className="container">
      <div
        className={cn(
          'grid items-center gap-8 md:gap-12',
          hasMedia && (right ? col.right : col.left),
        )}
      >
        {hasMedia && (
          <div
            className={cn(
              'relative -mx-[clamp(1rem,4vw,3rem)] max-h-[max(400px,82svh)] overflow-hidden bg-muted sm:mx-0 sm:rounded-[var(--radius)]',
              ratios[ratio ?? '1'] ?? ratios['1'],
              right && 'md:order-2',
              // A drawing's labels shrink to 6–7 px on a phone: the text only there
              drawn && 'max-sm:hidden',
            )}
          >
            {drawn ? (
              <InfoVisual
                kind={drawn}
                text={typeof text === 'string' ? text : null}
                title={heading}
              />
            ) : vid?.url ? (
              // The brand's videos carry a coloured strip with the logo along the top (~5% of the frame):
              // zoomed a little from the bottom edge, the strip falls outside the rounded box
              <BackgroundVideo
                className="origin-bottom scale-[1.08]"
                poster={img?.url ?? undefined}
                src={vid.url}
              >
                {img && (
                  <Media
                    fill
                    imgClassName="object-cover"
                    resource={img}
                    size={`(min-width: 768px) ${col.sizes}, 100vw`}
                  />
                )}
              </BackgroundVideo>
            ) : (
              img && (
                <Media
                  fill
                  imgClassName="object-cover"
                  resource={img}
                  size={`(min-width: 768px) ${col.sizes}, 100vw`}
                />
              )
            )}
          </div>
        )}
        <div className="grid max-w-130 justify-items-start gap-4">
          {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
          {heading && (
            <h2 className="sec-title text-heading">
              <Accent text={heading} />
            </h2>
          )}
          <Paragraphs className="space-y-4 text-base leading-6 text-foreground" text={text} />
          {buttonLabel && buttonUrl && (
            <Button
              asChild
              className="border-heading/25 bg-transparent hover:border-heading"
              variant="outline"
            >
              <Link href={buttonUrl}>
                {buttonLabel}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
