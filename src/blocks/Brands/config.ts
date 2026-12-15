// Brands block config: a row of brand logos with links (6 or 3 per row; muted = grey until hovered).
// Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const Brands: Block = {
  slug: 'brands',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/brands.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'BrandsBlock',
  labels: { singular: 'Бренди', plural: 'Бренди' },
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
      label: 'Надзаголовок',
      admin: {
        description: 'Маленький рядок над заголовком, напр. «Бестселери». Порожньо — без нього.',
      },
    },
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
        { name: 'linkUrl', type: 'text', label: 'Посилання', admin: { width: '30%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'columns',
          type: 'select',
          label: 'У ряд',
          defaultValue: '6',
          options: [
            { label: '6 логотипів', value: '6' },
            { label: '3 логотипи (великі)', value: '3' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'muted',
          type: 'checkbox',
          label: 'Сірі логотипи (кольорові при наведенні)',
          admin: { width: '50%' },
        },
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
            {
              name: 'logo',
              type: 'upload',
              relationTo: 'media',
              label: 'Логотип',
              admin: { width: '34%' },
            },
            { name: 'name', type: 'text', label: 'Назва', required: true, admin: { width: '33%' } },
            { name: 'url', type: 'text', label: 'Посилання', admin: { width: '33%' } },
          ],
        },
      ],
    },
    backgroundField,
  ],
}
