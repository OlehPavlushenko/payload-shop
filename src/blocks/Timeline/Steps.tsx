// The steps of ./Component on a vertical line: a numbered circle per step («01» or the step's own year / number),
// the title and the text. As the list scrolls past the middle of the screen the line fills (green over the grey
// track) and each step it reaches lights up: a filled circle with a soft halo, full-colour text; steps ahead stay
// muted. Without JS, or with reduced motion, every step is shown lit and the line full. Tells the parent how many
// are lit (onReached, for ./Growth). Client component.
'use client'

import React, { useEffect, useRef, useState } from 'react'

import { cn } from '@/utilities/cn'
import { useMediaQuery } from '@/utilities/useBrowser'

type Step = { id: string; label: string; title: string; text: string | null }

/** `onReached`: how many steps are lit (the picture beside follows it); steps.length before measuring. */
export function TimelineSteps({
  steps,
  onReached,
}: {
  steps: Step[]
  onReached?: (n: number) => void
}) {
  const list = useRef<HTMLOListElement>(null)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  // -1: not measured yet (server, no JS) → everything lit
  const [progress, setProgress] = useState(-1)
  const [reached, setReached] = useState(steps.length)
  // The track ends at the last circle's centre: how far that is above the list's bottom (px)
  const [tail, setTail] = useState(20)

  useEffect(() => {
    const ol = list.current
    if (!ol) return
    let frame = 0
    const measure = () => {
      frame = 0
      const mark = window.innerHeight * 0.55
      const dots = [...ol.querySelectorAll<HTMLElement>('[data-dot]')]
      const first = dots[0]?.getBoundingClientRect()
      const last = dots[dots.length - 1]?.getBoundingClientRect()
      if (!first || !last) return
      const start = first.top + first.height / 2
      const end = last.top + last.height / 2
      setTail(Math.max(0, ol.getBoundingClientRect().bottom - end))
      if (reduced) return
      setProgress(Math.min(1, Math.max(0, (mark - start) / Math.max(1, end - start))))
      setReached(dots.filter((d) => d.getBoundingClientRect().top + 20 <= mark).length)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    frame = requestAnimationFrame(measure)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [reduced, steps.length])

  useEffect(() => {
    onReached?.(progress >= 0 && !reduced ? reached : steps.length)
  }, [reached, progress, reduced, steps.length, onReached])

  const live = progress >= 0 && !reduced
  const fill = live ? progress : 1

  return (
    <ol className="relative grid gap-10 md:gap-14" ref={list}>
      {/* The track and its fill run between the first and the last circle's centres */}
      <span
        aria-hidden
        className="absolute top-5 left-5 w-px -translate-x-1/2 bg-border"
        style={{ bottom: tail }}
      >
        <span
          className="absolute inset-x-0 top-0 origin-top bg-primary transition-transform duration-150 ease-out"
          style={{ height: '100%', transform: `scaleY(${fill})` }}
        />
      </span>
      {steps.map((s, i) => {
        const lit = !live || i < reached
        const current = live && i === reached - 1
        return (
          <li
            className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 md:gap-x-6"
            key={s.id}
          >
            <span
              aria-hidden
              className={cn(
                'relative z-10 grid size-10 place-items-center rounded-full border text-[13px] font-semibold tabular-nums transition-[background-color,color,border-color,box-shadow] duration-300',
                lit
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground',
                current && 'shadow-[0_0_0_6px_color-mix(in_oklab,var(--primary)_16%,transparent)]',
              )}
              data-dot
            >
              {s.label}
            </span>
            <div
              className={cn(
                'grid content-start gap-2 pt-1.5 transition-opacity duration-300',
                lit ? 'opacity-100' : 'opacity-45',
              )}
            >
              <h3 className="text-lg leading-7 font-semibold text-heading md:text-xl">{s.title}</h3>
              {s.text && (
                <p className="max-w-[56ch] text-[15px] leading-relaxed text-muted-foreground">
                  {s.text}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
