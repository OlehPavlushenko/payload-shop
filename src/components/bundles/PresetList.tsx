// «Почати з готового» in the bundle builder: the builder's ready sets as cards (up to 5 photos, «N товарів · −X%»,
// the gift mark, the price after the discount or «Обрано ✓»); a tap puts that set in the panel.
// Uses lib/bundles (bundlePercent, bundleDiscount), lib/currency formatUAH, utilities/sizedImage.
'use client'

import { Gift } from 'lucide-react'
import React from 'react'

import { bundleDiscount, bundlePercent, type BundleDef, type BundleItem } from '@/lib/bundles'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import { items, type BundlePresetView, type BundleProduct } from './bundleView'

export function PresetList({
  presets,
  def,
  byId,
  presetItems,
  isPicked,
  onPick,
}: {
  presets: BundlePresetView[]
  def: BundleDef
  byId: Map<number, BundleProduct>
  presetItems: (ids: number[]) => BundleItem[]
  isPicked: (list: BundleItem[]) => boolean
  onPick: (list: BundleItem[]) => void
}) {
  const top = def.tiers[def.tiers.length - 1]
  return (
    <section aria-label="Готові набори" className="grid gap-2.5">
      <h2 className="text-base font-semibold text-heading">Почати з готового</h2>
      <ul
        className={cn(
          '-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:grid sm:overflow-visible sm:px-0',
          presets.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2',
        )}
      >
        {presets.map((s) => {
          const list = presetItems(s.products)
          const on = list.length > 0 && isPicked(list)
          const sum = list.reduce((t, i) => {
            const p = byId.get(i.product)
            return t + (p?.variants.find((v) => v.id === i.variant)?.price ?? p?.price ?? 0)
          }, 0)
          const pct = bundlePercent(def.tiers, list.length)
          // The full-set gift's 1 ₴ too, so the card and the panel show the same sum
          const withGift = def.gift && list.length >= top.count ? 100 : 0
          return (
            <li className="w-[min(78vw,280px)] shrink-0 snap-start sm:w-auto" key={s.title}>
              <button
                aria-pressed={on}
                className={cn(
                  'grid h-full w-full gap-2 rounded-lg border bg-card p-3 text-left transition-colors',
                  on ? 'border-primary ring-1 ring-primary' : 'hover:border-heading/40',
                )}
                onClick={() => onPick(list)}
                type="button"
              >
                {/* Five equal slots in every card (photos line up across the row, up to 40 px); more than 5 → 4 + «+N» */}
                <span className="grid min-w-0 grid-cols-[repeat(5,minmax(0,2.5rem))] gap-1">
                  {list.slice(0, list.length > 5 ? 4 : 5).map((i, k) => {
                    const p = byId.get(i.product)
                    const img = p?.variants.find((v) => v.id === i.variant)?.image ?? p?.image
                    return img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt=""
                        className="aspect-square w-full max-w-10 rounded-[calc(var(--radius)*0.6)] bg-muted object-cover"
                        key={k}
                        src={sizedImage(img, 96)}
                      />
                    ) : (
                      <span
                        className="aspect-square w-full max-w-10 rounded-[calc(var(--radius)*0.6)] bg-muted"
                        key={k}
                      />
                    )
                  })}
                  {list.length > 5 && (
                    <span className="grid aspect-square w-full max-w-10 place-items-center rounded-[calc(var(--radius)*0.6)] bg-muted text-xs font-semibold text-heading tabular-nums">
                      +{list.length - 4}
                    </span>
                  )}
                </span>
                <b className="line-clamp-1 text-sm text-heading">{s.title}</b>
                <span className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                  <span className="whitespace-nowrap">
                    {list.length} {items(list.length)}
                    {pct > 0 && <b className="ml-1 text-sale">−{pct}%</b>}
                    {withGift > 0 && (
                      <Gift
                        aria-label="і подарунок"
                        className="ml-1 inline size-3.5 align-[-2px] text-sale"
                      />
                    )}
                  </span>
                  <span
                    className={cn(
                      'font-medium whitespace-nowrap',
                      on ? 'text-primary' : 'text-heading',
                    )}
                  >
                    {on ? 'Обрано ✓' : formatUAH(sum - bundleDiscount(sum, pct) + withGift)}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
