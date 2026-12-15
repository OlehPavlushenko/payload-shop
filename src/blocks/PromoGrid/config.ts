// Promo grid block config (the theme's promo-grid, "row" arrangement): a heading and up to 4 cards (image,
// eyebrow, heading, text, link) stacked (text under the image) or overlaid (text on the image). Admin
// labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const PromoGrid: Block = {
  slug: 'promoGrid',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/promoGrid.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'PromoGridBlock',
  labels: { singular: 'Промо-картки', plural: 'Промо-картки' },
  fields: [
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    {
      type: 'row',
      fields: [
        {
          name: 'cardLayout',
          type: 'select',
          label: 'Вигляд карток',
          defaultValue: 'stacked',
          options: [
            { label: 'Текст під фото', value: 'stacked' },
            { label: 'Текст на фото', value: 'overlay' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'ratio',
          type: 'select',
          label: 'Пропорції фото',
          defaultValue: '4/3',
          options: [
            { label: '1:1', value: '1' },
            { label: '4:3', value: '4/3' },
            { label: '4:5', value: '4/5' },
            { label: '16:9', value: '16/9' },
          ],
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'items',
      type: 'array',
      label: 'Картки',
      labels: { singular: 'Картка', plural: 'Картки' },
      maxRows: 4,
      fields: [
        { name: 'image', type: 'upload', relationTo: 'media', label: 'Фото', required: true },
        {
          type: 'row',
          fields: [
            { name: 'eyebrow', type: 'text', label: 'Надзаголовок', admin: { width: '50%' } },
            {
              name: 'heading',
              type: 'text',
              label: 'Заголовок',
              admin: { width: '50%', description: ACCENT_HINT },
            },
          ],
        },
        { name: 'text', type: 'text', label: 'Текст' },
        {
          type: 'row',
          fields: [
            {
              name: 'buttonLabel',
              type: 'text',
              label: 'Текст посилання',
              admin: { width: '50%' },
            },
            { name: 'url', type: 'text', label: 'Посилання', admin: { width: '50%' } },
          ],
        },
      ],
    },
    backgroundField,
  ],
}
