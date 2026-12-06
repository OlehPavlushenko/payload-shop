// Category index block config (the theme's main-list-collections, editorial layout): every category with
// products as a wide row — number, title, description, count, four product thumbnails, «До категорії →»; split into
// pages (perPage) with section chips and a search when there are many. Admin labels in Ukrainian; rendered by
// ./Component.tsx.
import type { Block } from 'payload'

export const CategoryIndex: Block = {
  slug: 'categoryIndex',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/categoryIndex.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'CategoryIndexBlock',
  labels: { singular: 'Усі категорії (список)', plural: 'Усі категорії (список)' },
  fields: [
    {
      name: 'hidden',
      type: 'text',
      label: 'Не показувати (slug через кому)',
      admin: { description: 'Напр. службові добірки.' },
    },
    {
      name: 'perPage',
      type: 'number',
      label: 'Категорій на сторінці',
      defaultValue: 12,
      min: 4,
      max: 60,
      admin: { description: 'Решта — на наступних сторінках (1 2 3 … Далі).' },
    },
  ],
}
