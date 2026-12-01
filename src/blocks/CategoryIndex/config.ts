// Category index block config (the theme's main-list-collections, editorial layout): every category with
// products as a wide row — number, title, description, count, four product thumbnails, «До категорії →».
// Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

export const CategoryIndex: Block = {
  slug: 'categoryIndex',
  interfaceName: 'CategoryIndexBlock',
  labels: { singular: 'Усі категорії (список)', plural: 'Усі категорії (список)' },
  fields: [
    {
      name: 'hidden',
      type: 'text',
      label: 'Не показувати (slug через кому)',
      admin: { description: 'Напр. службові добірки.' },
    },
  ],
}
