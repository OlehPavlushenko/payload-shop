// The products a blog article mentions (plain TypeScript on the article's Lexical JSON): «Товари» blocks first, then
// /products/… links, in order. Used by the cover drawn from products (./articleCover.server), «Читайте в блозі» on
// the product page (./productArticles.server) and the post's cache hook (./hooks.server).
type Doc = Record<string, unknown>

/** Product ids (from blocks) and slugs (from links), each once, in the order they appear. */
export function mentions(content: unknown): { ids: number[]; slugs: string[] } {
  const ids: number[] = []
  const slugs: string[] = []
  const walk = (v: unknown, depth = 0) => {
    if (depth > 30 || !v || typeof v !== 'object') {
      if (typeof v === 'string')
        for (const m of v.matchAll(/\/products\/([a-z0-9-]+)/g)) slugs.push(m[1])
      return
    }
    const d = v as Doc
    if (d.blockType === 'articleProducts' && Array.isArray(d.products))
      for (const p of d.products)
        ids.push(typeof p === 'object' && p ? (p as { id: number }).id : (p as number))
    for (const x of Array.isArray(v) ? v : Object.values(d)) walk(x, depth + 1)
  }
  walk(content)
  return { ids: [...new Set(ids.filter((x) => typeof x === 'number'))], slugs: [...new Set(slugs)] }
}
