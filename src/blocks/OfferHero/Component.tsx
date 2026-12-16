// Offer hero block: the first screen of a landing. Desktop: one rounded card — the text on a beige panel
// (eyebrow, big heading, text, ticked points, two buttons, a small note) and the photo filling the other half with
// a round green badge («−30%» · «партнерська ціна») on it. Phones: the photo on top (4:3), the text under it.
// `asH1`: the heading is the page's h1 (a category page that opens with this block). Uses components/Media,
// components/ui/button, ../shared (Paragraphs, Eyebrow) and lucide icons.
import { ArrowRight, Check } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import { Button } from '@/components/ui/button'
import type { Media as MediaDoc, OfferHeroBlock as Props } from '@/payload-types'

import { Paragraphs } from '../shared/Paragraphs'
import { Eyebrow } from '../shared/SectionIntro'
import { Accent } from '@/components/Accent'

export function OfferHeroBlock({
  image,
  eyebrow,
  heading,
  text,
  points,
  badgeValue,
  badgeLabel,
  primaryLabel,
  primaryUrl,
  secondaryLabel,
  secondaryUrl,
  note,
  asH1,
}: Props & { asH1?: boolean }) {
  const img = image && typeof image === 'object' ? (image as MediaDoc) : null
  const Heading = asH1 ? 'h1' : 'h2'
  return (
    <section className="container">
      <div className="grid overflow-hidden rounded-[calc(var(--radius)*2.4)] bg-secondary lg:grid-cols-2">
        {img && (
          <div className="relative aspect-4/3 lg:order-2 lg:aspect-auto lg:min-h-[560px]">
            <Media
              fill
              imgClassName="object-cover"
              priority
              resource={img}
              size="(min-width: 1024px) 50vw, 100vw"
            />
            {badgeValue && (
              <span className="absolute top-4 right-4 grid size-24 -rotate-6 place-content-center rounded-full bg-primary text-center text-primary-foreground shadow-[0_12px_30px_-12px_rgb(28_42_29/0.55)] md:top-6 md:right-6 md:size-32">
                <span className="text-2xl leading-none font-bold tracking-tight md:text-[34px]">
                  {badgeValue}
                </span>
                {badgeLabel && (
                  <span className="mx-auto mt-1 max-w-[80%] text-[11px] leading-tight font-medium md:text-xs">
                    {badgeLabel}
                  </span>
                )}
              </span>
            )}
          </div>
        )}
        <div className="flex flex-col justify-center gap-5 p-6 md:p-10 lg:order-1 lg:p-14 xl:p-16">
          {eyebrow && <Eyebrow className="text-primary">{eyebrow}</Eyebrow>}
          <Heading className="text-[clamp(2rem,1.3rem+2.6vw,3.5rem)] leading-[1.04] font-semibold tracking-[-0.03em] text-balance text-heading">
            <Accent text={heading} />
          </Heading>
          {text && (
            <Paragraphs
              className="max-w-[52ch] space-y-3 text-base leading-7 text-foreground/80 md:text-[17px]"
              text={text}
            />
          )}
          {!!points?.length && (
            <ul className="grid gap-2.5">
              {points.map((p) => (
                <li
                  className="flex items-start gap-3 text-[15px] leading-6 text-heading"
                  key={p.id ?? p.text}
                >
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Check aria-hidden className="size-3" strokeWidth={3} />
                  </span>
                  {p.text}
                </li>
              ))}
            </ul>
          )}
          {(primaryLabel || secondaryLabel) && (
            <div className="mt-1 flex flex-wrap gap-3" data-floating-avoid="">
              {primaryLabel && primaryUrl && (
                <Button asChild className="max-sm:flex-1" size="lg">
                  <Link href={primaryUrl}>
                    {primaryLabel}
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              )}
              {secondaryLabel && secondaryUrl && (
                <Button asChild className="max-sm:flex-1" size="lg" variant="outline">
                  <Link href={secondaryUrl}>{secondaryLabel}</Link>
                </Button>
              )}
            </div>
          )}
          {note && <p className="text-[13px] leading-5 text-muted-foreground">{note}</p>}
        </div>
      </div>
    </section>
  )
}
