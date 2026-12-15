// «Welcome і кваліфікації» block config: the company's welcome programme for newcomers (condition and gift) and
// the qualification ladder (name, points, months in a row, gift) with the period and a note that the company sets
// the terms. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const Ladder: Block = {
  slug: 'ladder',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/ladder.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'LadderBlock',
  labels: { singular: 'Welcome і кваліфікації', plural: 'Welcome і кваліфікації' },
  fields: [
    backgroundField,
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      name: 'welcome',
      type: 'group',
      label: 'Welcome-програма',
      fields: [
        { name: 'title', type: 'text', label: 'Назва' },
        {
          name: 'condition',
          type: 'text',
          label: 'Умова',
          admin: { description: 'Напр. «80 балів 3 місяці поспіль після активації».' },
        },
        { name: 'gift', type: 'text', label: 'Подарунок' },
        { name: 'text', type: 'textarea', label: 'Опис' },
        { name: 'image', type: 'upload', relationTo: 'media', label: 'Фото подарунка' },
      ],
    },
    {
      name: 'ranks',
      type: 'array',
      label: 'Кваліфікації (від першої до найвищої)',
      labels: { singular: 'Кваліфікація', plural: 'Кваліфікації' },
      maxRows: 8,
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', type: 'text', label: 'Назва', required: true, admin: { width: '34%' } },
            { name: 'points', type: 'text', label: 'Оборот, балів', admin: { width: '22%' } },
            {
              name: 'months',
              type: 'text',
              label: 'Утримати',
              admin: { width: '22%', description: 'Напр. «3 міс.»' },
            },
            { name: 'gift', type: 'text', label: 'Подарунок', admin: { width: '22%' } },
          ],
        },
      ],
    },
    {
      name: 'period',
      type: 'text',
      label: 'Період програми',
      admin: { description: 'Напр. «1 березня 2026 — 28 лютого 2027».' },
    },
    { name: 'note', type: 'text', label: 'Примітка' },
  ],
}
