// The «growth» picture beside a timeline: one scene in four states that follow the step the buyer has scrolled
// to — grains (1), a grain sprouting with roots and leaves (2), the sprout kept under a protective seal (3), the
// ready pouch with a spoon of powder (4). A timeline with more or fewer steps maps onto the four states. Layers
// cross-fade and grow (transform / opacity only, no layout change; reduced motion: no transition).
// Under it (phones: over its top edge, the empty sky) «Етап N з M · title» and progress dots in reserved space.
// Drawn in SVG with the theme's colours; decorative (the steps carry the text). Server-safe; rendered by ./WithGrowth.
import React from 'react'

import { cn } from '@/utilities/cn'

const fade =
  'transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'

export function Growth({
  className,
  stage,
  total,
  label,
}: {
  className?: string
  stage: number
  total: number
  label: string
}) {
  // Which of the four drawings fits this step
  const s = Math.min(4, Math.max(1, Math.ceil((stage / Math.max(1, total)) * 4)))
  const on = (n: number | number[]) => (Array.isArray(n) ? n.includes(s) : s === n)
  const layer = (n: number | number[]) => cn(fade, on(n) ? 'opacity-100' : 'opacity-0')

  return (
    <figure className={cn('relative grid gap-3', className)}>
      <div className="relative aspect-[16/9] overflow-hidden lg:aspect-[4/3] rounded-[calc(var(--radius)*1.6)] bg-[radial-gradient(90%_80%_at_70%_15%,color-mix(in_oklab,var(--primary)_16%,transparent),transparent_65%),linear-gradient(170deg,#f3f1e8,#e4e9d8)] shadow-[0_1.5rem_3rem_-2rem_rgb(31_51_32/0.45)]">
        <svg
          aria-hidden
          className="absolute inset-0 size-full"
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 400 300"
        >
          {/* Soil */}
          <path
            d="M0 236 C 80 226, 150 242, 220 232 S 340 226, 400 236 L400 300 L0 300 Z"
            fill="#d8c9a8"
          />
          <path
            d="M0 250 C 90 242, 170 256, 260 246 S 360 244, 400 250 L400 300 L0 300 Z"
            fill="#c9b68f"
          />

          {/* 1 — grains */}
          <g
            className={layer(1)}
            style={{ transformOrigin: '200px 230px', transform: on(1) ? 'none' : 'scale(0.9)' }}
          >
            {[
              [150, 222, -20],
              [178, 228, 15],
              [205, 220, -8],
              [232, 227, 25],
              [258, 221, -15],
              [190, 210, 10],
              [222, 208, -25],
              [165, 208, 30],
            ].map(([x, y, r], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
                <ellipse fill="#c99a52" rx="13" ry="8" />
                <path d="M-9 0 Q0 -3 9 0" fill="none" stroke="#a87a35" strokeWidth="1.4" />
              </g>
            ))}
          </g>

          {/* 2–3 — the sprout */}
          <g
            className={layer([2, 3])}
            style={{
              transformOrigin: '200px 236px',
              transform: on([2, 3]) ? 'none' : 'scale(0.6)',
            }}
          >
            {/* Roots */}
            <path
              d="M200 240 C 196 256, 186 262, 178 272 M200 240 C 204 258, 214 264, 224 276 M200 242 C 200 258, 198 270, 200 284"
              fill="none"
              stroke="#b49a6a"
              strokeLinecap="round"
              strokeWidth="2.5"
            />
            {/* The grain */}
            <ellipse cx="200" cy="236" fill="#c99a52" rx="22" ry="13" />
            <path d="M184 236 Q200 230 216 236" fill="none" stroke="#a87a35" strokeWidth="2" />
            {/* Stem and leaves */}
            <path
              d="M200 226 C 198 196, 204 168, 200 132"
              fill="none"
              style={{ stroke: 'var(--brand)' }}
              strokeLinecap="round"
              strokeWidth="5"
            />
            <path
              d="M200 170 C 176 160, 160 140, 162 118 C 186 122, 200 144, 200 170 Z"
              fill="#5f9e52"
            />
            <path
              d="M200 150 C 226 140, 244 118, 240 96 C 214 102, 200 126, 200 150 Z"
              style={{ fill: 'var(--brand)' }}
            />
            <path
              d="M200 170 C 184 156, 172 138, 166 124"
              fill="none"
              stroke="#3d7436"
              strokeWidth="1.5"
            />
            <path
              d="M200 150 C 214 136, 228 118, 236 104"
              fill="none"
              style={{ stroke: 'var(--brand-ink)' }}
              strokeWidth="1.5"
            />
          </g>

          {/* 3 — the protective seal around it */}
          <g
            className={layer(3)}
            style={{ transformOrigin: '200px 170px', transform: on(3) ? 'none' : 'scale(1.15)' }}
          >
            <path
              d="M200 52 L276 82 L276 160 C 276 214, 238 244, 200 258 C 162 244, 124 214, 124 160 L124 82 Z"
              fill="color-mix(in oklab, var(--primary) 8%, transparent)"
              stroke="var(--primary)"
              strokeDasharray="6 6"
              strokeWidth="2.5"
            />
            <g transform="translate(262 70)">
              <circle fill="var(--primary)" r="18" />
              <path
                d="M-8 0 L-2 6 L9 -6"
                fill="none"
                stroke="#fff"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3.5"
              />
            </g>
          </g>

          {/* 4 — the pouch and a spoon of powder */}
          <g
            className={layer(4)}
            style={{
              transformOrigin: '200px 236px',
              transform: on(4) ? 'none' : 'translateY(16px)',
            }}
          >
            <path
              d="M152 74 L248 74 L256 236 L144 236 Z"
              fill="#fbfaf5"
              stroke="#d9d3c2"
              strokeWidth="2"
            />
            <rect fill="#e9e4d6" height="10" rx="2" width="96" x="152" y="74" />
            <rect style={{ fill: 'var(--brand)' }} height="84" rx="6" width="80" x="160" y="118" />
            <path
              d="M176 186 C 176 160, 196 150, 200 136 C 204 150, 224 160, 224 186 Z"
              style={{ fill: 'color-mix(in oklab, var(--brand) 55%, white)' }}
              opacity="0.9"
            />
            <path d="M200 186 L200 146" style={{ stroke: 'var(--brand-ink)' }} strokeWidth="2" />
            <rect fill="#fff" height="6" opacity="0.8" rx="3" width="52" x="174" y="128" />
            {/* Spoon */}
            <g transform="translate(300 222) rotate(-18)">
              <rect fill="#b8915a" height="8" rx="4" width="70" x="-10" y="-4" />
              <ellipse cx="-22" cy="0" fill="#c9a26a" rx="22" ry="13" />
              <ellipse cx="-22" cy="-4" fill="#e8d9a8" rx="17" ry="8" />
            </g>
          </g>
        </svg>
      </div>
      <figcaption className="flex min-h-6 items-center justify-between gap-3 text-sm max-lg:absolute max-lg:inset-x-3 max-lg:top-3 max-lg:rounded-full max-lg:bg-card/90 max-lg:px-3 max-lg:py-1.5 max-lg:shadow-sm max-lg:backdrop-blur">
        <span className="truncate text-muted-foreground">
          Етап {Math.min(stage, total)} з {total} ·{' '}
          <span className="font-semibold text-heading">{label}</span>
        </span>
        <span aria-hidden className="flex shrink-0 gap-1.5">
          {Array.from({ length: total }, (_, i) => (
            <span
              className={cn(
                'h-1.5 rounded-full transition-[width,background-color] duration-300',
                i < stage ? 'w-5 bg-primary' : 'w-1.5 bg-border',
              )}
              key={i}
            />
          ))}
        </span>
      </figcaption>
    </figure>
  )
}
