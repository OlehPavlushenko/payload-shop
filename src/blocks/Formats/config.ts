// «Формати співпраці» block config: 2–4 cards (icon, title, text, «що потрібно», «що отримуєте», an optional
// badge on one card) and a common button. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'
import { iconOptions } from '../shared/iconOptions'

export const Formats: Block = {
  slug: 'formats',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/formats.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'FormatsBlock',
  labels: { singular: 'Формати співпраці', plural: 'Формати співпраці' },
  fields: [
    backgroundField,
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      name: 'cards',
      type: 'array',
      label: 'Формати',
      labels: { singular: 'Формат', plural: 'Формати' },
      minRows: 2,
      maxRows: 4,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'icon',
              type: 'select',
              label: 'Іконка',
              options: iconOptions,
              admin: { width: '30%' },
            },
            {
              name: 'title',
              type: 'text',
              label: 'Назва',
              required: true,
              admin: { width: '45%' },
            },
            {
              name: 'badge',
              type: 'text',
              label: 'Значок',
              admin: { width: '25%', description: 'Напр. «Найчастіше».' },
            },
          ],
        },
        { name: 'text', type: 'textarea', label: 'Опис' },
        {
          type: 'row',
          fields: [
            { name: 'needs', type: 'text', label: 'Що потрібно', admin: { width: '50%' } },
            { name: 'gets', type: 'text', label: 'Що отримуєте', admin: { width: '50%' } },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'buttonLabel', type: 'text', label: 'Кнопка', admin: { width: '50%' } },
        { name: 'buttonUrl', type: 'text', label: 'Посилання', admin: { width: '50%' } },
      ],
    },
  ],
}
