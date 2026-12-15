// Savings calculator block (server): reads the listed products and the starter set (published only: title, slug,
// first photo, price) with the Payload Local API and hands them to ./SavingsCalcClient. Uses ../shared/SectionIntro.
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import type { Media, Product, SavingsCalcBlock as Props } from '@/payload-types'

import { SectionIntro } from '../shared/SectionIntro'
import { SavingsCalcClient } from '../lazy'
import type { CalcItem } from './SavingsCalcClient'

const idOf = (p: unknown): number | null =>
  p && typeof p === 'object' ? (p as Product).id : typeof p === 'number' ? p : null
const photo = (p: Pick<Product, 'gallery'>) => {
  const m = p.gallery?.[0]?.image
  return m && typeof m === 'object' ? ((m as Media).url ?? null) : null
}

export async function SavingsCalcBlock({
  eyebrow,
  heading,
  text,
  discount,
  starter,
  items,
  buttonLabel,
  buttonUrl,
  note,
}: Props) {
  if (!items?.length) return null
  const starterId = idOf(starter)
  const ids = [
    ...new Set([...items.map((i) => idOf(i.product)), starterId].filter((x): x is number => !!x)),
  ]
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'products',
    where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
    depth: 1,
    pagination: false,
    overrideAccess: false,
    select: { title: true, slug: true, gallery: true, priceInUAH: true, compareAtPriceInUAH: true },
  })
  const byId = new Map(docs.map((p) => [p.id, p]))
  const list: CalcItem[] = items.flatMap((i) => {
    const p = byId.get(idOf(i.product) ?? -1)
    if (!p?.priceInUAH) return []
    return [
      {
        id: p.id,
        title: p.title,
        slug: p.slug ?? '',
        image: photo(p),
        price: p.priceInUAH,
        qty: i.qty ?? 0,
      },
    ]
  })
  const s = starterId ? byId.get(starterId) : undefined
  const starterInfo =
    s?.priceInUAH && s.compareAtPriceInUAH && s.compareAtPriceInUAH > s.priceInUAH
      ? { title: s.title, slug: s.slug ?? '', saving: s.compareAtPriceInUAH - s.priceInUAH }
      : null
  if (!list.length) return null
  return (
    <section className="container">
      <SectionIntro
        align="center"
        className="mb-8 md:mb-12"
        eyebrow={eyebrow}
        heading={heading}
        text={text}
      />
      <SavingsCalcClient
        button={buttonLabel && buttonUrl ? { label: buttonLabel, url: buttonUrl } : null}
        discount={discount}
        items={list}
        note={note ?? ''}
        starter={starterInfo}
      />
    </section>
  )
}
