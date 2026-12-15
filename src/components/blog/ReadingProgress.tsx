// Reading progress of an article: an accent line right under the sticky header (its shown part,
// --header-visible from Header/StickyHeader; the top edge when it hides) on a faint track, that fills as the reader goes through the text (where the middle of the screen is inside #<contentId>). Drawn
// with a transform (no layout work), updated once per frame while scrolling; the progressbar role carries the
// value for screen readers. Hidden (faded out) until the reader is inside the text: at the top of the page the
// header is not stuck yet and the line sat over the announcement strip. Client component.
'use client'

import React, { useEffect, useRef } from 'react'

export function ReadingProgress({ contentId }: { contentId: string }) {
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = document.getElementById(contentId)
    if (!el || !bar.current) return
    let frame = 0
    const update = () => {
      frame = 0
      const r = el.getBoundingClientRect()
      // Where the middle of the screen is inside the text: 0 at its start, 1 at its end (smooth for short and long)
      const p = Math.min(1, Math.max(0, (window.innerHeight / 2 - r.top) / Math.max(1, r.height)))
      if (bar.current) {
        bar.current.style.transform = `scaleX(${p})`
        bar.current.parentElement?.setAttribute('aria-valuenow', String(Math.round(p * 100)))
        bar.current.parentElement?.style.setProperty('opacity', p > 0 ? '1' : '0')
      }
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [contentId])

  return (
    <div
      aria-label="Прочитано"
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={0}
      className="pointer-events-none fixed inset-x-0 top-(--header-visible,0px) z-60 h-1 bg-primary/12 opacity-0 transition-[top,opacity] duration-300 motion-reduce:transition-none"
      role="progressbar"
    >
      <div
        className="h-full origin-left rounded-r-full bg-primary"
        ref={bar}
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  )
}
