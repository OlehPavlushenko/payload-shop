// Product list block config: products of one category as a slider, a grid, or a banner (image + text beside
// four products). Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'

export const ProductList: Block = {
  slug: 'productList',
  interfaceName: 'ProductListBlock',
  labels: { singular: 'Список товарів', plural: 'Списки товарів' },
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
      label: 'Надзаголовок',
      admin: { description: 'Маленький рядок над заголовком, напр. «Бестселери». Порожньо — без нього.' },
    },
    {
      type: 'row',
      fields: [
        { name: 'heading', type: 'text', label: 'Заголовок', admin: { width: '50%' } },
        { name: 'linkLabel', type: 'text', label: 'Текст посилання', admin: { width: '50%' } },
      ],
    },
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
          name: 'layout',
          type: 'select',
          label: 'Вигляд',
          defaultValue: 'slider',
          options: [
            { label: 'Слайдер', value: 'slider' },
            { label: 'Сітка', value: 'grid' },
            { label: 'Банер + товари', value: 'banner' },
          ],
          admin: { width: '25%' },
        },
        {
          name: 'limit',
          type: 'number',
          label: 'Кількість',
          defaultValue: 8,
          min: 1,
          max: 24,
          admin: { width: '25%' },
        },
      ],
    },
    {
      name: 'text',
      type: 'textarea',
      label: 'Текст банера',
      admin: { condition: (_, s) => s?.layout === 'banner' },
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      label: 'Зображення банера',
      admin: { condition: (_, s) => s?.layout === 'banner' },
    },
    backgroundField,
  ],
}
