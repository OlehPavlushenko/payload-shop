// The spin wheel's gift button on the left edge (./SpinWheel shows it while the panel is closed): slides in, a «1»
// until first opened, a gentle wiggle every ~9 s, «Крутнути колесо» on hover; after a win a chip with the prize that
// reopens the result. Reduced motion: no slide, no wiggle.
'use client'

import { Gift } from 'lucide-react'
import React, { useEffect, useRef } from 'react'

import { cn } from '@/utilities/cn'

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
  // Slides in from the edge, then a small wiggle every ~9 s (not while hovered, not for reduced motion)
  useEffect(() => {
    if (still()) return
    box.current?.animate([{ transform: 'translateX(-120%)' }, { transform: 'none' }], {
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
    <div className="group/l fixed top-[58%] left-0 z-40 flex items-center lg:top-1/2" ref={box}>
      <button
        aria-label={prize ? `Ваш приз ${prize.label}: показати код` : 'Крутнути колесо фортуни'}
        className={cn(
          'relative flex items-center gap-2 text-white shadow-[0_10px_26px_-8px_rgb(188_71_73/0.65)] transition-[padding,filter] hover:brightness-110',
          prize
            ? 'h-11 rounded-r-full bg-[#1c2a1d] pr-3.5 pl-3 text-sm font-semibold ring-2 ring-[#e2b33d]/70 sm:h-12 sm:pr-4'
            : 'size-12 justify-center rounded-r-full bg-gradient-to-br from-[#e07a3a] to-[#bc4749] lg:size-14',
        )}
        onClick={onOpen}
        ref={ref}
        type="button"
      >
        <span className="grid place-items-center" ref={icon}>
          <Gift className={prize ? 'size-5 text-[#e2b33d]' : 'size-6 lg:size-7'} strokeWidth={2} />
        </span>
        {prize && (
          <span className="leading-tight">
            <span className="max-sm:sr-only">Ваш код </span>
            <span className="text-[#e2b33d]">{prize.label}</span>
          </span>
        )}
        {badge && !prize && (
          <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-[#1c2a1d] text-[11px] font-bold ring-2 ring-white">
            1
          </span>
        )}
      </button>
      {/* What it is, on hover / focus (desktop) */}
      {!prize && (
        <span className="pointer-events-none ml-2 hidden -translate-x-1 rounded-full bg-[#1c2a1d] px-3 py-1.5 text-sm font-medium whitespace-nowrap text-white opacity-0 shadow-lg transition-[opacity,translate] duration-200 group-focus-within/l:translate-x-0 group-focus-within/l:opacity-100 group-hover/l:translate-x-0 group-hover/l:opacity-100 [@media(hover:hover)]:block">
          Крутнути колесо
        </span>
      )}
    </div>
  )
})
