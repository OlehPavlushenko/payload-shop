// The admin's «Категорії й бренди» page (components/admin/CategoryTree) and its two endpoints, on the server:
// loadCatalog() reads every category with its kind, parent, order, picture, how many products it has (all / on the
// site), where it shows in the header menu (top item or a dropdown link, by its /catalog/… or /brands/… address)
// and which pages use it in a block (fields «category» / «categories»); saveOrder() stores the order of one
// parent's children (and moves categories under that parent); syncMenu() makes the header menu's dropdowns follow
// the tree: under a section's top item its categories in the tree's order, missing ones added, other links kept
// after them — only for menu items that keep their own dropdown (the rest follow the tree by themselves,
// lib/menuFromTree.server). Uses the Payload Local API (product counts: one SQL query on SQLite), lib/categoryPath.
import type { Payload } from 'payload'
import { sql } from '@payloadcms/db-sqlite'

import { categoryPath } from '@/lib/categoryPath'

export type Kind = 'section' | 'category' | 'brand' | 'collection'

export type CatNode = {
  id: number
  title: string
  slug: string
  kind: Kind
  parent: number | null
  sortOrder: number | null
  image: string | null
  href: string
  /** Products in it (any status) and those on the site. */
  products: number
  live: number
  /** In the header menu: a top item, a dropdown link, or not there. */
  menu: 'top' | 'sub' | null
  /** Pages whose blocks use it (titles). */
  usedOn: string[]
  /** Has its own page layout (a landing). */
  landing: boolean
}

const idOf = (v: unknown): number | null =>
  typeof v === 'number'
    ? v
    : v && typeof v === 'object' && 'id' in v
      ? Number((v as { id: number }).id)
      : null

type MenuLink = { link?: { url?: string | null } | null }
type NavItem = MenuLink & {
  id?: string
  autoChildren?: boolean | null
  children?: (MenuLink & { id?: string })[] | null
}

/** Ids of the categories a value of a «category» / «categories» field points at. */
function idsIn(v: unknown): number[] {
  if (Array.isArray(v)) return v.map(idOf).filter((x): x is number => x != null)
  const one = idOf(v)
  return one != null ? [one] : []
}

/** Every category id any block of the layout points at. */
function walk(node: unknown, out: Set<number>) {
  if (Array.isArray(node)) return node.forEach((n) => walk(n, out))
  if (!node || typeof node !== 'object') return
  for (const [k, v] of Object.entries(node)) {
    if (k === 'category' || k === 'categories') idsIn(v).forEach((id) => out.add(id))
    else if (v && typeof v === 'object') walk(v, out)
  }
}

/** The tree's nodes plus how many section items of the header menu keep their own dropdown (autoChildren off). */
export async function loadCatalog(payload: Payload): Promise<CatNode[]> {
  return (await loadCatalogWithMenu(payload)).nodes
}

type Counts = Map<number, { all: number; live: number }>

/**
 * Products per category: all and published («live»). On SQLite one GROUP BY over the relations (a few ms at 10k
 * products; reading every product took ~1.5 s, scale test 2026-12-09), else — or if that query fails — the Local API.
 * Products in the trash don't count.
 */
export async function productCounts(payload: Payload): Promise<Counts> {
  const count: Counts = new Map()
  if ((payload.db as { name?: string }).name === 'sqlite') {
    try {
      const db = (
        payload.db as unknown as {
          drizzle: { all: (q: unknown) => Promise<{ id: number; total: number; live: number }[]> }
        }
      ).drizzle
      const rows = await db.all(
        sql`select r.categories_id as id, count(distinct p.id) as total, count(distinct case when p._status = 'published' then p.id end) as live from products_rels r join products p on p.id = r.parent_id where r.path = 'categories' and r.categories_id is not null and p.deleted_at is null group by r.categories_id`,
      )
      for (const r of rows) count.set(Number(r.id), { all: Number(r.total), live: Number(r.live) })
      return count
    } catch (e) {
      payload.logger.warn({
        msg: 'category counts: the SQL read failed, using the Local API',
        err: e,
      })
    }
  }
  const { docs } = await payload.find({
    collection: 'products',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { categories: true, _status: true },
  })
  for (const p of docs) {
    for (const id of new Set(idsIn(p.categories))) {
      const c = count.get(id) ?? { all: 0, live: 0 }
      c.all++
      if (p._status === 'published') c.live++
      count.set(id, c)
    }
  }
  return count
}

