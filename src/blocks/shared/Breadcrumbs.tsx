// Breadcrumbs of the theme's page header: «Головна / … / current», the current page as plain text with
// aria-current; «Головна» as a house icon (components/HomeCrumb). Uses next/link.
import Link from 'next/link'
import { HomeCrumb } from '@/components/HomeCrumb'
import React from 'react'

export type Crumb = { label: string; href?: string | null }

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const all: Crumb[] = [{ label: 'Головна', href: '/' }, ...items]
  return (
    <nav aria-label="Хлібні крихти" className="text-[13px] leading-5 text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1.5">
        {all.map((c, i) => {
          const last = i === all.length - 1
          return (
            <li className="flex items-center gap-1.5" key={i}>
              {i === 0 && !last ? (
                <HomeCrumb className="hover:text-heading" />
              ) : last || !c.href ? (
                <span aria-current={last ? 'page' : undefined} className="text-heading">
                  {c.label}
                </span>
              ) : (
                <Link className="hover:text-heading" href={c.href}>
                  {c.label}
                </Link>
              )}
              {!last && <span aria-hidden>/</span>}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
