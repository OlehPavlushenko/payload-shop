// A square picture next to a menu link (mega menu and the phone drawer): a category photo cropped to fill, a brand
// logo shown whole on white; an empty soft square when there is none, so every row keeps the same height.
// Plain <img> with a fixed box (no layout shift), lazy. Types from lib/menuThumbs.server.
import React from 'react'

import type { MenuThumb } from '@/lib/menuThumbs.server'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

export function Thumb({ thumb, size }: { thumb?: MenuThumb; size: number }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative shrink-0 overflow-hidden rounded-[calc(var(--radius)*0.7)]',
        thumb?.contain ? 'border bg-white' : 'bg-muted',
      )}
      style={{ width: size, height: size }}
    >
      {thumb && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className={cn(
            'absolute inset-0 size-full',
            thumb.contain ? 'object-contain p-1.5' : 'object-cover',
          )}
          decoding="async"
          loading="lazy"
          src={sizedImage(thumb.src, size > 64 ? 256 : 128)}
        />
      )}
    </span>
  )
}
