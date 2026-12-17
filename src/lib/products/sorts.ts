// The admin products list's orders («Порядок», ?sort=): by name by default, so changing prices (in the row or by
// «±%») never moves rows; recently changed, cheaper or dearer first on choice. Shared by ProductsList (server, the
// Payload sort) and ProductFilters (client, the select) — no server imports here.

export type ProductSort = { key: string; label: string; sort: string[] }

export const PRODUCT_SORTS: ProductSort[] = [
  { key: '', label: 'Назва А–Я', sort: ['title', 'id'] },
  { key: 'new', label: 'Нещодавно змінені', sort: ['-updatedAt', '-id'] },
  // tie-breaks run the same way as the sort (.claude/rules/sqlite-scale)
  { key: 'cheap', label: 'Спершу дешевші', sort: ['priceInUAH', 'id'] },
  { key: 'dear', label: 'Спершу дорожчі', sort: ['-priceInUAH', '-id'] },
]

/** The order for a ?sort= value (an unknown one = by name). */
export const findProductSort = (key: string | undefined): ProductSort =>
  PRODUCT_SORTS.find((s) => s.key === key) ?? PRODUCT_SORTS[0]
