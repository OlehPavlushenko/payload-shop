// The InfoVisual drawings that read the shop's data (async server parts, ./index): «range» (real products of the
// first three sections) and «brands» (the catalogue's brand logos under the maker's name from the heading), both
// from lib/infoVisual.server. Sized in em (./kit card, chip).
import React from 'react'

import { loadBrands, loadRange } from '@/lib/infoVisual.server'
import { pluralUk } from '@/lib/plural'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import { card, chip } from './kit'

const plural = (n: number) => {
  return pluralUk(n, ['товар', 'товари', 'товарів'])
}

export async function Range() {
  const { sections, total } = await loadRange()
  // Three columns, the middle one raised: each a section's two products and its name
  const lift = ['translate-y-[5%]', '-translate-y-[5%]', 'translate-y-[5%]']
  return (
    <>
      <div className="absolute inset-x-[2%] top-[6%] bottom-[10%] grid grid-cols-3 gap-[0.9em]">
        {sections.map((s, i) => (
          <div className={cn('grid content-center gap-[0.6em]', lift[i])} key={s.href}>
            {s.products.map((p, j) => (
              <div
                className={cn(card, 'relative aspect-square overflow-hidden bg-secondary')}
                key={`${p.image}-${j}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- a small optimised thumbnail (sizedImage) */}
                <img
                  alt=""
                  className="absolute inset-0 size-full object-cover"
                  loading="lazy"
                  src={sizedImage(p.image, 640)}
                />
              </div>
            ))}
            <span className={cn(chip, 'justify-self-center text-[0.85em]')}>{s.title}</span>
          </div>
        ))}
      </div>
      {total > 0 && (
        <span
          className={cn(
            chip,
            'absolute bottom-[1%] left-1/2 -translate-x-1/2 bg-primary text-[0.9em] text-primary-foreground',
          )}
        >
          {total} {plural(total)} у каталозі
        </span>
      )}
    </>
  )
}

export async function Brands({ title }: { title?: string | null }) {
  const brands = await loadBrands()
  // The maker: the first all-capitals Latin word of the heading («Що означає CHOICE» → CHOICE)
  const maker = (title ?? '').replace(/\*/g, '').match(/\b[A-Z][A-Z0-9]{2,}\b/)?.[0] ?? null
  return (
    <>
      <div
        className={cn(
          'absolute inset-x-[3%] bottom-[4%] grid grid-cols-3 content-center gap-[0.9em]',
          maker ? 'top-[20%]' : 'top-[4%]',
        )}
      >
        {brands.slice(0, 6).map((b, i) => (
          <div
            className={cn(
              card,
              'grid aspect-3/2 place-items-center bg-white p-[1.1em]',
              i % 2 === 1 && 'translate-y-[14%]',
            )}
            key={b.href}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a small optimised logo (sizedImage) */}
            <img
              alt=""
              className="max-h-full max-w-full object-contain"
              loading="lazy"
              src={sizedImage(b.logo, 384)}
            />
          </div>
        ))}
      </div>
      {maker && (
        <span
          className={cn(
            chip,
            'absolute top-[4%] left-1/2 -translate-x-1/2 gap-[0.6em] bg-primary text-primary-foreground',
          )}
        >
          <span className="text-[0.8em] tracking-[0.1em] uppercase opacity-80">Бренди</span>
          <span className="text-[1.1em] font-bold tracking-[0.02em]">{maker}</span>
        </span>
      )}
    </>
  )
}

// How many times more, from the block's text («до 10 разів»); without a number the badge just says «у рази»
