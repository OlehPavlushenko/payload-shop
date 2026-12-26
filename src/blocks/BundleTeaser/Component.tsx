// «Набір-конструктор» block: a band inviting to build a set (/bundle/<slug>) — the builder's title and text, the
// tiers as steps («3 шт. −10% · 4 шт. −15% · 5 шт. −20%»), and as the picture a set being built: all slots but two
// hold real photos of the builder's products (its list first, then its category), the last two are «+» slots, with
// the progress bar under them (or the builder's own image). Hidden when the builder is missing or off. Uses the
// cached Bundles global, the Payload Local API (product photos) and components/Media. `paired` (next to the quiz,
// RenderBlocks): no container of its own, the text above the set and the button at the bottom (in line with the
// quiz's), the card fills the row's height. A white card with a hairline beside the quiz's beige one:
// the dark green band looked too heavy there (the user, 2026-12-04).
import configPromise from '@payload-config'
import { ArrowRight, Plus } from 'lucide-react'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { Media } from '@/components/Media'
import { cleanTiers, givesDiscount } from '@/lib/bundles'
import { bigEnough } from '@/lib/bundles.server'
import type { BundleTeaserBlock as Props, Media as MediaDoc } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { Accent } from '@/components/Accent'

export const BundleTeaserBlock: React.FC<Props & { paired?: boolean }> = async ({
  builder,
  heading,
  buttonLabel,
  paired,
}) => {
  const g = await getCachedGlobal('bundles', 1)()
  const b = (g.builders ?? []).find((x) => x.slug === builder && x.enabled !== false)
  if (!b) return null
  const all = cleanTiers(b.tiers)
  // A builder without a discount: no steps to show
  const tiers = givesDiscount(all) ? all : []
  const slots = Math.max(3, Math.min(6, b.slots ?? 5))
  const filled = slots - 2
  const photos = b.image ? [] : await bundlePhotos(b, filled, g.countFrom)
  const button = (
    <div className={paired ? 'mt-auto' : undefined}>
      <Link
        className="inline-flex h-12 items-center gap-2 rounded-(--btn-radius) bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary-hover"
        data-floating-avoid=""
        href={`/bundle/${b.slug}`}
      >
        {buttonLabel || 'Зібрати набір'} <ArrowRight aria-hidden className="size-4" />
      </Link>
    </div>
  )
  const card = (
    <div
      className={
        paired
          ? 'flex h-full flex-col gap-7 overflow-hidden rounded-[calc(var(--radius)*2)] border bg-card p-6 text-foreground sm:p-10'
          : 'grid items-center gap-8 overflow-hidden rounded-[calc(var(--radius)*2)] border bg-card p-6 text-foreground sm:p-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]'
      }
    >
      <div className="grid gap-4">
        <h2 className="sec-title text-heading">
          <Accent text={heading || b.title} />
        </h2>
        {b.text && <p className="max-w-[52ch] text-foreground">{b.text}</p>}
        {/* Phones: equal steps, the count over the discount (in one row they wrapped 2 + 1); wider: pills in a row */}
        {tiers.length > 0 && (
          <ul
            className="grid w-full gap-2 self-stretch sm:flex sm:w-auto sm:flex-wrap sm:self-auto"
            style={{ gridTemplateColumns: `repeat(${Math.min(tiers.length, 4)}, minmax(0, 1fr))` }}
          >
            {tiers.map((t) => (
              <li
                className="flex flex-col items-center rounded-lg bg-secondary px-2 py-1.5 text-sm whitespace-nowrap text-heading sm:block sm:rounded-full sm:px-3"
                key={t.count}
              >
                {t.count} шт. <b className="text-(--brand-ink)">−{t.percent}%</b>
              </li>
            ))}
          </ul>
        )}
        {!paired && button}
      </div>
      {b.image && typeof b.image === 'object' ? (
        <div className="relative aspect-4/3 overflow-hidden rounded-[calc(var(--radius)*1.4)]">
          <Media
            fill
            imgClassName="object-cover"
            resource={b.image}
            size="(min-width: 768px) 40vw, 100vw"
          />
        </div>
      ) : (
        <div aria-hidden className="grid gap-4">
          {/* Equal columns: flex-1 slots grew by their content (the «+» ones wider) and ran into the card's padding */}
          <div
            className="grid gap-2 sm:gap-2.5"
            style={{ gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: slots }, (_, i) =>
              i < filled ? (
                <span
                  className="relative aspect-square overflow-hidden rounded-[calc(var(--radius)*1.2)] bg-card shadow-[0_6px_18px_rgb(0_0_0/0.08)]"
                  key={i}
                >
                  {photos[i] && (
                    <Media
                      fill
                      imgClassName="object-cover"
                      resource={photos[i]!}
                      size="(min-width: 768px) 9vw, 18vw"
                    />
                  )}
                </span>
              ) : (
                <span
                  className="flex aspect-square items-center justify-center rounded-[calc(var(--radius)*1.2)] border-2 border-dashed border-primary/35 text-primary/70"
                  key={i}
                >
                  <Plus className="size-5 sm:size-6" strokeWidth={1.75} />
                </span>
              ),
            )}
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-primary/15">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${Math.round((filled / slots) * 100)}%` }}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {tiers.length ? 'Ще 1 товар — і знижка більша' : 'Додайте те, що подобається'}
          </p>
        </div>
      )}
      {paired && button}
    </div>
  )
  return paired ? card : <div className="container">{card}</div>
}

const asMedia = (m: unknown): MediaDoc | null =>
  m && typeof m === 'object' && (m as MediaDoc).url ? (m as MediaDoc) : null

/** Photos of the builder's first `n` published products: its own list in order, then its category (also the /bundle cards). */
export async function bundlePhotos(
  b: { products?: (number | { id: number })[] | null; category?: number | { id: number } | null },
  n: number,
  countFrom?: number | null,
): Promise<(MediaDoc | null)[]> {
  const payload = await getPayload({ config: configPromise })
  const idOf = (v: number | { id: number } | null | undefined) =>
    v && typeof v === 'object' ? v.id : (v ?? null)
  const listed = (b.products ?? []).map(idOf).filter((x): x is number => !!x)
  const cat = idOf(b.category)
  const find = (where: object) =>
    payload
      .find({
        collection: 'products',
        depth: 1,
        limit: 12,
        overrideAccess: false,
        pagination: false,
        where: {
          and: [{ _status: { equals: 'published' } }, ...bigEnough((countFrom ?? 0) * 100), where],
        } as never,
        select: { gallery: true },
      })
      .then((r) => r.docs)
  const byList = listed.length ? await find({ id: { in: listed } }) : []
  byList.sort((x, y) => listed.indexOf(x.id) - listed.indexOf(y.id))
  const docs =
    byList.length >= n || !cat
      ? byList
      : [...byList, ...(await find({ categories: { in: [cat] } }))]
  const seen = new Set<number>()
  const out: (MediaDoc | null)[] = []
  for (const d of docs) {
    const img = asMedia(d.gallery?.[0]?.image)
    if (!img || seen.has(d.id)) continue
    seen.add(d.id)
    out.push(img)
    if (out.length === n) break
  }
  return out
}
