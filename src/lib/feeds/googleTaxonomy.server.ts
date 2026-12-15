// Google's product taxonomy (google_product_category) for the marketplace category mapping: the official list
// «id - Path > To > Category» (google-taxonomy.en-US.txt beside this file, version in its first line; Google publishes
// no Ukrainian one, the ids are the same in every language). Read once and kept in memory; searched by the admin's
// category picker (GET /api/categories/google-taxonomy) and used for labels. Uses node:fs. Server only.
import { readFileSync } from 'node:fs'
import path from 'node:path'

export type TaxonomyEntry = { id: number; path: string }

let cache: { list: TaxonomyEntry[]; byId: Map<number, string> } | null = null

function load() {
  if (cache) return cache
  const file = path.join(process.cwd(), 'src/lib/feeds/google-taxonomy.en-US.txt')
  const list: TaxonomyEntry[] = []
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^(\d+) - (.+)$/.exec(line.trim())
    if (m) list.push({ id: Number(m[1]), path: m[2]! })
  }
  cache = { list, byId: new Map(list.map((e) => [e.id, e.path])) }
  return cache
}

export const taxonomyPath = (id: number | null | undefined): string | null =>
  id ? (load().byId.get(id) ?? null) : null

/** Entries whose path has every typed word (or the typed id), the shortest paths (the broader ones) first. */
export function searchTaxonomy(query: string, limit = 20): TaxonomyEntry[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const { list, byId } = load()
  if (/^\d+$/.test(q)) {
    const hit = byId.get(Number(q))
    return hit ? [{ id: Number(q), path: hit }] : []
  }
  const words = q.split(/\s+/).filter(Boolean)
  return list
    .filter((e) => {
      const p = e.path.toLowerCase()
      return words.every((w) => p.includes(w))
    })
    .sort(
      (a, b) => a.path.split('>').length - b.path.split('>').length || a.path.localeCompare(b.path),
    )
    .slice(0, limit)
}
