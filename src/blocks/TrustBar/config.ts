// Trust bar block config: a band of short promises (icon, title, text), e.g. delivery and guarantees.
// Admin labels in Ukrainian; rendered by ./Component.tsx; icon names from ../shared/iconOptions.
import type { Block } from 'payload'

import { iconOptions } from '../shared/iconOptions'

export const TrustBar: Block = {
  slug: 'trustBar',
  interfaceName: 'TrustBarBlock',
  labels: { singular: 'Смуга переваг', plural: 'Смуги переваг' },
  fields: [
    {
      name: 'items',
      type: 'array',
      label: 'Пункти',
      labels: { singular: 'Пункт', plural: 'Пункти' },
      maxRows: 6,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'icon',
              type: 'select',
              label: 'Іконка',
              options: iconOptions,
              defaultValue: 'check',
              admin: { width: '33%' },
            },
            { name: 'title', type: 'text', label: 'Заголовок', required: true, admin: { width: '33%' } },
            { name: 'text', type: 'text', label: 'Текст', admin: { width: '34%' } },
          ],
        },
      ],
    },
  ],
}
