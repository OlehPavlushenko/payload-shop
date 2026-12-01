// Image + features block («Чому варто обрати нас»): eyebrow, heading and text, icon features in two columns
// and an outline button on one side, a tall rounded photo on the other (left or right; under the text on
// phones). Uses components/Media, components/ui/button and ../shared/icons.
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import { Button } from '@/components/ui/button'
import type { ImageFeaturesBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { BlockIcon } from '../shared/icons'

export const ImageFeaturesBlock: React.FC<Props> = (props) => {
  const { eyebrow, heading, text, image, imagePosition, features, buttonLabel, buttonUrl } = props
  const hasImage = image && typeof image === 'object'

  return (
    <section className="container py-10 md:py-16">
      <div className={cn('grid items-center gap-8 lg:gap-14', hasImage && 'lg:grid-cols-2')}>
        <div className={cn(imagePosition === 'left' && 'lg:order-2')}>
          {eyebrow && (
            <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">{eyebrow}</p>
          )}
          {heading && <h2 className="text-3xl leading-tight text-heading md:text-[36px]">{heading}</h2>}
          {text && <p className="mt-4 text-foreground md:text-[17px]">{text}</p>}

          {!!features?.length && (
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-7">
              {features.map((f, i) => (
                <li className="flex gap-4 sm:block" key={f.id ?? i}>
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground sm:size-14">
                    <BlockIcon className="size-5" name={f.icon} />
                  </span>
                  <div className="sm:mt-4">
                    <h3 className="font-sans text-base font-semibold tracking-normal text-heading md:text-[17px]">
                      {f.title}
                    </h3>
                    {f.text && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.text}</p>}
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
              'relative aspect-[4/3] overflow-hidden rounded-[var(--radius)] bg-secondary sm:aspect-[3/2] lg:aspect-[7/8]',
              imagePosition === 'left' && 'lg:order-1',
            )}
          >
            <Media fill imgClassName="object-cover" resource={image} size="(min-width: 1024px) 45vw, 100vw" />
          </div>
        )}
      </div>
    </section>
  )
}
