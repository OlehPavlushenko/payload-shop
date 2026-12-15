// Stats block config (the theme's stats section): eyebrow, heading, text and key figures (value, label,
// note). Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const Stats: Block = {
  slug: 'stats',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/stats.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'StatsBlock',
  labels: { singular: 'Цифри', plural: 'Цифри' },
  fields: [
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      name: 'items',
      type: 'array',
      label: 'Показники',
      labels: { singular: 'Показник', plural: 'Показники' },
      maxRows: 4,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'value',
              type: 'text',
              label: 'Значення',
              required: true,
              admin: { width: '30%' },
            },
            {
              name: 'label',
              type: 'text',
              label: 'Підпис',
              required: true,
              admin: { width: '70%' },
            },
          ],
        },
        { name: 'note', type: 'text', label: 'Примітка' },
      ],
    },
    backgroundField,
  ],
}
