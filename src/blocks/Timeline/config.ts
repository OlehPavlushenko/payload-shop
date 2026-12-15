// Timeline block config (the theme's timeline section): eyebrow, heading and steps (year or number, title,
// text) and «Ілюстрація зліва» (growth: a grain that sprouts step by step as the page scrolls). Admin labels in
// Ukrainian; rendered by ./Component.tsx. No default value (empty = no picture), so no table rebuild in dev.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const Timeline: Block = {
  slug: 'timeline',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/timeline.webp',
  imageAltText: 'Як виглядає блок на сайті',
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
            {
              name: 'title',
              type: 'text',
              label: 'Заголовок',
              required: true,
              admin: { width: '70%' },
            },
          ],
        },
        { name: 'text', type: 'textarea', label: 'Текст' },
      ],
    },
    {
      name: 'visual',
      type: 'select',
      label: 'Ілюстрація зліва',
      options: [
        {
          label: 'Зерно проростає крок за кроком (зерно → паросток → захист → упаковка)',
          value: 'growth',
        },
      ],
      admin: {
        description:
          'Порожньо — ліворуч лише заголовок. Ілюстрація змінюється разом з етапом, до якого докрутив покупець.',
      },
    },
    backgroundField,
  ],
}
