// /bundle — «Збери свій набір»: every switched-on builder of the «Набори-конструктори» global as a card (the
// builder's image or three of its products' photos with a «+» slot, title, text, the tiers «3 шт. −10%», how many
// products to choose from, «можна подарунком» when the gift is on; the last tier «+ 🎁» when a full set brings a gift) linking to /bundle/<slug>. No builders → 404.
// Uses lib/bundles.server (bundleDefs, bundleGift), bundlePhotos from the BundleTeaser block, the cached Bundles
// global, components/Media and the page header band.
import { pluralUk } from '@/lib/plural'
import configPromise from '@payload-config'
import { ArrowRight, Gift, Plus } from 'lucide-react'
import type { Metadata } from 'next'

import { words } from '@/features/words'
import { staticPageMeta } from '@/lib/seo'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { Accent, nbsp } from '@/components/Accent'
import { Media } from '@/components/Media'
import { PageHeaderBand } from '@/blocks/PageHeader/Component'
import { bundlePhotos } from '@/blocks/BundleTeaser/Component'
import { givesDiscount } from '@/lib/bundles'
import { bundleDefs, bundleGift } from '@/lib/bundles.server'
import type { Media as MediaDoc } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { getCachedGlobal } from '@/utilities/getGlobals'

const items = (n: number) => pluralUk(n, ['товар', 'товари', 'товарів'])

export default async function BundlesPage() {
  const payload = await getPayload({ config: configPromise })
  const [defs, gift, g] = await Promise.all([
    bundleDefs(payload),
    bundleGift(payload),
    getCachedGlobal('bundles', 1)(),
  ])
  const cards = await Promise.all(
    defs.map(async (d) => {
      const b = (g.builders ?? []).find((x) => x.slug === d.slug)
      const image = b?.image && typeof b.image === 'object' ? (b.image as MediaDoc) : null
      return {
        def: d,
        text: b?.text ?? '',
        image,
        photos: image || !b ? [] : await bundlePhotos(b, 3, g.countFrom),
      }
    }),
  )
  if (!cards.length) notFound()
  const discounts = cards.some((c) => givesDiscount(c.def.tiers))

  return (
    <>
      <div className="sec sec--flush" data-section="page-header">
        <PageHeaderBand
          heading="Збери свій набір"
          text={`Оберіть тему, складіть набір із того, що подобається${discounts ? ', — і знижка росте з кожним новим товаром' : ''}. Можна кілька наборів в одному замовленні.`}
        />
      </div>
      <div className="sec">
        <div className="container">
          <ul className="grid gap-5 md:grid-cols-2">
            {cards.map(({ def, text, image, photos }, at) => {
              // An odd last card takes the whole row: the picture beside the text
              const wide = at > 0 && at === cards.length - 1 && at % 2 === 0
              const top = def.tiers[def.tiers.length - 1]
              return (
                <li className={cn(wide && 'md:col-span-2')} key={def.slug}>
                  <Link
                    className={cn(
                      'group flex h-full flex-col overflow-hidden rounded-[calc(var(--radius)*1.6)] border bg-card transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-[0_12px_32px_-18px_rgb(0_0_0/0.35)]',
                      wide && 'md:flex-row',
                    )}
                    href={`/bundle/${def.slug}`}
                  >
                    {/* The picture: the builder's own image, or a set being built from its products */}
                    <div
                      aria-hidden
                      className={cn(
                        'relative aspect-5/2 bg-secondary sm:aspect-[3/1]',
                        wide && 'md:aspect-auto md:w-[calc(50%+0.625rem)]',
                      )}
                    >
                      {image ? (
                        <Media
                          fill
                          imgClassName="object-cover"
                          resource={image}
                          size="(min-width: 768px) 45vw, 100vw"
                        />
                      ) : (
                        <div
                          className={cn(
                            'absolute inset-0 grid grid-cols-4 items-center gap-2.5 px-[6%] sm:gap-3',
                            top.percent ? 'pt-10 pb-3' : 'py-3',
                          )}
                        >
                          {Array.from({ length: 4 }, (_, i) =>
                            photos[i] && i < 3 ? (
                              <span
                                className="relative aspect-square overflow-hidden rounded-[calc(var(--radius)*1.2)] bg-card shadow-[0_6px_18px_rgb(0_0_0/0.08)]"
                                key={i}
                              >
                                <Media
                                  fill
                                  imgClassName="object-cover"
                                  resource={photos[i]!}
                                  size="(min-width: 768px) 11vw, 22vw"
                                />
                              </span>
                            ) : (
                              <span
                                className="grid aspect-square place-items-center rounded-[calc(var(--radius)*1.2)] border-2 border-dashed border-primary/35 text-primary/70"
                                key={i}
                              >
                                <Plus className="size-6" strokeWidth={1.75} />
                              </span>
                            ),
                          )}
                        </div>
                      )}
                      {top.percent > 0 && (
                        <span className="absolute top-3 left-3 rounded-full bg-sale px-2.5 py-1 text-xs font-bold text-white">
                          до −{top.percent}%
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col gap-3 p-5 sm:p-6">
                      <h2 className="font-heading text-2xl leading-tight text-heading">
                        <Accent text={def.title} />
                      </h2>
                      {text && (
                        <p className="line-clamp-4 text-sm leading-relaxed text-muted-foreground">
                          {nbsp(text)}
                        </p>
                      )}
                      <ul
                        aria-label={top.percent ? 'Знижки' : 'Розмір набору'}
                        className="flex flex-wrap gap-1.5"
                      >
                        {(top.percent ? def.tiers : def.tiers.slice(0, 1)).map((t) => (
                          <li
                            className="rounded-full bg-secondary px-2.5 py-1 text-[13px] whitespace-nowrap text-heading max-[379px]:px-2 max-[379px]:text-xs"
                            key={t.count}
                          >
                            {top.percent ? (
                              <>
                                {t.count} шт. <b className="text-(--brand-ink)">−{t.percent}%</b>
                              </>
                            ) : (
                              `від ${t.count} до ${def.max} товарів`
                            )}
                            {t === top && def.gift?.available && (
                              <>
                                {' '}
                                +{' '}
                                <Gift
                                  aria-label="подарунок"
                                  className="inline size-3.5 align-[-2px] text-sale"
                                />
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pt-2">
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground max-[379px]:gap-x-2 max-[379px]:text-[13px]">
                          <span className="whitespace-nowrap">
                            {def.productIds.length} {items(def.productIds.length)} на вибір
                          </span>
                          {gift && (
                            <span className="flex items-center gap-1 whitespace-nowrap">
                              <Gift aria-hidden className="size-4 text-primary" /> можна подарунком
                            </span>
                          )}
                        </span>
                        <span
                          className="inline-flex h-11 items-center gap-2 rounded-(--btn-radius) bg-primary px-5 font-semibold whitespace-nowrap text-primary-foreground transition-colors group-hover:bg-primary-hover"
                          data-floating-avoid=""
                        >
                          Зібрати набір <ArrowRight aria-hidden className="size-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </>
  )
}

export const generateMetadata = (): Promise<Metadata> =>
  staticPageMeta('/bundle', 'Збери свій набір', words.bundle)
