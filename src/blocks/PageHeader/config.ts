// Page header block config (the theme's page-header section): a light-green band with breadcrumbs, the
// page's h1, an intro text and optional chips (links). Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'
import { ACCENT_HINT } from '../shared/accentHint'

export const PageHeader: Block = {
  slug: 'pageHeader',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/pageHeader.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'PageHeaderBlock',
  labels: { singular: 'Шапка сторінки', plural: 'Шапки сторінок' },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: 'Заголовок (h1)',
      admin: { description: `Порожньо — назва сторінки. ${ACCENT_HINT}` },
    },
    { name: 'text', type: 'textarea', label: 'Вступний текст' },
    { name: 'breadcrumbs', type: 'checkbox', label: 'Показати хлібні крихти', defaultValue: true },
    {
      name: 'chips',
      type: 'array',
      label: 'Посилання-чипи',
      labels: { singular: 'Чип', plural: 'Чипи' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'label',
              type: 'text',
              label: 'Текст',
              required: true,
              admin: { width: '50%' },
            },
            {
              name: 'url',
              type: 'text',
              label: 'Посилання',
              required: true,
              admin: { width: '50%' },
            },
          ],
        },
      ],
    },
  ],
}
