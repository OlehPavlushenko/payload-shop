// Page header block (the theme's page-header): a light-green band with breadcrumbs, the page's h1, a muted
// intro and optional chip links. Also used by the shop page and the CMS page route (PageHeaderBand).
// Uses ../shared/Breadcrumbs and ../shared/Paragraphs.
import Link from 'next/link'
import React from 'react'

import type { PageHeaderBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { Breadcrumbs, type Crumb } from '../shared/Breadcrumbs'
import { Paragraphs } from '../shared/Paragraphs'
import { Accent } from '@/components/Accent'

type BandProps = {
  heading: string
  text?: string | null
  /** Crumbs between «Головна» and the current page; null hides the breadcrumbs. */
  crumbs?: Crumb[] | null
  chips?: { label: string; url: string; current?: boolean }[] | null
  children?: React.ReactNode
}

export function PageHeaderBand({ heading, text, crumbs = [], chips, children }: BandProps) {
  return (
    <section className="bg-secondary">
      <div className="container grid gap-3 py-12 lg:py-16">
        {crumbs && (
          <div className="mb-2">
            <Breadcrumbs items={[...crumbs, { label: heading }]} />
          </div>
        )}
        <h1 className="text-[36px] leading-[1.1] text-heading min-[1050px]:text-5xl">
          <Accent text={heading} />
        </h1>
        {text && (
          <Paragraphs
            className="max-w-160 space-y-3 text-lg leading-7 text-pretty text-muted-foreground"
            text={text}
          />
        )}
        {!!chips?.length && (
          <nav
            aria-label="Розділи"
            className="-mx-[clamp(1rem,4vw,3rem)] mt-3 overflow-x-auto px-[clamp(1rem,4vw,3rem)] lg:mx-0 lg:overflow-visible lg:px-0"
          >
            <ul className="flex gap-2 py-1 lg:flex-wrap">
              {chips.map((c) => (
                <li className="shrink-0" key={c.url}>
                  <Link
                    aria-current={c.current ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors',
                      c.current
                        ? 'border-heading bg-heading text-white dark:text-background'
                        : 'border-[#d3dfcb] bg-background/70 text-heading hover:border-heading hover:bg-background dark:border-border',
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
        {children}
      </div>
    </section>
  )
}

export const PageHeaderBlock: React.FC<Props & { pageTitle?: string }> = ({
  heading,
  text,
  breadcrumbs,
  chips,
  pageTitle,
}) => (
  <PageHeaderBand
    chips={chips?.map((c) => ({ label: c.label, url: c.url }))}
    crumbs={breadcrumbs === false ? null : []}
    heading={heading || pageTitle || ''}
    text={text}
  />
)
