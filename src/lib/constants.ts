// Shop sort options (title shown in the UI, slug passed to the Payload sort); plain TypeScript.
export type SortFilterItem = {
  reverse: boolean
  slug: null | string
  title: string
}

export const defaultSort: SortFilterItem = {
  slug: null,
  reverse: false,
  title: 'За назвою (А–Я)',
}

export const sorting: SortFilterItem[] = [
  defaultSort,
  { slug: '-createdAt', reverse: true, title: 'Новинки' },
  { slug: 'priceInUAH', reverse: false, title: 'Спершу дешевші' }, // asc
  { slug: '-priceInUAH', reverse: true, title: 'Спершу дорожчі' },
]
