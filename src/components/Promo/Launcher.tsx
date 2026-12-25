// The spin wheel's gift button (./SpinWheel shows it while the panel is closed): a round button in the bottom-left
// corner, the contact button's pair (a tab on the left edge covered the first letters of text), lifted above bottom
// bars like it (utilities/useFloatingLift) and hidden under the cookie banner. Slides in, a «1» until first opened, a gentle wiggle every ~9 s, «Крутнути колесо» on
// hover; after a win a chip with the prize that reopens the result. Reduced motion: no slide, no wiggle.
'use client'

import { Gift } from 'lucide-react'
import { usePathname } from 'next/navigation'
import React, { useEffect, useRef } from 'react'

import { cn } from '@/utilities/cn'
import { useFloatingLift } from '@/utilities/useFloatingLift'

import { still, type WheelResult as Result } from './wheelMedia'

type LauncherProps = {
  badge: boolean
  prize: Result | null
  onOpen: () => void
}

export const Launcher = React.forwardRef<HTMLButtonElement, LauncherProps>(function Launcher(
  { badge, prize, onOpen },
  ref,
) {
  const box = useRef<HTMLDivElement>(null)
  const icon = useRef<HTMLSpanElement>(null)
  const path = usePathname()
  const { lift, cookieOpen, atEnd } = useFloatingLift(box, 'left', path)
  // Slides in from the edge, then a small wiggle every ~9 s (not while hovered, not for reduced motion)
  useEffect(() => {
    if (still()) return
    box.current?.animate([{ translate: '-120% 0' }, { translate: '0 0' }], {
      duration: 500,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    })
    if (prize) return
    const t = window.setInterval(() => {
      if (box.current?.matches(':hover, :focus-within')) return
      icon.current?.animate(
        [
          { rotate: '0deg' },
          { rotate: '-16deg' },
          { rotate: '13deg' },
          { rotate: '-9deg' },
          { rotate: '5deg' },
          { rotate: '0deg' },
        ],
        { duration: 800, easing: 'ease-in-out' },
      )
    }, 9000)
    return () => window.clearInterval(t)
  }, [prize])

  return (
    // z-40: above the page and the sticky header (z-30), under the drawers and dialogs with their dim (z-50)
    <div
      className={cn(
        // Only the button takes clicks: the wrapper also holds the (invisible until hover) label beside it
        'group/l pointer-events-none fixed z-40 flex items-center transition-[transform,opacity] duration-300 motion-reduce:transition-none',
        // Phones and tablets at the page end: out of the footer's way
        atEnd && 'opacity-0 [&_button]:pointer-events-none',
        'bottom-[max(16px,env(safe-area-inset-bottom,0px))] left-[max(16px,env(safe-area-inset-left,0px))]',
        cookieOpen && 'hidden',
      )}
      ref={box}
      style={lift ? { transform: `translateY(-${Math.max(0, lift - 16 + 12)}px)` } : undefined}
    >
      <button
        aria-label={prize ? `Ваш код ${prize.label}: показати` : 'Крутнути колесо фортуни'}
        className={cn(
          'pointer-events-auto relative flex items-center gap-2 text-white shadow-[0_10px_26px_-8px_color-mix(in_srgb,var(--promo-to)_65%,transparent)] transition-[padding,filter] hover:brightness-110',
          prize
            ? 'promo-pill h-12 rounded-full bg-(--ink) pr-4 pl-3.5 text-sm font-semibold ring-2 ring-(--promo-gold)/70 lg:h-14'
            : 'size-12 justify-center rounded-full bg-gradient-to-br from-(--promo-from) to-(--promo-to) lg:size-14',
        )}
        onClick={onOpen}
        ref={ref}
        type="button"
      >
        <span className="grid place-items-center" ref={icon}>
          <Gift
            className={prize ? 'size-5 text-(--promo-gold)' : 'size-6 lg:size-7'}
            strokeWidth={2}
          />
        </span>
        {prize && (
          <span className="leading-tight">
            <span className="max-sm:sr-only">Ваш код </span>
            <span className="text-(--promo-gold)">{prize.label}</span>
          </span>
        )}
        {badge && !prize && (
          // Drawn, not text: a screen reader hears the button's name only
          <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-(--ink) text-[11px] font-bold ring-2 ring-white before:content-['1']" />
        )}
      </button>
      {/* What it is, on hover / focus (desktop) */}
      {!prize && (
        <span
          aria-hidden
          className="pointer-events-none ml-2 hidden -translate-x-1 rounded-full bg-(--ink) px-3 py-1.5 text-sm font-medium whitespace-nowrap text-white opacity-0 shadow-lg transition-[opacity,translate] duration-200 group-focus-within/l:translate-x-0 group-focus-within/l:opacity-100 group-hover/l:translate-x-0 group-hover/l:opacity-100 [@media(hover:hover)]:block"
        >
          Крутнути колесо
        </span>
      )}
    </div>
  )
})
