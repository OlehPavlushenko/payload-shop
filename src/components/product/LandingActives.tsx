// «Що всередині» ingredient cards of the product landing (the theme's .bh-actives): numbered cards («01»)
// with the name and its text (several paragraphs → a dotted list), cut at about six lines (by height with a fade:
// line-clamp does not cut a list) with «Читати далі»
// per card; the first 6 cards (3 on phones), then «Показати ще 6 (залишилось N)» (3 on phones) opens one more
// batch per press, «Згорнути» at the end folds back to the start.
// «Читати далі» is shown for texts long enough to be cut and only hidden (space kept) after mount when
// the text fits, so nothing jumps. Client component (state, measuring); uses lib cn only.
'use client'

import React, { useEffect, useRef, useState } from 'react'

import { cn } from '@/utilities/cn'

export type Active = { name: string; text?: string | null; id?: string | null }

const FIRST = 6
const FIRST_PHONE = 3
/** About six lines of a ~320px card: shorter texts are never cut. */
const MAY_CLAMP = 220

function ActiveCard({ active, n }: { active: Active; n: number }) {
  const points = (active.text ?? '')
    .split(/\n+/)
    .map((t) => t.trim())
    .filter(Boolean)
  const mayClamp = (active.text ?? '').length > MAY_CLAMP || points.length > 5
  const bodyRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [fits, setFits] = useState(false)

  useEffect(() => {
    const el = bodyRef.current
    if (!el || !mayClamp) return
    const measure = () => {
      if (!open) setFits(el.scrollHeight <= el.clientHeight + 2)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [mayClamp, open])

  return (
    <article className="flex min-w-0 flex-[1_1_300px] flex-col gap-2 rounded-[18px] border border-border bg-background p-6 pb-6.5">
      <span aria-hidden className="text-xs font-extrabold tracking-[0.08em] text-sale">
        {String(n).padStart(2, '0')}
      </span>
      <h4 className="font-sans text-[17px] leading-[1.3] font-semibold tracking-normal text-heading">
        {active.name}
      </h4>
      <div
        className={cn(
          'text-sm leading-relaxed text-muted-foreground',
          !open && mayClamp && 'max-h-[9.75em] overflow-hidden',
          !open && mayClamp && !fits && 'mask-[linear-gradient(to_bottom,#000_60%,transparent)]',
        )}
        ref={bodyRef}
      >
        {points.length > 1 ? (
          <ul className="grid gap-1.5">
            {points.map((p, i) => (
              <li
                className="relative pl-4 before:absolute before:top-[0.6em] before:left-0 before:size-1.5 before:rounded-full before:bg-primary"
                key={i}
              >
                {p}
              </li>
            ))}
          </ul>
        ) : (
          <p>{points[0]}</p>
        )}
      </div>
      {mayClamp && (
        <button
          aria-expanded={open}
          className={cn(
            'self-start rounded-sm text-sm font-semibold text-primary outline-none hover:text-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50',
            fits && !open && 'invisible',
          )}
          onClick={() => setOpen((o) => !o)}
          tabIndex={fits && !open ? -1 : undefined}
          type="button"
        >
          {open ? 'Згорнути' : 'Читати далі'}
        </button>
      )}
    </article>
  )
}

export function LandingActives({ actives }: { actives: Active[] }) {
  // How many extra batches are open: desktop shows FIRST more per press, phones FIRST_PHONE more
  const [more, setMore] = useState(0)
  const top = useRef<HTMLDivElement>(null)
  const n = actives.length
  const deskShown = FIRST * (more + 1)
  const phoneShown = FIRST_PHONE * (more + 1)
  const deskLeft = Math.max(0, n - deskShown)
  const phoneLeft = Math.max(0, n - phoneShown)
  const label = (left: number, step: number) =>
    left > 0
      ? `Показати ще ${Math.min(step, left)} (залишилось ${left})`
      : more > 0
        ? 'Згорнути'
        : null
  const desk = label(deskLeft, FIRST)
  const phone = label(phoneLeft, FIRST_PHONE)

  const press = () => {
    const left = window.matchMedia('(max-width: 767px)').matches ? phoneLeft : deskLeft
    if (left > 0) return setMore((m) => m + 1)
    setMore(0)
    // Folded back: bring the section's start into view if it went above the screen
    const el = top.current
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="flex scroll-mt-24 flex-col" ref={top}>
      <div className="flex flex-wrap items-start gap-4">
        {actives.map((a, i) => (
          <div
            className={cn(
              'contents',
              i >= deskShown && 'md:hidden',
              i >= phoneShown && 'max-md:hidden',
            )}
            key={a.id ?? i}
          >
            <ActiveCard active={a} n={i + 1} />
          </div>
        ))}
      </div>
      {(desk || phone) && (
        <button
          aria-expanded={deskLeft === 0}
          className={cn(
            'mx-auto mt-4 rounded-full border border-border px-6 py-3 font-semibold text-heading outline-none transition-colors hover:border-heading focus-visible:ring-[3px] focus-visible:ring-ring/50',
            !desk && 'md:hidden',
            !phone && 'max-md:hidden',
          )}
          onClick={press}
          type="button"
        >
          <span className="max-md:hidden">{desk}</span>
          <span className="md:hidden">{phone}</span>
        </button>
      )}
    </div>
  )
}
