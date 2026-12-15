// The category tree for the storefront (server): every category's kind (section / category / brand / collection)
// and parent, read once per request through the Payload Local API (a few dozen rows). Gives the brand list
// (kind «brand» — what the «Бренд» filter and brand pages use, so a brand added in the admin just works) and the
// breadcrumbs of a category: a brand → «Бренди» (/brands), a category → its parents up the tree (Головна /
// Здоров’я / Фітокомплекси), a section or a collection → «Категорії» (/categories); and the chips under the title (subnav: a section's
// sub-categories or a sub-category's siblings). Uses React cache.
import { categoryPath } from '@/lib/categoryPath'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

export type TreeNode = {
  id: number
  slug: string
  title: string
  kind: string
  parent: number | null
}
export type Crumb = { label: string; href: string }

export const getCategoryTree = cache(async () => {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'categories',
    overrideAccess: true,
    pagination: false,
    depth: 0,
    sort: ['sortOrder', 'title'],
    select: { slug: true, title: true, kind: true, parent: true },
  })
  const nodes: TreeNode[] = docs.map((d) => ({
    id: d.id,
    slug: d.slug ?? '',
    title: d.title,
    kind: d.kind ?? 'category',
    parent:
      typeof d.parent === 'object' && d.parent
        ? d.parent.id
        : ((d.parent as number | null) ?? null),
  }))
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const bySlug = new Map(nodes.map((n) => [n.slug, n]))
  const brands = nodes.filter((n) => n.kind === 'brand')

  /** Breadcrumbs above a category's title (without «Головна» and without the category itself). */
  const crumbs = (slug: string): Crumb[] => {
    const node = bySlug.get(slug)
    if (!node) return [{ label: 'Категорії', href: '/categories' }]
    if (node.kind === 'brand') return [{ label: 'Бренди', href: '/brands' }]
    const chain: Crumb[] = []
    const seen = new Set([node.id])
    let p = node.parent ? byId.get(node.parent) : undefined
    while (p && !seen.has(p.id)) {
      seen.add(p.id)
      chain.unshift({ label: p.title, href: categoryPath(p.slug, p.kind) })
      p = p.parent ? byId.get(p.parent) : undefined
    }
    return chain.length ? chain : [{ label: 'Категорії', href: '/categories' }]
  }

  /** Chips under a category's title: a section's sub-categories, or a sub-category's siblings (itself marked). */
  const subnav = (slug: string) => {
    const node = bySlug.get(slug)
    if (!node || node.kind === 'brand') return []
    const parentId = nodes.some((n) => n.parent === node.id) ? node.id : node.parent
    if (!parentId) return []
    const parent = byId.get(parentId)!
    const kids = nodes.filter((n) => n.parent === parentId && n.kind !== 'brand')
    return [
      { label: 'Усі', url: categoryPath(parent.slug, parent.kind), current: parent.id === node.id },
      ...kids.map((k) => ({
        label: k.title,
        url: categoryPath(k.slug, k.kind),
        current: k.id === node.id,
      })),
    ]
  }

  return { nodes, byId, bySlug, brands, crumbs, subnav }
})
