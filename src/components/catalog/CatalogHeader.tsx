// The catalogue's compact page header (/shop, /catalog/<slug>, /brands/<slug>, search): breadcrumbs, the h1 (26 px
// on phones, 32 px on desktops) with the product count beside it, the category's short description (two lines, muted)
// and its sub-section chips — on the page background, no band, so the filters and the first products come right
// under it (like Shopify Dawn / Glossier listings). Server component; uses blocks/shared Breadcrumbs and Paragraphs.
import Link from 'next/link'
import React from 'react'

import { Breadcrumbs, type Crumb } from '@/blocks/shared/Breadcrumbs'
import { Paragraphs } from '@/blocks/shared/Paragraphs'
import { cn } from '@/utilities/cn'

type Props = {
  heading: string
  crumbs: Crumb[]
  text?: string | null
  chips?: { label: string; url: string; current?: boolean }[] | null
}

export function CatalogHeader({ heading, crumbs, text, chips }: Props) {
  return (
    <header className="container grid gap-1.5 pt-3 pb-2 md:gap-2 md:pt-7 md:pb-6">
      <Breadcrumbs items={[...crumbs, { label: heading }]} />
      <h1 className="text-[26px] leading-tight text-heading md:mt-1 md:text-[32px]">{heading}</h1>
      {text && (
        <Paragraphs
          className="line-clamp-2 max-w-[720px] text-[15px] leading-6 text-muted-foreground"
          text={text}
        />
      )}
      {!!chips?.length && (
        <nav
          aria-label="Розділи"
          className="-mx-[clamp(1rem,4vw,3rem)] mt-2 overflow-x-auto px-[clamp(1rem,4vw,3rem)] [scrollbar-width:none] lg:mx-0 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden"
        >
          <ul className="flex gap-2 py-1 lg:flex-wrap">
            {chips.map((c) => (
              <li className="shrink-0" key={c.url}>
                <Link
                  aria-current={c.current ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-9 items-center rounded-full border px-4 text-sm whitespace-nowrap transition-colors',
                    c.current
                      ? 'border-heading bg-heading font-medium text-background'
                      : 'border-border bg-card text-heading hover:border-heading',
                  )}
                  href={c.url}
                >
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  )
}
