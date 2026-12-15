// Heart toggle that saves a product to the wishlist (./store, localStorage) — for product cards and the product
// page. aria-pressed shows the state; the heart fills in green when saved. A toast confirms, like BioHarmony's: a dark green pill at the bottom
// centre with the photo — «Додано в обране · Переглянути» (→ /wishlist) or «Прибрано з обраного · Повернути». Same size in both states, so
// nothing moves. Uses sonner (toasts), next/image, next/navigation and lucide-react.
//
//   <WishlistButton product={{ id: p.id, slug: p.slug, title: p.title, image: url }} />            // round, on a photo
//   <WishlistButton product={…} variant="outline" showLabel className="h-12" />                    // beside «У кошик»
'use client'

import { Heart } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import React from 'react'
import { toast } from '@/lib/toast'

import { track } from '@/lib/analytics'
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
    if (added) track('wishlist', Number(product.id))
    // BioHarmony's «saved» toast: a dark green pill at the bottom centre with the photo and one link
    toast.custom(
      (id) => (
        <div className="flex items-center gap-3 rounded-xl bg-[#3f6a3a] py-2 pr-4 pl-2 text-sm text-white shadow-[0_10px_30px_rgb(0_0_0/0.25)]">
          <span className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-white/90">
            {product.image && (
              <Image alt="" className="object-cover" fill sizes="36px" src={product.image} />
            )}
          </span>
          <span>{added ? 'Додано в обране' : 'Прибрано з обраного'}</span>
          <button
            className="ml-3 font-semibold underline underline-offset-4 hover:no-underline"
            onClick={() => {
              toast.dismiss(id)
              if (added) router.push('/wishlist')
              else toggleWishlist(product)
            }}
            type="button"
          >
            {added ? 'Переглянути' : 'Повернути'}
          </button>
        </div>
      ),
      { position: 'bottom-center', duration: 3500 },
    )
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
            'h-11 rounded-(--btn-radius) border bg-card hover:border-primary hover:text-primary',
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
        className={cn('size-4.5 transition-transform active:scale-90', saved && 'fill-current')}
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