export async function loadCatalogWithMenu(
  payload: Payload,
): Promise<{ nodes: CatNode[]; manualMenus: number }> {
  const [cats, products, header, pages] = await Promise.all([
    payload.find({
      collection: 'categories',
      pagination: false,
      depth: 1,
      overrideAccess: true,
      sort: ['sortOrder', 'title'],
      select: {
        title: true,
        slug: true,
        kind: true,
        parent: true,
        sortOrder: true,
        image: true,
        layout: true,
      },
    }),
    productCounts(payload),
    payload.findGlobal({ slug: 'header', depth: 0, overrideAccess: true }).catch(() => null),
    payload.find({
      collection: 'pages',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { title: true, layout: true },
    }),
  ])

  const count = products

  const top = new Set<string>()
  const sub = new Set<string>()
  // Section items whose dropdown comes from the tree (lib/menuFromTree.server): all their categories are in the menu
  const autoTops = new Set<string>()
  const navItems = (header as { navItems?: NavItem[] } | null)?.navItems ?? []
  for (const item of navItems) {
    if (item.link?.url) top.add(item.link.url)
    if (item.link?.url && item.autoChildren !== false) autoTops.add(item.link.url)
    for (const c of item.children ?? []) if (c.link?.url) sub.add(c.link.url)
  }

  const usedOn = new Map<number, string[]>()
  for (const page of pages.docs) {
    const ids = new Set<number>()
    walk((page as { layout?: unknown }).layout, ids)
    for (const id of ids) usedOn.set(id, [...(usedOn.get(id) ?? []), page.title])
  }

  const sectionHref = new Map(
    cats.docs
      .filter((d) => d.kind === 'section')
      .map((d) => [d.id, categoryPath(d.slug ?? '', 'section')]),
  )
  const nodes: CatNode[] = cats.docs.map((d) => {
    const kind = (d.kind ?? 'category') as Kind
    const href = categoryPath(d.slug ?? '', kind)
    const img = d.image && typeof d.image === 'object' ? (d.image.url ?? null) : null
    return {
      id: d.id,
      title: d.title,
      slug: d.slug ?? '',
      kind,
      parent: idOf(d.parent),
      sortOrder: d.sortOrder ?? null,
      image: img,
      href,
      products: count.get(d.id)?.all ?? 0,
      live: count.get(d.id)?.live ?? 0,
      menu: top.has(href)
        ? 'top'
        : sub.has(href) ||
            (kind === 'category' && autoTops.has(sectionHref.get(idOf(d.parent) ?? -1) ?? ''))
          ? 'sub'
          : null,
      usedOn: usedOn.get(d.id) ?? [],
      landing: Array.isArray(d.layout) && d.layout.length > 0,
    }
  })
  const sectionUrls = new Set(sectionHref.values())
  const manualMenus = navItems.filter(
    (i) => i.autoChildren === false && sectionUrls.has(i.link?.url ?? ''),
  ).length
  return { nodes, manualMenus }
}

/** The order of one parent's children (ids in the new order); categories in the list move under that parent. */
export async function saveOrder(payload: Payload, parent: number | null, ids: number[]) {
  const all = await payload.find({
    collection: 'categories',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { kind: true, parent: true, sortOrder: true },
  })
  const byId = new Map(all.docs.map((d) => [d.id, d]))
  if (parent != null && byId.get(parent)?.kind !== 'section')
    throw new Error('Категорію можна покласти лише в розділ')
  let changed = 0
  for (const [i, id] of ids.entries()) {
    const d = byId.get(id)
    if (!d) continue
    const data: { sortOrder?: number; parent?: number | null } = {}
    if (d.sortOrder !== i) data.sortOrder = i
    // Only categories hang under a section; sections, brands and collections stay at the top
    if (d.kind === 'category' && idOf(d.parent) !== parent) data.parent = parent
    if (!Object.keys(data).length) continue
    await payload.update({ collection: 'categories', id, data, overrideAccess: true })
    changed++
  }
  return { changed }
}

/** The header menu's dropdowns follow the tree (see the file header). */
export async function syncMenu(payload: Payload) {
  const nodes = await loadCatalog(payload)
  const header = (await payload.findGlobal({ slug: 'header', depth: 0, overrideAccess: true })) as {
    navItems?: NavItem[]
  }
  const items = header.navItems ?? []
  let added = 0
  let sections = 0
  const navItems = items.map((item) => {
    const section = nodes.find((n) => n.kind === 'section' && n.href === item.link?.url)
    // Items with dropdowns from the tree follow it by themselves
    if (!section || item.autoChildren !== false) return item
    sections++
    const kids = nodes.filter((n) => n.parent === section.id && n.kind === 'category')
    const children = item.children ?? []
    const byUrl = new Map(children.map((c) => [c.link?.url ?? '', c]))
    const ordered = kids.map((k) => {
      const have = byUrl.get(k.href)
      if (have) return have
      added++
      return { link: { type: 'custom', url: k.href, label: k.title, newTab: false } }
    })
    const kidUrls = new Set(kids.map((k) => k.href))
    const others = children.filter((c) => !kidUrls.has(c.link?.url ?? ''))
    return { ...item, children: [...ordered, ...others].slice(0, 12) }
  })
  await payload.updateGlobal({
    slug: 'header',
    data: { navItems } as never,
    overrideAccess: true,
    depth: 0,
  })
  return { sections, added }
}
