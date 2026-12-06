// «Кому підійде» block config: three honest lists side by side — who it suits, who it does not, and what we do
// not promise. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

const list = (name: string, label: string) => ({
  name,
  type: 'array' as const,
  label,
  labels: { singular: 'Пункт', plural: 'Пункти' },
  maxRows: 6,
  fields: [{ name: 'text', type: 'text' as const, label: 'Пункт', required: true }],
})

export const FitCheck: Block = {
  slug: 'fitCheck',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/fitCheck.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'FitCheckBlock',
  labels: { singular: 'Кому підійде', plural: 'Кому підійде' },
  fields: [
    backgroundField,
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    { name: 'yesTitle', type: 'text', label: 'Заголовок «підійде»' },
    list('yes', 'Кому підійде'),
    { name: 'noTitle', type: 'text', label: 'Заголовок «не підійде»' },
    list('no', 'Кому не підійде'),
    { name: 'promiseTitle', type: 'text', label: 'Заголовок «не обіцяємо»' },
    list('promises', 'Чого ми не обіцяємо'),
  ],
}
