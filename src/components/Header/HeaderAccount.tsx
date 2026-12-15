// Header links beside the cart, in the cart button's language (icon + word, so it reads without hovering):
// «♡ Обране» with the saved count, and the cabinet — «Увійти» when signed out (/login), «Кабінет» when signed in
// (/account). From 1280 px with their words; narrower — icons only (the count as a small badge); on phones only
// the cabinet (the saved list is in the menu). Ghost style (no fill) so the filled «Кошик» stays the main button.
// The count appears after mount (the list lives in this browser) in reserved space. Uses the Auth provider,
// components/Wishlist, utilities/useBrowser, lucide icons.
'use client'

import { Heart, UserRound } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { useWishlist } from '@/components/Wishlist'
import { useAuth } from '@/providers/Auth'
import { cn } from '@/utilities/cn'
import { useMounted } from '@/utilities/useBrowser'

const item =
  'relative inline-flex h-11 shrink-0 items-center gap-2 rounded-(--radius) px-2.5 text-sm font-semibold text-heading transition-colors hover:bg-muted hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none xl:px-3'

export function HeaderAccount() {
  const { user, status } = useAuth()
  const saved = useWishlist().length
  const mounted = useMounted()
  const count = mounted ? saved : 0
  const signedIn = status === 'loggedIn' && !!user

  return (
    <>
      <Link
        aria-label={count ? `Обране, товарів: ${count}` : 'Обране'}
        className={cn(item, 'max-md:hidden')}
        href={signedIn ? '/account/wishlist' : '/wishlist'}
      >
        <Heart className="size-5" strokeWidth={1.75} />
        <span className="hidden xl:inline">Обране</span>
        {/* The count: a badge on the icon when the word is hidden, a quiet number after the word */}
        <span
          aria-hidden
          className={cn(
            'flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground tabular-nums transition-opacity',
            'max-xl:absolute max-xl:-top-0.5 max-xl:-right-0.5 xl:bg-muted xl:text-heading',
            count ? 'opacity-100' : 'opacity-0',
          )}
        >
          {count || 0}
        </span>
      </Link>
      <Link
        aria-label={signedIn ? 'Мій кабінет' : 'Увійти в кабінет'}
        className={item}
        href={signedIn ? '/account' : '/login'}
      >
        <span className="relative">
          <UserRound className="size-5" strokeWidth={1.75} />
          {/* Signed in: a small green dot on the icon */}
          {signedIn && (
            <span
              aria-hidden
              className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-primary ring-2 ring-background"
            />
          )}
        </span>
        <span className="hidden xl:inline">{signedIn ? 'Кабінет' : 'Увійти'}</span>
      </Link>
    </>
  )
}
