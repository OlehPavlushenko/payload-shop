// «Впізнаєте себе?» block config: a short self-check — 3–6 statements the visitor taps as «так», then a line
// that changes with the count and a button. Admin labels in Ukrainian; rendered by ./Component.tsx (client part
// ./SelfCheckClient.tsx).
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const SelfCheck: Block = {
  slug: 'selfCheck',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/selfCheck.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'SelfCheckBlock',
  labels: { singular: 'Впізнаєте себе?', plural: 'Впізнаєте себе?' },
  fields: [
    backgroundField,
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      name: 'items',
      type: 'array',
      label: 'Твердження',
      labels: { singular: 'Твердження', plural: 'Твердження' },
      minRows: 2,
      maxRows: 6,
      fields: [{ name: 'text', type: 'text', label: 'Твердження', required: true }],
    },
    {
      name: 'idle',
      type: 'text',
      label: 'Підказка, поки нічого не вибрано',
      admin: { description: 'Напр. «Натисніть на те, що про вас».' },
    },
    {
      name: 'result',
      type: 'text',
      label: 'Відповідь, коли вибрано хоча б одне',
      admin: {
        description:
          '{n} — скільки вибрано, {total} — скільки всього. Напр. «{n} з {total} — вам точно варто дочитати».',
      },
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
