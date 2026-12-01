// Heart toggle that saves a product to the wishlist (./store, localStorage) — for product cards and the product
// page. aria-pressed shows the state; the heart fills in green when saved. A toast confirms: «Додано в обране»
// with «Переглянути» (→ /wishlist), or «Прибрано з обраного» with «Скасувати». Same size in both states, so
// nothing moves. Uses sonner (toasts), next/navigation and lucide-react.
//
//   <WishlistButton product={{ id: p.id, slug: p.slug, title: p.title, image: url }} />            // round, on a photo
//   <WishlistButton product={…} variant="outline" showLabel className="h-12" />                    // beside «У кошик»
'use client'

import { Heart } from 'lucide-react'
import { useRouter } from 'next/navigation'
import React from 'react'
import { toast } from 'sonner'

import { cn } from '@/utilities/cn'

import { toggleWishlist, useWishlist, type WishlistItem } from './store'

export type WishlistButtonProps = {
  product: WishlistItem
  /** 'icon': a 36 px white circle for card photos; 'outline': a bordered 44 px square (or pill with a label). */
  variant?: 'icon' | 'outline'
  /** Show «В обране» / «В обраному» next to the heart (outline variant). */
  showLabel?: boolean
  className?: string
}

export function WishlistButton({
  product,
  variant = 'icon',
  showLabel = false,
  className,
}: WishlistButtonProps) {
  const router = useRouter()
  const saved = useWishlist().some((i) => String(i.id) === String(product.id))

  function onClick(e: React.MouseEvent) {
    // Cards wrap the photo in a link: the heart must not open the product.
    e.preventDefault()
    e.stopPropagation()
    const added = toggleWishlist(product)
    if (added) {
      toast.success('Додано в обране', {
        description: product.title,
        action: { label: 'Переглянути', onClick: () => router.push('/wishlist') },
      })
    } else {
      toast('Прибрано з обраного', {
        description: product.title,
        action: { label: 'Скасувати', onClick: () => toggleWishlist(product) },
      })
    }
  }

  const label = saved ? 'Прибрати з обраного' : 'Додати в обране'
  return (
    <button
      aria-label={
        showLabel ? undefined : `${label}: ${product.title ?? ''}`.trim().replace(/:$/, '')
      }
      aria-pressed={saved}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 text-heading transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
        variant === 'icon' && 'size-9 rounded-full bg-card/95 shadow-sm hover:text-primary',
        variant === 'outline' &&
          cn(
            'h-11 rounded-[var(--radius)] border bg-card hover:border-primary hover:text-primary',
            showLabel ? 'px-4 text-sm font-medium' : 'w-11',
          ),
        saved && 'text-primary',
        className,
      )}
      onClick={onClick}
      title={label}
      type="button"
    >
      <Heart
        aria-hidden
        className={cn('size-[18px] transition-transform active:scale-90', saved && 'fill-current')}
        strokeWidth={1.8}
      />
      {showLabel && (
        // Both texts share one grid cell, so the button keeps the width of the longer one.
        <span className="grid">
          <span className={cn('[grid-area:1/1]', saved && 'invisible')}>В обране</span>
          <span className={cn('[grid-area:1/1]', !saved && 'invisible')}>В обраному</span>
        </span>
      )}
    </button>
  )
}
