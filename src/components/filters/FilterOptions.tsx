// Filter options drawn as chips, colour swatches or tiles with a lucide icon / brand wordmark (ICONS: «Для чого»,
// «Форма випуску»); used by ./FilterGroups ListGroupView. Uses lucide-react, utilities/sizedImage.
'use client'

import {
  Apple,
  Brain,
  CookingPot,
  Droplet,
  Gift,
  Heart,
  Hourglass,
  Leaf,
  type LucideIcon,
  Moon,
  Package,
  Pill,
  Scale,
  Shield,
  Shirt,
  Smile,
  Sparkles,
  SprayCan,
  Sprout,
  User,
  Wheat,
  Zap,
} from 'lucide-react'
import React from 'react'

import { cn } from '@/utilities/cn'

import { sizedImage } from '@/utilities/sizedImage'

import type { Opt } from './FilterGroups'

export const ICONS: Record<string, LucideIcon> = {
  // Для чого
  immunity: Shield,
  detox: Leaf,
  energy: Zap,
  digestion: Apple,
  weight: Scale,
  calm: Moon,
  brain: Brain,
  heart: Heart,
  men: User,
  skin: Sparkles,
  antiage: Hourglass,
  body: Droplet,
  teeth: Smile,
  cleaning: SprayCan,
  laundry: Shirt,
  kitchen: CookingPot,
  // Форма випуску
  capsules: Pill,
  powder: Package,
  sachets: Package,
  liquid: Droplet,
  cream: Droplet,
  gel: Droplet,
  scrub: Sparkles,
  spray: SprayCan,
  paste: Smile,
  grains: Wheat,
  set: Gift,
  other: Sprout,
}

export function ChipOpt({ o, onToggle }: { o: Opt; onToggle: (v: string) => void }) {
  const off = !o.chosen && o.count === 0
  return (
    <button
      aria-pressed={o.chosen}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors',
        o.chosen
          ? 'border-heading bg-heading text-background'
          : 'bg-card text-heading hover:border-heading',
        off && 'pointer-events-none opacity-40',
      )}
      disabled={off}
      onClick={() => onToggle(o.value)}
      type="button"
    >
      {o.label}
      <span
        className={cn(
          'text-[11px] tabular-nums',
          o.chosen ? 'opacity-70' : 'text-muted-foreground',
        )}
      >
        {o.count}
      </span>
    </button>
  )
}

// A colour as a pill: the colour dot, the name and the count in one line (like the chips); the chosen one dark
export function SwatchOpt({ o, onToggle }: { o: Opt; onToggle: (v: string) => void }) {
  const off = !o.chosen && o.count === 0
  return (
    <button
      aria-pressed={o.chosen}
      className={cn(
        'inline-flex h-9 items-center gap-2 rounded-full border pr-3 pl-1.5 text-[13px] transition-colors',
        o.chosen
          ? 'border-heading bg-heading text-background'
          : 'bg-card text-heading hover:border-heading',
        off && 'pointer-events-none opacity-40',
      )}
      disabled={off}
      onClick={() => onToggle(o.value)}
      type="button"
    >
      <span
        aria-hidden
        className={cn(
          'size-6 shrink-0 rounded-full border',
          o.chosen ? 'border-background/60' : 'border-black/10',
        )}
        style={{ background: o.swatch ?? 'linear-gradient(135deg, #eee 50%, #bbb 50%)' }}
      />
      {o.label}
      <span
        className={cn(
          'text-[11px] tabular-nums',
          o.chosen ? 'opacity-70' : 'text-muted-foreground',
        )}
      >
        {o.count}
      </span>
    </button>
  )
}

/** A one- or two-letter word («і», «й», «та») sticks to the next one, so it never hangs at a line's end. */
const glueShort = (label: string) => label.replace(/(^|\s)(\p{L}{1,2})\s/gu, '$1$2\u00a0')

export function TileOpt({
  o,
  onToggle,
  source,
}: {
  o: Opt
  onToggle: (v: string) => void
  source: string
}) {
  const off = !o.chosen && o.count === 0
  const Icon = ICONS[o.value]
  return (
    <button
      aria-pressed={o.chosen}
      className={cn(
        'relative flex min-h-17 flex-col items-start justify-between gap-2 rounded-[calc(var(--radius)*1.2)] border p-2.5 text-left text-[13px] leading-tight font-medium text-heading transition-colors',
        o.chosen
          ? 'border-primary bg-primary/10 shadow-[inset_0_0_0_1px_var(--color-primary)]'
          : 'bg-card hover:border-primary/60',
        off && 'pointer-events-none opacity-40',
      )}
      disabled={off}
      onClick={() => onToggle(o.value)}
      type="button"
    >
      {o.image ? (
        // A brand logo, its name for screen readers
        <>
          <span className="self-end text-[11px] font-normal text-muted-foreground tabular-nums">
            {o.count}
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={o.label}
            className="h-7 w-full object-contain object-left dark:invert"
            loading="lazy"
            src={sizedImage(o.image, 256)}
          />
        </>
      ) : Icon ? (
        // The count in the corner like the brand tiles (beside the label it took the label's width and wrapped
        // «Контроль ваги»); in the narrow desktop column the label keeps two lines' room, so every row of tiles is
        // one height (the wide sheet fits every label on one line and needs no empty strip)
        <>
          <span className="flex w-full items-start justify-between gap-1">
            <Icon
              aria-hidden
              className={cn('size-4.5', o.chosen ? 'text-primary' : 'text-muted-foreground')}
              strokeWidth={1.8}
            />
            <span className="text-[11px] font-normal text-muted-foreground tabular-nums">
              {o.count}
            </span>
          </span>
          <span className="line-clamp-2 w-full lg:min-h-[2lh]">{glueShort(o.label)}</span>
        </>
      ) : (
        // No icon (a brand without a logo): the name as a wordmark, the count in the corner
        <>
          <span className="self-end text-[11px] font-normal text-muted-foreground tabular-nums">
            {o.count}
          </span>
          <span
            className={cn(
              'text-[12px] leading-tight font-bold tracking-[0.06em] uppercase',
              source === 'brand' ? 'text-heading' : '',
            )}
          >
            {o.label}
          </span>
        </>
      )}
    </button>
  )
}

// ── Yes / no groups and rating ──────────────────────────────────────────────────────────────────────
