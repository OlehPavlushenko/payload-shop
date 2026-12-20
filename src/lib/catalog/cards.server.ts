// The product cards of a catalogue page (components/catalog/CatalogView): the first `limit` published products of
// `where` in the chosen sort, with the fields a ProductCard shows (cardPopulate narrows the linked categories). With a
// category's own order (Categories.productOrder, «Найвідповідніші») those products come first in that order, then the
// rest in the sort's order (the ids are sorted here, then only the shown cards are read). The id breaks ties in the
// sort's direction, so SQLite reads the sort's index in one pass. Uses the Payload Local API.
import type { Payload, Where } from 'payload'

import { cardPopulate } from '@/components/SearchPanel/query'

const cardSelect = {
  title: true,
  slug: true,
  gallery: true,
  categories: true,
  priceInUAH: true,
  compareAtPriceInUAH: true,
  enableVariants: true,
  inventory: true,
  ratingAvg: true,
  ratingCount: true,
  createdAt: true,
  isNew: true,
} as const

export async function catalogCards(
  payload: Payload,
  {
    where,
    sort,
    manual,
    limit,
  }: {
    where: Where
    /** The sort field (findSort(...).sort), «-» first for descending */
    sort: string
    /** The category's own order (product ids), or null */
    manual: number[] | null
    limit: number
  },
) {
  const tieBreak = sort.startsWith('-') ? '-id' : 'id'
  async function findCards(ids: number[]) {
    const { docs } = await payload.find({
      collection: 'products',
      draft: false,
      overrideAccess: false,
      depth: 1,
      pagination: false,
      where: { id: { in: ids } },
      select: cardSelect,
      populate: cardPopulate,
    })
    return ids
      .map((id) => docs.find((d) => d.id === id))
      .filter((d): d is NonNullable<typeof d> => !!d)
  }
  if (manual) {
    const { docs: all } = await payload.find({
      collection: 'products',
      draft: false,
      overrideAccess: false,
      depth: 0,
      pagination: false,
      where,
      sort: [sort, tieBreak],
      select: { title: true },
    })
    const rank = new Map(manual.map((id, i) => [id, i]))
    const ids = all.map((d) => d.id).sort((x, y) => (rank.get(x) ?? 1e6) - (rank.get(y) ?? 1e6))
    return { docs: await findCards(ids.slice(0, limit)), totalDocs: ids.length }
  }
  const r = await payload.find({
    collection: 'products',
    draft: false,
    overrideAccess: false,
    depth: 1,
    limit,
    page: 1,
    sort: [sort, tieBreak],
    where,
    select: cardSelect,
    populate: cardPopulate,
  })
  return { docs: r.docs, totalDocs: r.totalDocs }
}
