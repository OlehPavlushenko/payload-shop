// Phones and tablets: a bar fixed at the bottom of the checkout — «Разом <sum>» and «Оформити», which brings the
// totals and the order button (#co-submit in ./SummaryColumn) into view, so the buyer never hunts for the end of a
// long form. Shown after the first ~240 px of scrolling; hidden while that button is on screen, while a field is focused (the keyboard is up) and while the
// order is being sent; slides (transform only, nothing below moves). Marked data-floating-bottom so the corner
// buttons rise above it (utilities/useFloatingLift). The button wears --cta like the order button it leads to
// (./orderCta). Uses formatUAH and the theme's button radius.
'use client'

import { ArrowDown } from 'lucide-react'
import React, { useEffect, useState } from 'react'

import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'

type Props = { total: number; label: string; hidden?: boolean }

export function MobilePayBar({ total, label, hidden }: Props) {
  const [buttonSeen, setButtonSeen] = useState(true)
  const [typing, setTyping] = useState(false)
  // Not on the first screen: it comes once the buyer scrolls into the form
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 240)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  useEffect(() => {
    const el = document.getElementById('co-submit')
    if (!el) return
    // Shown while the order button is below the screen (not once the buyer is past it)
    const io = new IntersectionObserver(
      ([e]) => setButtonSeen(e.isIntersecting || e.boundingClientRect.top < 0),
      { threshold: 0.2 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const field = (t: EventTarget | null) =>
      !!(t as HTMLElement | null)?.closest?.(
        'input:not([type="checkbox"]):not([type="radio"]), textarea, select',
      )
    const onIn = (e: FocusEvent) => setTyping(field(e.target))
    const onOut = () => setTyping(false)
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [])

  const show = scrolled && !buttonSeen && !typing && !hidden

  return (
    <div
      aria-hidden={!show || undefined}
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_-12px_rgb(0_0_0/0.25)] backdrop-blur transition-transform duration-300 lg:hidden',
        show ? 'translate-y-0' : 'pointer-events-none translate-y-full',
      )}
      data-floating-bottom={show ? '' : undefined}
    >
      <div className="container flex items-center justify-between gap-4">
        <p className="flex flex-col leading-tight">
          <span className="text-xs text-muted-foreground">{label}</span>
          <b className="font-heading text-lg font-bold whitespace-nowrap text-heading tabular-nums">
            {formatUAH(total)}
          </b>
        </p>
        <button
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[var(--btn-radius)] bg-(--cta) px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[color-mix(in_oklab,var(--cta)_90%,black)]"
          onClick={() => {
            const el = document.getElementById('co-submit')
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            el?.focus({ preventScroll: true })
          }}
          tabIndex={show ? 0 : -1}
          type="button"
        >
          Оформити
          <ArrowDown aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  )
}
