// The catalogue's page header (/shop, /catalog/<slug>, /brands/<slug>, search) on a soft beige band, so it reads
// apart from the filters and products under it: breadcrumbs, the h1, the category's short description (two lines,
// muted) and its sub-sections as round photos with a name under each (like stories — not pills, so they don't
// blend with the filter chips below); the current one ringed in green. A sub-section without a photo gets its
// initial. Phones: the row scrolls sideways. Server component; uses blocks/shared Breadcrumbs and Paragraphs,
// next/image. `compact` (a landing whose first block is the offer hero, which carries the h1): breadcrumbs only.
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { Breadcrumbs, type Crumb } from '@/blocks/shared/Breadcrumbs'
import { Paragraphs } from '@/blocks/shared/Paragraphs'
import { cn } from '@/utilities/cn'
import { Accent } from '@/components/Accent'

type Props = {
  heading: string
  crumbs: Crumb[]
  text?: string | null
  chips?: { label: string; url: string; current?: boolean; image?: string | null }[] | null
  compact?: boolean
}

export function CatalogHeader({ heading, crumbs, text, chips, compact }: Props) {
  if (compact)
    return (
      <div className="container pt-4 pb-1 md:pt-6">
        <Breadcrumbs items={[...crumbs, { label: heading }]} />
      </div>
    )
  return (
    <header className="bg-secondary">
      <div className="container grid gap-1.5 pt-5 pb-6 md:gap-2 md:pt-8 md:pb-9">
        <Breadcrumbs items={[...crumbs, { label: heading }]} />
        <h1 className="sec-title md:mt-1">
          <Accent text={heading} />
        </h1>
        {text && (
          <Paragraphs
            className="line-clamp-2 max-w-180 text-[15px] leading-6 text-muted-foreground"
            text={text}
          />
        )}
        {!!chips?.length && (
          <nav
            aria-label="Розділи"
            className="-mx-[clamp(1rem,4vw,3rem)] mt-3 overflow-x-auto px-[clamp(1rem,4vw,3rem)] scrollbar-none md:mt-5 lg:mx-0 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden"
          >
            <ul className="flex gap-3 py-1 md:gap-5 lg:flex-wrap">
              {chips.map((c) => (
                <li className="shrink-0" key={c.url}>
                  <Link
                    aria-current={c.current ? 'page' : undefined}
                    className="group flex w-21.5 flex-col items-center gap-2 text-center md:w-24 lg:w-auto lg:max-w-40 lg:min-w-24"
                    href={c.url}
                  >
                    <span
                      className={cn(
                        'relative grid size-16 place-items-center overflow-hidden rounded-full bg-card ring-offset-2 ring-offset-secondary transition-shadow md:size-20',
                        c.current
                          ? 'ring-2 ring-primary'
                          : 'group-hover:ring-2 group-hover:ring-heading/25',
                      )}
                    >
                      {c.image ? (
                        <Image
                          alt=""
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                          fill
                          sizes="80px"
                          src={c.image}
                        />
                      ) : (
                        <span aria-hidden className="text-xl font-semibold text-heading">
                          {c.label.slice(0, 1)}
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        'line-clamp-2 text-[12px] leading-tight text-balance md:text-sm',
                        c.current
                          ? 'font-semibold text-heading'
                          : 'text-foreground group-hover:text-heading',
                      )}
                    >
                      {/* A short word («і», «та», «з»…) stays with the next one, never alone at a line end */}
                      {c.label.replace(/ (і|й|та|з|в|у|на|до) /g, ' $1\u00a0')}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </header>
  )
}
