'use client'
// Table of contents of an article like the theme's <ly-article-toc>: the h2/h3 headings (built on the server
// from the Lexical text, so it renders without waiting for JS), the section being read marked
// (aria-current, a green bar), smooth scroll to a heading. From 1200px a sticky list beside the text; below
// that a bar fixed at the bottom of the screen while the text is in view (it takes no room in the page),
// naming the current section, its bottom edge filling with the reading progress; it opens the list above it
// (Esc, a click outside or picking a section close it). Uses React only; headings come from utilities/blog.
import React, { useEffect, useRef, useState } from 'react'

import type { TocHeading } from '@/utilities/blog'
import { cn } from '@/utilities/cn'

type Props = { headings: TocHeading[]; contentId: string }

export function ArticleToc({ headings, contentId }: Props) {
  const [current, setCurrent] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [visible, setVisible] = useState(false)
  const [open, setOpen] = useState(false)
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const content = document.getElementById(contentId)
    if (!content) return
    const els = headings.map((h) => document.getElementById(h.id)).filter(Boolean) as HTMLElement[]
    let frame = 0
    const measure = () => {
      frame = 0
      const rect = content.getBoundingClientRect()
      const vh = window.innerHeight
      const total = rect.height - vh * 0.5
      setProgress(Math.min(1, Math.max(0, (vh * 0.5 - rect.top) / Math.max(total, 1))))
      setVisible(rect.top < vh * 0.6 && rect.bottom > vh * 0.4)
      // Once the text is being read, the first section counts as current until a later heading passes
      let id: string | null = rect.top < vh * 0.3 ? (els[0]?.id ?? null) : null
      for (const el of els) if (el.getBoundingClientRect().top < vh * 0.3) id = el.id
      setCurrent(id)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [headings, contentId])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onClick = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick)
    }
  }, [open])

  const go = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    e.preventDefault()
    setOpen(false)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    history.replaceState(null, '', `#${id}`)
  }

  const list = (big: boolean) => (
    <ol className="grid border-l border-border">
      {headings.map((h) => (
        <li key={h.id}>
          <a
            aria-current={current === h.id ? 'location' : undefined}
            className={cn(
              '-ml-px block border-l-2 border-transparent text-muted-foreground transition-colors hover:text-heading',
              big ? 'py-2 text-base' : 'py-1 text-sm leading-5',
              h.level === 3 ? 'pl-6' : 'pl-3',
              current === h.id && 'border-primary text-heading',
            )}
            href={`#${h.id}`}
            onClick={(e) => go(e, h.id)}
          >
            {h.text}
          </a>
        </li>
      ))}
    </ol>
  )

  const currentText = headings.find((h) => h.id === current)?.text ?? headings[0]?.text

  return (
    <>
      {/* Wide screens: the list itself, sticky beside the text */}
      <div className="hidden min-[1200px]:grid min-[1200px]:gap-2">
        <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">
          На цій сторінці
        </p>
        {list(false)}
      </div>

      {/* Narrow screens: a bar at the bottom of the screen that opens the list above it */}
      <div
        data-floating-bottom
        className={cn(
          'fixed inset-x-[clamp(1rem,4vw,3rem)] bottom-3 z-40 transition-[opacity,translate] duration-300 min-[1200px]:hidden',
          visible || open
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-[calc(100%+1.5rem)] opacity-0',
        )}
        inert={!(visible || open)}
        ref={barRef}
      >
        <div
          className={cn(
            'absolute inset-x-0 bottom-[calc(100%+0.5rem)] grid max-h-[60dvh] gap-2 overflow-y-auto rounded-[var(--radius)] border bg-background p-4 shadow-lg transition-[opacity,translate] duration-200',
            open ? 'visible translate-y-0 opacity-100' : 'invisible translate-y-2 opacity-0',
          )}
          id={`${contentId}-toc`}
        >
          <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">
            На цій сторінці
          </p>
          {list(true)}
        </div>
        <button
          aria-controls={`${contentId}-toc`}
          aria-expanded={open}
          className="flex min-h-13 w-full items-center justify-between gap-3 rounded-[var(--radius)] border bg-background bg-no-repeat px-4 py-2 text-left shadow-lg"
          onClick={() => setOpen((o) => !o)}
          style={{
            backgroundImage: 'linear-gradient(var(--primary), var(--primary))',
            backgroundPosition: 'left bottom',
            backgroundSize: `${progress * 100}% 3px`,
          }}
          type="button"
        >
          <span className="grid min-w-0">
            <span className="text-xs text-muted-foreground">На цій сторінці</span>
            <span className="truncate text-sm font-semibold text-heading">{currentText}</span>
          </span>
          <svg
            aria-hidden
            className={cn(
              'size-4 shrink-0 transition-transform duration-300',
              !open && 'rotate-180',
            )}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </>
  )
}
