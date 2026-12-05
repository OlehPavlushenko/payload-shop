// Timeline block config (the theme's timeline section): eyebrow, heading and steps (year or number, title,
// text). Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const Timeline: Block = {
  slug: 'timeline',
  interfaceName: 'TimelineBlock',
  labels: { singular: 'Етапи (таймлайн)', plural: 'Етапи (таймлайн)' },
  fields: [
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    {
      name: 'steps',
      type: 'array',
      label: 'Етапи',
      labels: { singular: 'Етап', plural: 'Етапи' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'year', type: 'text', label: 'Рік або номер', admin: { width: '30%' } },
            { name: 'title', type: 'text', label: 'Заголовок', required: true, admin: { width: '70%' } },
          ],
        },
        { name: 'text', type: 'textarea', label: 'Текст' },
      ],
    },
    backgroundField,
  ],
}
