// The header menu's dropdowns from the category tree: a menu item that leads to a section (/catalog/<slug>) with
// «Підпункти з дерева» on (autoChildren, empty = on) gets that section's categories in the tree's order
// («Категорії й бренди»: drag to reorder), then its own extra links that aren't one of them (at most 12 in all).
// So a new category or a new order shows in the menu without editing «Шапка й меню». Server only; lib/categoryTree
// (read per request), lib/categoryPath.
import type { Header } from '@/payload-types'
import { categoryPath } from '@/lib/categoryPath'
import { getCategoryTree } from '@/lib/categoryTree'

type NavItem = NonNullable<Header['navItems']>[number]
type Child = NonNullable<NavItem['children']>[number]

export async function withTreeChildren(items: Header['navItems']): Promise<Header['navItems']> {
  if (!items?.length) return items
  const tree = await getCategoryTree()
  return items.map((item) => {
    const url = item.link?.type !== 'reference' ? (item.link?.url ?? '') : ''
    const m = /^\/catalog\/([^/?#]+)/.exec(url)
    const section = m ? tree.bySlug.get(decodeURIComponent(m[1])) : undefined
    if (item.autoChildren === false || !section || section.kind !== 'section') return item
    // getCategoryTree is sorted by sortOrder, title
    const kids = tree.nodes.filter((n) => n.parent === section.id && n.kind === 'category')
    const kidUrls = new Set(kids.map((k) => categoryPath(k.slug, k.kind)))
    const auto: Child[] = kids.map((k) => ({
      id: `tree-${k.id}`,
      link: { type: 'custom', url: categoryPath(k.slug, k.kind), label: k.title, newTab: false },
    }))
    const extra = (item.children ?? []).filter((c) => !kidUrls.has(c.link?.url ?? ''))
    return { ...item, children: [...auto, ...extra].slice(0, 12) }
  })
}
