// Category list block config («Популярні категорії»): a slider of chosen categories with photos (the
// category's first product photo when none is set). Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'
import { ACCENT_HINT } from '../shared/accentHint'

export const CategoryList: Block = {
  slug: 'categoryList',
  interfaceName: 'CategoryListBlock',
  labels: { singular: 'Список категорій', plural: 'Списки категорій' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'heading',
          type: 'text',
          label: 'Заголовок',
          admin: { width: '40%', description: ACCENT_HINT },
        },
        { name: 'linkLabel', type: 'text', label: 'Текст посилання', admin: { width: '30%' } },
        {
          name: 'linkUrl',
          type: 'text',
          label: 'Посилання',
          defaultValue: '/shop',
          admin: { width: '30%' },
        },
      ],
    },
    {
      name: 'items',
      type: 'array',
      label: 'Категорії',
      labels: { singular: 'Категорія', plural: 'Категорії' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'category',
              type: 'relationship',
              relationTo: 'categories',
              label: 'Категорія',
              required: true,
              admin: { width: '50%' },
            },
            {
              name: 'image',
              type: 'upload',
              relationTo: 'media',
              label: 'Фото',
              admin: {
                description: 'Якщо порожньо — фото першого товару категорії.',
                width: '50%',
              },
            },
          ],
        },
      ],
    },
  ],
}
