// Image + features block («Чому варто обрати нас»): eyebrow, heading and text, icon features in two columns
// and an outline button on one side, a tall rounded photo on the other (left or right; under the text on
// phones); a drawn picture instead of the photo when «Ілюстрація замість фото» is set (components/InfoVisual).
// Uses components/Media, components/ui/button and ../shared/icons.
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { InfoVisual, isInfoVisual } from '@/components/InfoVisual'
import { Media } from '@/components/Media'
import { Button } from '@/components/ui/button'
import type { ImageFeaturesBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { BlockIcon } from '../shared/icons'
import { Eyebrow } from '../shared/SectionIntro'
import { Accent, nbsp } from '@/components/Accent'

export const ImageFeaturesBlock: React.FC<Props> = (props) => {
  const { eyebrow, heading, text, image, imagePosition, features, buttonLabel, buttonUrl, visual } =
    props
  const drawn = isInfoVisual(visual) ? visual : null
  const hasImage = drawn || (image && typeof image === 'object')

  return (
    <section className="container">
      {/* Desktop: the photo is as tall as the text beside it (at least 420 px), not a tall fixed 7:8 box that
          outgrew the screen */}
      <div
        className={cn(
          'grid items-center gap-8 lg:items-stretch lg:gap-14',
          hasImage && 'lg:grid-cols-2',
        )}
      >
        <div className={cn('lg:self-center lg:py-4', imagePosition === 'left' && 'lg:order-2')}>
          {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
          {heading && (
            <h2 className="sec-title text-heading">
              <Accent text={heading} />
            </h2>
          )}
          {text && <p className="mt-4 text-foreground">{nbsp(text)}</p>}

          {!!features?.length && (
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-7">
              {features.map((f, i) => (
                <li className="flex gap-4 sm:block" key={f.id ?? i}>
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground sm:size-14">
                    <BlockIcon className="size-5" name={f.icon} />
                  </span>
                  <div className="sm:mt-4">
                    <h3 className="font-sans text-base font-semibold tracking-normal text-heading md:text-[17px]">
                      {nbsp(f.title)}
                    </h3>
                    {f.text && (
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {nbsp(f.text)}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {buttonLabel && buttonUrl && (
            <Button asChild className="mt-8" variant="outline">
              <Link href={buttonUrl}>
                {buttonLabel}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
        </div>

        {hasImage && (
          <div
            className={cn(
              'relative aspect-4/3 overflow-hidden rounded-(--radius) bg-secondary sm:aspect-[3/2] lg:aspect-auto lg:min-h-[420px]',
              imagePosition === 'left' && 'lg:order-1',
              // A drawing (InfoVisual) on a phone shrank its labels to 6–7 px: unreadable, so phones show the text only
              drawn && 'max-sm:hidden',
            )}
          >
            {drawn ? (
              <InfoVisual
                kind={drawn}
                text={typeof text === 'string' ? text : null}
                title={heading}
              />
            ) : (
              <Media
                fill
                imgClassName="object-cover"
                resource={image ?? undefined}
                size="(min-width: 1024px) 45vw, 100vw"
              />
            )}
          </div>
        )}
      </div>
    </section>
  )
}
