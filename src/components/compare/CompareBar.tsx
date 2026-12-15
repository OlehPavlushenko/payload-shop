// The floating «Порівняти (N)» pill (client, in the root layout): shows while 1–4 products are picked — their tiny
// photos, the link to /compare and «×» to clear. Bottom centre (the corners hold the gift and contact buttons, and a
// left pill covered the catalogue filters); lifted above the product page's buy bar on phones;
// hidden on /compare itself and in the checkout; while the cookie banner is open it rises above it (a transform,
// no layout work). Uses next/navigation and lucide-react.
'use client'

import { ArrowRightLeft, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { cn } from '@/utilities/cn'

import { clearCompare, compareHref, useCompare } from './store'
import { sizedImage } from '@/utilities/sizedImage'

export function CompareBar() {
  const items = useCompare()
  const path = usePathname()
  // The cookie banner sits in the same corner: stand above it while it's open
  const [lift, setLift] = useState(0)
  useEffect(() => {
    const measure = () => {
      const banner = document.querySelector<HTMLElement>('[data-section=cookie-banner]')
      setLift(banner ? Math.max(0, window.innerHeight - banner.getBoundingClientRect().top) : 0)
    }
    measure()
    const watch = new MutationObserver(measure)
    watch.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', measure)
    return () => {
      watch.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])
  if (!items.length || path.startsWith('/compare') || path.startsWith('/checkout')) return null
  const product = path.startsWith('/products/')

  return (
    <div
      className={cn(
        'fixed inset-x-0 z-40 mx-auto flex w-fit items-center gap-2 rounded-full border bg-card py-1.5 pr-1.5 pl-2 shadow-[0_12px_32px_-12px_rgb(20_40_20/0.35)]',
        product ? 'bottom-22 md:bottom-5' : 'bottom-5',
      )}
      role="region"
      style={lift ? { transform: `translateY(-${lift}px)` } : undefined}
      data-floating-bottom
      aria-label="Порівняння товарів"
    >
      <span className="flex -space-x-2">
        {items.map((i) =>
          i.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt=""
              className="size-8 rounded-full border-2 border-card object-cover"
              key={i.id}
              src={sizedImage(i.image, 64)}
            />
          ) : (
            <span className="size-8 rounded-full border-2 border-card bg-muted" key={i.id} />
          ),
        )}
      </span>
      <Link
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
        href={compareHref(items)}
      >
        <ArrowRightLeft aria-hidden className="size-4" />
        Порівняти ({items.length})
      </Link>
      <button
        aria-label="Очистити порівняння"
        className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-heading"
        onClick={clearCompare}
        type="button"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}
