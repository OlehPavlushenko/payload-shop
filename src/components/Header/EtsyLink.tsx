// «Ми на Etsy»: the shop's second storefront for buyers abroad, shown by itself when the footer's networks have Etsy —
// a quiet pill at the right end of the desktop menu row (./index.client) and a row in the phone menu's help
// (./MenuParts). Opens in a new tab: the buyer's cart here stays open. Uses the simple-icons mark.
import { ArrowUpRight } from 'lucide-react'
import React from 'react'
import { siEtsy } from 'simple-icons'

import { cn } from '@/utilities/cn'

export function EtsyLink({ href, className }: { href: string; className?: string }) {
  return (
    <a
      className={cn(
        'inline-flex h-9 items-center justify-center gap-2 rounded-full border bg-card px-3.5 text-sm font-semibold whitespace-nowrap text-heading transition-colors hover:border-primary hover:text-primary',
        className,
      )}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      <svg aria-hidden className="size-4 fill-[#F1641E]" viewBox="0 0 24 24">
        <path d={siEtsy.path} />
      </svg>
      Ми на Etsy
      <ArrowUpRight aria-hidden className="size-3.5 opacity-60" />
    </a>
  )
}
