// Sort options of the shop / category page, as in the theme's collection sort: the label in the select, the
// ?sort= value and the Payload sort. The default («Найвідповідніші») is the catalog's own order (import order).
// Plain TypeScript, shared by the shop page and SortSelect.
export type SortOption = { value: string; label: string; sort: string }

export const sortOptions: SortOption[] = [
  { value: '', label: 'Найвідповідніші', sort: 'createdAt' },
  { value: 'title', label: 'За назвою, А–Я', sort: 'title' },
  { value: '-title', label: 'За назвою, Я–А', sort: '-title' },
  { value: 'priceInUAH', label: 'Ціна: від низької', sort: 'priceInUAH' },
  { value: '-priceInUAH', label: 'Ціна: від високої', sort: '-priceInUAH' },
  { value: '-createdAt', label: 'Новинки', sort: '-createdAt' },
]

export const findSort = (value: string | undefined) =>
  sortOptions.find((o) => o.value === (value ?? '')) ?? sortOptions[0]
