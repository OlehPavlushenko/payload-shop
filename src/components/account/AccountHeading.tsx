// The one heading every cabinet page starts with: the page's h1 and one line saying what is here; an optional slot on
// the right (a count, a link) and an optional «← back» link on phones (`back`; the sections themselves are switched by
// AccountSidebar's switcher card above). Same sizes and spacing on every page. Server-safe; uses next/link, lucide.
import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

type Props = {
  title: string
  text: string
  back?: { href: string; label: string }
  aside?: React.ReactNode
}

export function AccountHeading({ title, text, back, aside }: Props) {
  return (
    <div className="flex flex-col gap-1">
      {back && (
        <Link
          className="-ml-1 mb-1 inline-flex min-h-10 w-fit items-center gap-1 px-1 text-sm text-muted-foreground hover:text-heading lg:hidden"
          href={back.href}
        >
          <ChevronLeft aria-hidden className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="font-heading text-2xl leading-tight font-bold [word-spacing:0.08em] text-heading">
          {title}
        </h1>
        {aside}
      </div>
      <p className="text-sm text-pretty text-muted-foreground">{text}</p>
    </div>
  )
}
