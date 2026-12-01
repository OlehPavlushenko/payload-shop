// Brands block config: a row of brand logos with links. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

export const Brands: Block = {
  slug: 'brands',
  interfaceName: 'BrandsBlock',
  labels: { singular: 'Бренди', plural: 'Бренди' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'heading', type: 'text', label: 'Заголовок', admin: { width: '40%' } },
        { name: 'linkLabel', type: 'text', label: 'Текст посилання', admin: { width: '30%' } },
        { name: 'linkUrl', type: 'text', label: 'Посилання', admin: { width: '30%' } },
      ],
    },
    {
      name: 'items',
      type: 'array',
      label: 'Бренди',
      labels: { singular: 'Бренд', plural: 'Бренди' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'logo', type: 'upload', relationTo: 'media', label: 'Логотип', admin: { width: '34%' } },
            { name: 'name', type: 'text', label: 'Назва', required: true, admin: { width: '33%' } },
            { name: 'url', type: 'text', label: 'Посилання', admin: { width: '33%' } },
          ],
        },
      ],
    },
  ],
}
