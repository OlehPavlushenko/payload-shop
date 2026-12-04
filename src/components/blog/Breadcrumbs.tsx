// Breadcrumbs of the blog pages like the theme's snippets/breadcrumbs: Головна / … / the current page on one
// line (the current page, not a link, ends in an ellipsis when long; «Головна» as a house icon, components/HomeCrumb), plus their BreadcrumbList JSON-LD.
// Uses next/link and utilities/getURL for the absolute URLs in the structured data.
import Link from 'next/link'
import { HomeCrumb } from '@/components/HomeCrumb'
import React from 'react'

import { cn } from '@/utilities/cn'
import { getServerSideURL } from '@/utilities/getURL'

export type Crumb = { label: string; href?: string }

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  const trail: Crumb[] = [{ label: 'Головна', href: '/' }, ...items]
  const origin = getServerSideURL()
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.label,
      ...(c.href ? { item: `${origin}${c.href}` } : {}),
    })),
  }

  return (
    <nav aria-label="Хлібні крихти" className={className}>
      <ol className="flex items-center gap-1 text-sm leading-5">
        {trail.map((c, i) => {
          const last = i === trail.length - 1
          return (
            <li
              className={cn(
                'overflow-hidden text-ellipsis whitespace-nowrap',
                last ? 'min-w-0 shrink text-heading' : 'max-w-[50%] shrink-0 text-muted-foreground',
              )}
              key={i}
              {...(last ? { 'aria-current': 'page' as const } : {})}
            >
              {i > 0 && (
                <span aria-hidden className="me-1 text-muted-foreground/60">
                  /
                </span>
              )}
              {i === 0 && !last ? (
                <HomeCrumb />
              ) : c.href && !last ? (
                <Link className="hover:text-primary" href={c.href}>
                  {c.label}
                </Link>
              ) : (
                c.label
              )}
            </li>
          )
        })}
      </ol>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        type="application/ld+json"
      />
    </nav>
  )
}
