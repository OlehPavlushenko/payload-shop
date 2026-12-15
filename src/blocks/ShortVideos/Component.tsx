// «Відео» block (server): reads the videos, posters and products and hands a compact list to the client row and
// viewer (./Component.client). Items without a video and a poster are left out; products no longer published
// are dropped (the video stays). Uses the Payload Local API for the products' card data.
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import type { Media, Product, ShortVideosBlock as Props } from '@/payload-types'

import { ShortVideosClient } from '../lazy'
import type { ShortVideo } from './Component.client'

const asMedia = (m: unknown) =>
  m && typeof m === 'object' && (m as Media).url ? (m as Media) : null

export const ShortVideosBlock: React.FC<Props> = async ({
  eyebrow,
  heading,
  text,
  items,
  format,
}) => {
  if (!items?.length) return null
  const ids = [
    ...new Set(
      items
        .map((i) => (typeof i.product === 'object' ? i.product?.id : i.product))
        .filter((x): x is number => !!x),
    ),
  ]
  const payload = await getPayload({ config: configPromise })
  const { docs } = ids.length
    ? await payload.find({
        collection: 'products',
        where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
        depth: 1,
        pagination: false,
        overrideAccess: false,
        select: {
          title: true,
          slug: true,
          gallery: true,
          priceInUAH: true,
          compareAtPriceInUAH: true,
          enableVariants: true,
        },
      })
    : { docs: [] as Product[] }
  const byId = new Map(docs.map((p) => [p.id, p]))

  const videos: ShortVideo[] = items.flatMap((i) => {
    const video = asMedia(i.video)
    const isVideo = !!video?.mimeType?.startsWith('video')
    const poster = asMedia(i.poster) ?? (video && !isVideo ? video : null)
    if (!isVideo && !poster) return []
    const pid = typeof i.product === 'object' ? i.product?.id : i.product
    const p = pid ? byId.get(pid) : undefined
    const image = asMedia(p?.gallery?.[0]?.image)
    return [
      {
        id: i.id ?? i.title,
        title: i.title,
        caption: i.caption ?? '',
        video: isVideo ? { url: video!.url!, type: video!.mimeType ?? 'video/mp4' } : null,
        poster: poster?.url ?? image?.url ?? null,
        product: p
          ? {
              id: p.id,
              title: p.title,
              slug: p.slug ?? '',
              price: p.priceInUAH ?? 0,
              old: p.compareAtPriceInUAH ?? null,
              image: image?.url ?? null,
              variants: !!p.enableVariants,
            }
          : null,
      },
    ]
  })
  if (!videos.length) return null

  return (
    <section className="container">
      <ShortVideosClient
        eyebrow={eyebrow}
        format={format === 'wide' ? 'wide' : 'vertical'}
        heading={heading}
        text={text}
        videos={videos}
      />
    </section>
  )
}
