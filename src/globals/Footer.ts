// Footer global: footer menu items (up to 6 links), admin-only edits.
import type { GlobalConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { link } from '@/fields/link'
import { revalidateGlobal } from './revalidateGlobal'

export const Footer: GlobalConfig = {
  slug: 'footer',
  label: 'Підвал',
  access: {
    read: () => true,
    update: adminOnly,
  },
  fields: [
    {
      name: 'navItems',
      type: 'array',
      label: 'Пункти меню',
      fields: [
        link({
          appearances: false,
        }),
      ],
      maxRows: 6,
    },
  ],
  hooks: {
    afterChange: [revalidateGlobal],
  },
}
