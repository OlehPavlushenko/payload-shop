// The shop's categories for the product form's «Бренд / Категорії / Підбірки» pickers (./index.tsx), read once per
// page (GET /api/categories: title, kind, parent), kept for a minute (a category added meanwhile shows up after it).
// Plain TypeScript, browser only.

export type Cat = { id: number; title: string; kind: string; parent: number | null }

/** Kinds that place a product in the shop's menu (the «Категорії» picker). */
export const MENU_KINDS = ['section', 'category']

const idOf = (v: unknown): number | null =>
  typeof v === 'number'
    ? v
    : v && typeof v === 'object'
      ? ((v as { id?: number }).id ?? null)
      : null

let loading: Promise<Cat[]> | null = null
let loadedAt = 0

export function loadCategories(): Promise<Cat[]> {
  if (loading && Date.now() - loadedAt > 60_000) loading = null
  if (!loading) loadedAt = Date.now()
  loading ??= fetch(
    '/api/categories?limit=1000&depth=0&sort=title&select[title]=true&select[kind]=true&select[parent]=true',
    { credentials: 'include' },
  )
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d: { docs: { id: number; title?: string; kind?: string; parent?: unknown }[] }) =>
      d.docs.map((c) => ({
        id: c.id,
        title: c.title ?? '',
        kind: c.kind ?? 'category',
        parent: idOf(c.parent),
      })),
    )
    .catch((e) => {
      loading = null // a later form may try again
      throw e
    })
  return loading
}

export { idOf }
