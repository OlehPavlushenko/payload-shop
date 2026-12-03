// «Набір-конструктор» block: a band inviting to build a set (/bundle/<slug>) — the builder's title and text, the
// tiers as steps («3 шт. −10% · 4 шт. −15% · 5 шт. −20%»), a row of empty and filled slots as the picture (or the
// builder's image), and the button. Hidden when the builder is missing or off. Uses the cached Bundles global.
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import { cleanTiers } from '@/lib/bundles'
import type { BundleTeaserBlock as Props } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

export const BundleTeaserBlock: React.FC<Props> = async ({ builder, heading, buttonLabel }) => {
  const g = await getCachedGlobal('bundles', 1)()
  const b = (g.builders ?? []).find((x) => x.slug === builder && x.enabled !== false)
  if (!b) return null
  const tiers = cleanTiers(b.tiers)
  const slots = b.slots ?? 5
  return (
    <div className="container">
      <div className="grid items-center gap-8 overflow-hidden rounded-[calc(var(--radius)*2)] bg-heading p-6 text-background sm:p-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          <h2 className="text-[clamp(1.75rem,1.3rem+1.6vw,2.5rem)] leading-tight text-background">{heading || b.title}</h2>
          {b.text && <p className="max-w-[52ch] text-background/80">{b.text}</p>}
          <ul className="flex flex-wrap gap-2">
            {tiers.map((t) => (
              <li className="rounded-full bg-background/10 px-3 py-1.5 text-sm" key={t.count}>
                {t.count} шт. <b className="text-[#f1c232]">−{t.percent}%</b>
              </li>
            ))}
          </ul>
          <div>
            <Link className="inline-flex h-12 items-center gap-2 rounded-[var(--radius)] bg-background px-6 font-semibold text-heading hover:bg-secondary" href={`/bundle/${b.slug}`}>
              {buttonLabel || 'Зібрати набір'} <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        </div>
        {b.image && typeof b.image === 'object' ? (
          <div className="relative aspect-[4/3] overflow-hidden rounded-[calc(var(--radius)*1.4)]">
            <Media fill imgClassName="object-cover" resource={b.image} size="(min-width: 768px) 40vw, 100vw" />
          </div>
        ) : (
          <div aria-hidden className="grid gap-4">
            <div className="flex gap-2.5">
              {Array.from({ length: slots }, (_, i) => (
                <span
                  className={`aspect-square flex-1 rounded-[calc(var(--radius)*1.2)] ${i < slots - 2 ? 'bg-[linear-gradient(135deg,#c9dcc2,#8fb184)]' : 'border-2 border-dashed border-background/40'}`}
                  key={i}
                />
              ))}
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-background/15">
              <span className="block h-full w-3/5 rounded-full bg-[#f1c232]" />
            </div>
            <p className="text-sm text-background/80">Ще 1 товар — і знижка більша</p>
          </div>
        )}
      </div>
    </div>
  )
}
