// Comparison block config: two options side by side (e.g. «Покупець» ↔ «Партнер CHOICE»): the intro, the two
// column titles (the second is highlighted, with an optional badge), rows of a label and two values («+» shows a
// tick, «-» a dash, anything else as text), a button under the highlighted column and a small note.
// Rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const Comparison: Block = {
  slug: 'comparison',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/comparison.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'ComparisonBlock',
  labels: { singular: 'Порівняння', plural: 'Порівняння' },
  fields: [
    backgroundField,
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      type: 'row',
      fields: [
        {
          name: 'leftTitle',
          type: 'text',
          label: 'Ліва колонка',
          required: true,
          admin: { width: '50%' },
        },
        { name: 'leftNote', type: 'text', label: 'Підпис лівої', admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'rightTitle',
          type: 'text',
          label: 'Права колонка (виділена)',
          required: true,
          admin: { width: '50%' },
        },
        { name: 'rightNote', type: 'text', label: 'Підпис правої', admin: { width: '50%' } },
      ],
    },
    {
      name: 'rightBadge',
      type: 'text',
      label: 'Значок над правою колонкою',
      admin: { description: 'Напр. «Вигідніше».' },
    },
    {
      name: 'rows',
      type: 'array',
      label: 'Рядки',
      labels: { singular: 'Рядок', plural: 'Рядки' },
      admin: { description: '«+» — галочка, «-» — риска, інше — текст.' },
      fields: [
        { name: 'label', type: 'text', label: 'Що порівнюємо', required: true },
        {
          type: 'row',
          fields: [
            { name: 'left', type: 'text', label: 'Ліва', admin: { width: '50%' } },
            { name: 'right', type: 'text', label: 'Права', admin: { width: '50%' } },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'buttonLabel',
          type: 'text',
          label: 'Кнопка під правою колонкою',
          admin: { width: '50%' },
        },
        { name: 'buttonUrl', type: 'text', label: 'Посилання', admin: { width: '50%' } },
      ],
    },
    { name: 'note', type: 'text', label: 'Примітка під таблицею' },
  ],
}
