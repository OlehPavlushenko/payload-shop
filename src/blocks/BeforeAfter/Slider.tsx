// The «До / після» comparison (client): the «after» photo underneath, the «before» photo on top cut at the divider;
// drag anywhere on the picture (mouse, touch, pen) or focus the round handle and use ← → (Shift for big steps,
// Home / End). The box keeps the photos' proportions from the first render (no layout shift), portrait photos
// no taller than ~80% of the screen; role="slider" with the position in % for screen readers. Uses
// components/Media for the two images.
'use client'

import React, { useCallback, useRef, useState } from 'react'

import { Media } from '@/components/Media'
import type { Media as MediaDoc } from '@/payload-types'

type Props = {
  before: MediaDoc
  after: MediaDoc
  beforeLabel?: string | null
  afterLabel?: string | null
  start?: number | null
}

const clamp = (v: number) => Math.min(100, Math.max(0, v))

export function BeforeAfterSlider({ before, after, beforeLabel, afterLabel, start }: Props) {
  const [pos, setPos] = useState(clamp(start ?? 50))
  const box = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const w = before.width || 4
  const h = before.height || 3
  const ratio = `${w} / ${h}`

  const moveTo = useCallback((clientX: number) => {
    const r = box.current?.getBoundingClientRect()
    if (r && r.width) setPos(clamp(((clientX - r.left) / r.width) * 100))
  }, [])

  return (
    <div
      className="relative w-full touch-pan-y overflow-hidden rounded-[calc(var(--radius)*1.4)] bg-muted select-none"
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        moveTo(e.clientX)
      }}
      onPointerMove={(e) => dragging.current && moveTo(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      ref={box}
      style={{
        aspectRatio: ratio,
        maxWidth: `min(100%, calc(80svh * ${w} / ${h}))`,
        marginInline: 'auto',
      }}
    >
      <Media
        fill
        imgClassName="object-cover pointer-events-none"
        resource={after}
        size="(min-width: 1024px) 900px, 100vw"
      />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <Media
          fill
          imgClassName="object-cover pointer-events-none"
          resource={before}
          size="(min-width: 1024px) 900px, 100vw"
        />
      </div>

      {beforeLabel && (
        <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white">
          {beforeLabel}
        </span>
      )}
      {afterLabel && (
        <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white">
          {afterLabel}
        </span>
      )}

      {/* The divider and its handle */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.15)]"
        style={{ left: `${pos}%` }}
      />
      <button
        aria-label={`Порівняння: ${beforeLabel || 'до'} і ${afterLabel || 'після'}`}
        aria-orientation="horizontal"
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={Math.round(pos)}
        aria-valuetext={`${Math.round(pos)}% — ${beforeLabel || 'до'}`}
        className="absolute top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center rounded-full bg-white text-heading shadow-lg ring-primary outline-none focus-visible:ring-4"
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 2
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setPos((p) => clamp(p - step))
          else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setPos((p) => clamp(p + step))
          else if (e.key === 'Home') setPos(0)
          else if (e.key === 'End') setPos(100)
          else return
          e.preventDefault()
        }}
        role="slider"
        style={{ left: `${pos}%` }}
        type="button"
      >
        <svg
          aria-hidden
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <path d="M9 6l-6 6 6 6M15 6l6 6-6 6" />
        </svg>
      </button>
    </div>
  )
}
