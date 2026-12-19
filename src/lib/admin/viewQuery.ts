// The part of a list's address that a saved view keeps (components/admin/ui/SavedViews, «Мої вигляди»): the list's
// tab, search and filter keys, sorted, empty ones and the default tab dropped — so the same list always gives the same
// text; the saved view's shape and its preference key. Plain TypeScript (the lists call it on the server).

export type SavedView = { name: string; query: string }
export type SavedViewsList = 'orders' | 'products'

/** Payload's preference holding a person's views of a list */
export const savedViewsKey = (list: SavedViewsList) => `saved-views-${list}`

/** The open list's part that a view keeps: the given keys from the address, sorted, without empty ones. */
export function viewQuery(
  params: Record<string, string | string[] | undefined> | undefined,
  keys: readonly string[],
): string {
  const p = new URLSearchParams()
  for (const k of [...keys].sort()) {
    const raw = params?.[k]
    const v = Array.isArray(raw) ? raw[0] : raw
    if (v && !(k === 'tab' && v === 'all')) p.set(k, v)
  }
  return p.toString()
}
