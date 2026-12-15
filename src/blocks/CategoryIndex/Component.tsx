// Category index block (the theme's main-list-collections, editorial): one wide row per category with
// products — «01», the title (h2 size), description and count, four product thumbnails and «До категорії →»; lines
// between rows; on phones the thumbnails go under the text. Many categories: pages of `perPage` rows (default 12)
// with section chips and a name search (./CategoryIndexClient). A row's section is its top «section» ancestor
// (lib/categoryTree), brands and collections get their own chips; «Усі» follows the menu's order (sections, then
// brands, then collections). Uses the Payload Local API and lib/plural.
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import { getCategoryTree } from '@/lib/categoryTree'
import { pluralUk } from '@/lib/plural'
import type { CategoryIndexBlock as Props, Media } from '@/payload-types'

import { categoryHref } from '../shared/SectionHeading'
import { CategoryIndexClient } from '../lazy'
import type { IndexRow, IndexSection } from './CategoryIndexClient'

export async function CategoryIndexBlock({ hidden, perPage }: Props) {
  const payload = await getPayload({ config: configPromise })
  const tree = await getCategoryTree()
  const skip = new Set(
    (hidden ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  )
  const { docs: categories } = await payload.find({
    collection: 'categories',
    depth: 2,
    overrideAccess: true,
    pagination: false,
    sort: 'title',
    select: { title: true, slug: true, description: true, kind: true },
  })

  /** The chip a category belongs to: its top section, «brands» or «collections». */
  const sectionOf = (id: number): string => {
    let node = tree.byId.get(id)
    if (!node) return 'other'
    if (node.kind === 'brand') return 'brands'
    if (node.kind === 'collection') return 'collections'
    const seen = new Set<number>()
    let top = node.kind === 'section' ? node : null
    while (node?.parent && !seen.has(node.id)) {
      seen.add(node.id)
      node = tree.byId.get(node.parent)
      if (node?.kind === 'section') top = node
    }
    return top ? top.slug : 'other'
  }

  const rows: IndexRow[] = (
    await Promise.all(
      categories
        .filter((c) => !skip.has(c.slug ?? ''))
        .map(async (c) => {
          const products = await payload.find({
            collection: 'products',
            overrideAccess: true,
            where: {
              and: [{ _status: { equals: 'published' } }, { categories: { contains: c.id } }],
            },
            limit: 4,
            depth: 1,
            select: { title: true, gallery: true },
          })
          const thumbs = products.docs
            .map((p) => p.gallery?.[0]?.image)
            .filter((m): m is Media => !!m && typeof m === 'object' && !!m.url)
            .map((m) => m.url!)
          const count = products.totalDocs
          return {
            id: c.id,
            title: c.title,
            href: categoryHref(c),
            description: c.description ?? null,
            countLabel: `${count} ${pluralUk(count, ['товар', 'товари', 'товарів'])}`,
            section: sectionOf(c.id),
            thumbs,
            count,
          }
        }),
    )
  )
    .filter((r) => r.count > 0)
    .map(({ count: _count, ...r }) => r)

  // Chips in the menu's order (sections by sortOrder), then brands and collections; only the ones with rows
  const used = new Set(rows.map((r) => r.section))
  const sections: IndexSection[] = [
    ...tree.nodes
      .filter((n) => n.kind === 'section' && used.has(n.slug))
      .map((n) => ({ key: n.slug, label: n.title })),
    ...(used.has('brands') ? [{ key: 'brands', label: 'Бренди' }] : []),
    ...(used.has('collections') ? [{ key: 'collections', label: 'Добірки' }] : []),
    ...(used.has('other') ? [{ key: 'other', label: 'Інше' }] : []),
  ]

  // «Усі» in the menu's order: section by section (each in the tree's sortOrder), then brands, then collections
  const chipAt = new Map(sections.map((s, i) => [s.key, i]))
  const treeAt = new Map(tree.nodes.map((n, i) => [n.id, i]))
  rows.sort(
    (a, b) =>
      (chipAt.get(a.section) ?? 99) - (chipAt.get(b.section) ?? 99) ||
      (treeAt.get(a.id) ?? 9999) - (treeAt.get(b.id) ?? 9999),
  )

  return <CategoryIndexClient perPage={perPage || 12} rows={rows} sections={sections} />
}
