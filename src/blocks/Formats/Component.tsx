// «Формати співпраці» block: cards side by side (1 column on phones, 2 on tablets, up to 4 on desktop) — an icon in
// a soft circle, the title with an optional badge, the text, then «Що потрібно» / «Що отримуєте» under a line;
// one common button below. Uses ../shared (SectionIntro, BlockIcon) and components/ui/button.
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'
import type { FormatsBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { nbsp } from '@/components/Accent'

import { BlockIcon } from '../shared/icons'
import { SectionIntro } from '../shared/SectionIntro'

export function FormatsBlock({ eyebrow, heading, text, cards, buttonLabel, buttonUrl }: Props) {
  if (!cards?.length) return null
  return (
    <section className="container">
      <SectionIntro
        align="center"
        className="mb-8 md:mb-12"
        eyebrow={eyebrow}
        heading={heading}
        text={text}
      />
      <ul
        className={cn(
          'grid gap-4 md:grid-cols-2 lg:gap-5',
          // Each card is a subgrid of 4 rows (icon, title, text, details): the dividers line up across a row
          cards.length >= 4 && 'xl:grid-cols-4',
          cards.length === 3 && 'lg:grid-cols-3',
        )}
      >
        {cards.map((c, i) => (
          <li
            className={cn(
              'relative row-span-4 grid grid-rows-subgrid gap-y-0 rounded-[calc(var(--radius)*1.6)] border bg-card p-5 md:p-6',
              c.badge &&
                'border-primary shadow-[0_18px_40px_-28px_color-mix(in_oklab,var(--brand-ink)_60%,transparent)]',
            )}
            key={c.id ?? i}
          >
            {c.badge && (
              <span className="absolute -top-3 left-5 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">
                {c.badge}
              </span>
            )}
            <span className="grid size-11 place-items-center self-start rounded-full bg-primary/10 text-primary">
              <BlockIcon className="size-5" name={c.icon} />
            </span>
            <h3 className="mt-4 text-lg font-semibold text-heading">{c.title}</h3>
            <p className="mt-2 text-sm leading-6 text-foreground/80">
              {c.text ? nbsp(c.text) : null}
            </p>
            {c.needs || c.gets ? (
              <dl className="mt-5 grid content-start gap-3 border-t pt-4 text-sm leading-5">
                {c.needs && (
                  <div>
                    <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Що потрібно
                    </dt>
                    <dd className="mt-1 text-heading">{nbsp(c.needs)}</dd>
                  </div>
                )}
                {c.gets && (
                  <div>
                    <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Що отримуєте
                    </dt>
                    <dd className="mt-1 font-medium text-primary">{nbsp(c.gets)}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <span />
            )}
          </li>
        ))}
      </ul>
      {buttonLabel && buttonUrl && (
        <div className="mt-8 text-center md:mt-10">
          <Button asChild size="lg">
            <Link href={buttonUrl}>
              {buttonLabel}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </Button>
        </div>
      )}
    </section>
  )
}
