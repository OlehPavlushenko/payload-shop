// «Сторіс» block (server): reads the stories' media and products and hands a compact list to the client viewer
// (./StoriesClient): circles in a row, a full-screen story with progress bars and a product chip. Products that
// are no longer published are left out. Uses the Payload Local API for the products' cards data.
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import type { Media, Product, StoriesBlock as Props } from '@/payload-types'

import { StoriesClient } from '../lazy'
import type { Story } from './StoriesClient'
import { Accent } from '@/components/Accent'

const url = (m: unknown) => (m && typeof m === 'object' ? ((m as Media).url ?? null) : null)
const isVideo = (m: unknown) =>
  !!(m && typeof m === 'object' && (m as Media).mimeType?.startsWith('video'))
/** A photo taller than wide fills the 9:16 story; a square / wide one is shown whole over its own blurred copy. */
const isTall = (m: unknown) => {
  const x = m && typeof m === 'object' ? (m as Media) : null
  return !!(x?.width && x?.height && x.height / x.width >= 1.3)
}

export const StoriesBlock: React.FC<Props> = async ({ heading, items }) => {
  if (!items?.length) return null
  const ids = [
    ...new Set(
      items.flatMap((i) => (i.products ?? []).map((p) => (typeof p === 'object' ? p.id : p))),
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

  const stories: Story[] = items
    .map((i) => {
      const media = url(i.media)
      if (!media) return null
      const video = isVideo(i.media)
      const cover = url(i.cover) ?? (video ? null : media)
      const products = (i.products ?? [])
        .map((p) => byId.get(typeof p === 'object' ? p.id : p))
        .filter((p): p is Product => !!p)
        .map((p) => ({
          id: p.id,
          title: p.title,
          slug: p.slug ?? '',
          price: p.priceInUAH ?? 0,
          old: p.compareAtPriceInUAH ?? null,
          image: url(p.gallery?.[0]?.image),
          variants: !!p.enableVariants,
        }))
      return {
        id: i.id ?? i.title,
        title: i.title,
        media,
        video,
        tall: video || isTall(i.media),
        cover: cover ?? products[0]?.image ?? null,
        caption: i.caption ?? '',
        seconds: i.seconds ?? 6,
        products,
      }
    })
    .filter((s): s is Story => !!s)

  if (!stories.length) return null
  return (
    <div className="container">
      {heading && (
        <h2 className="sec-title mb-5 text-center text-heading">
          <Accent text={heading} />
        </h2>
      )}
      <StoriesClient stories={stories} />
    </div>
  )
}
