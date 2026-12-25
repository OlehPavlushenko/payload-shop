// /compare?ids=1,2,3 — products side by side (from the «Порівняти» toggles, components/compare): photo, title,
// price, rating, brand, form, «Для чого», features and every «Характеристики» row (the union of the products'
// spec names; «—» where a product has none). The table itself is ./CompareTable (client: «Лише відмінності»,
// remove a column, «У кошик»). Without ids it reads the picked list from the browser. Not indexed. Payload Local
// API, lib/productFilters, lib/categoryTree.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { getPayload } from 'payload'
import React from 'react'

import { PageHeaderBand } from '@/blocks/PageHeader/Component'
import { getCategoryTree } from '@/lib/categoryTree'
import { FEATURE_OPTIONS, FILTER_LABELS, FORM_OPTIONS, PURPOSE_OPTIONS } from '@/lib/productFilters'
import type { Media } from '@/payload-types'

import { CompareTable, type CompareColumn, type CompareRow } from './CompareTable'

const label = (options: { value: string; label: string }[], v?: string | null) =>
  options.find((o) => o.value === v)?.label ?? ''

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>
}) {
  const { ids = '' } = await searchParams
  const wanted = [
    ...new Set(
      ids
        .split(',')
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0),
    ),
  ].slice(0, 4)

  let columns: CompareColumn[] = []
  let rows: CompareRow[] = []
  if (wanted.length) {
    const payload = await getPayload({ config: configPromise })
    const [{ docs }, tree] = await Promise.all([
      payload.find({
        collection: 'products',
        where: { and: [{ id: { in: wanted } }, { _status: { equals: 'published' } }] },
        pagination: false,
        depth: 1,
        overrideAccess: false,
        select: {
          title: true,
          slug: true,
          gallery: true,
          priceInUAH: true,
          compareAtPriceInUAH: true,
          enableVariants: true,
          inventory: true,
          ratingAvg: true,
          ratingCount: true,
          form: true,
          purpose: true,
          features: true,
          specs: true,
          categories: true,
        },
      }),
      getCategoryTree(),
    ])
    const brandIds = new Map(tree.brands.map((b) => [b.id, b.title]))
    const products = wanted
      .map((id) => docs.find((d) => d.id === id))
      .filter((d): d is NonNullable<typeof d> => !!d)

    columns = products.map((p) => {
      const img = p.gallery?.[0]?.image
      return {
        id: p.id,
        slug: p.slug ?? '',
        title: p.title,
        image: img && typeof img === 'object' ? ((img as Media).url ?? null) : null,
        price: p.priceInUAH ?? 0,
        old: p.enableVariants ? null : (p.compareAtPriceInUAH ?? null),
        variants: !!p.enableVariants,
        inStock: !!p.enableVariants || (p.inventory ?? 0) > 0,
        rating: p.ratingAvg ?? 0,
        reviews: p.ratingCount ?? 0,
      }
    })

    const brand = (p: (typeof products)[number]) =>
      (p.categories ?? [])
        .map((c) => brandIds.get(typeof c === 'object' ? c.id : c))
        .find(Boolean) ?? ''
    rows = [
      { group: 'Основне', label: 'Бренд', values: products.map(brand) },
      {
        group: 'Основне',
        label: FILTER_LABELS.form,
        values: products.map((p) => label(FORM_OPTIONS, p.form)),
      },
      {
        group: 'Основне',
        label: FILTER_LABELS.purpose,
        values: products.map((p) =>
          ((p.purpose ?? []) as string[])
            .map((v) => label(PURPOSE_OPTIONS, v))
            .filter(Boolean)
            .join(', '),
        ),
      },
      {
        group: 'Основне',
        label: FILTER_LABELS.features,
        values: products.map((p) =>
          ((p.features ?? []) as string[])
            .map((v) => label(FEATURE_OPTIONS, v))
            .filter(Boolean)
            .join(', '),
        ),
      },
    ]
    // «Характеристики»: every spec name any of the products has, in the order first met
    const names: string[] = []
    for (const p of products)
      for (const s of p.specs ?? []) if (s.name && !names.includes(s.name)) names.push(s.name)
    for (const name of names) {
      rows.push({
        group: 'Характеристики',
        label: name,
        values: products.map((p) => {
          const s = (p.specs ?? []).find((x) => x.name === name)
          return s?.value ? [s.value, s.unit].filter(Boolean).join(' ') : ''
        }),
      })
    }
  }

  return (
    <>
      <div className="sec sec--flush" data-section="page-header">
        <PageHeaderBand
          crumbs={[]}
          heading="Порівняння товарів"
          text="До 4 товарів поруч: ціна, рейтинг, склад і характеристики."
        />
      </div>
      <div className="sec">
        <div className="container">
          <CompareTable columns={columns} rows={rows} />
        </div>
      </div>
    </>
  )
}

export const metadata: Metadata = {
  title: 'Порівняння товарів',
  robots: { index: false, follow: true },
}
