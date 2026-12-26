// The switch between set builders on /bundle/<slug>: underlined tabs with their short names, in one row that scrolls on
// phones. The current tab is brought into view when the page opens, and the row fades out at the right edge while the
// end padding keeps the last tab readable. Used by app/(app)/bundle/[slug]/page.
'use client'

import Link from 'next/link'
import React, { useEffect, useRef } from 'react'

import { cn } from '@/utilities/cn'

export type SetTab = { label: string; url: string; current: boolean }

export function SetTabs({ tabs }: { tabs: SetTab[] }) {
  const row = useRef<HTMLElement>(null)
  const current = tabs.find((t) => t.current)?.url
  useEffect(() => {
    const nav = row.current
    const tab = nav?.querySelector<HTMLElement>('[aria-current]')
    if (!nav || !tab) return
    // Only the row moves, never the page (scrollIntoView would)
    const a = nav.getBoundingClientRect()
    const b = tab.getBoundingClientRect()
    nav.scrollLeft += b.left - a.left - (a.width - b.width) / 2
  }, [current])
  return (
    <nav
      aria-label="Інші набори"
      className="-mx-[clamp(1rem,4vw,3rem)] mt-2 overflow-x-auto mask-[linear-gradient(to_left,transparent,#000_2rem)] scrollbar-none"
      ref={row}
    >
      <ul className="flex w-max gap-6 pr-10 pl-[clamp(1rem,4vw,3rem)]">
        {tabs.map((c) => (
          <li className="shrink-0" key={c.url}>
            <Link
              aria-current={c.current ? 'page' : undefined}
              className={cn(
                'block border-b-2 pt-1 pb-3 text-[15px] font-medium whitespace-nowrap transition-colors',
                c.current
                  ? 'border-heading text-heading'
                  : 'border-transparent text-muted-foreground hover:text-heading',
              )}
              href={c.url}
            >
              {c.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
