// FAQ block config: eyebrow, heading, text and a button beside (split) or above (stacked, centered) the
// questions with answers (accordion); the first may start open; optional band background. Admin labels in
// Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const Faq: Block = {
  slug: 'faq',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/faq.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'FaqBlock',
  labels: { singular: 'Часті запитання', plural: 'Часті запитання' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'layout',
          type: 'select',
          label: 'Розкладка',
          defaultValue: 'split',
          options: [
            { label: 'Поруч (текст ліворуч)', value: 'split' },
            { label: 'Одна колонка по центру', value: 'stacked' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'openFirst',
          type: 'checkbox',
          label: 'Перше питання відкрите',
          admin: { width: '50%' },
        },
      ],
    },
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      type: 'row',
      fields: [
        { name: 'buttonLabel', type: 'text', label: 'Текст кнопки', admin: { width: '50%' } },
        { name: 'buttonUrl', type: 'text', label: 'Посилання кнопки', admin: { width: '50%' } },
      ],
    },
    {
      name: 'questions',
      type: 'array',
      label: 'Запитання',
      labels: { singular: 'Запитання', plural: 'Запитання' },
      fields: [
        { name: 'question', type: 'text', label: 'Запитання', required: true },
        { name: 'answer', type: 'textarea', label: 'Відповідь', required: true },
      ],
    },
    backgroundField,
  ],
}
