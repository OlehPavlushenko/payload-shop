// Header global: announcement bar messages, the main menu (items with optional dropdown links),
// the running line of benefits under the menu, and popular search terms. Admin-only edits; the storefront
// cache is dropped on save (revalidateGlobal). Text fields accept **bold** for emphasis.
import type { GlobalConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { link } from '@/fields/link'
import { revalidateGlobal } from './revalidateGlobal'

const boldHint = 'Можна виділити слова: **жирним**.'

export const Header: GlobalConfig = {
  slug: 'header',
  label: 'Шапка',
  access: {
    read: () => true,
    update: adminOnly,
  },
  fields: [
    {
      name: 'logo',
      type: 'upload',
      label: 'Логотип',
      relationTo: 'media',
      admin: { description: 'PNG або SVG з прозорим фоном. Без логотипу показується назва магазину.' },
    },
    {
      name: 'announcements',
      type: 'array',
      label: 'Рядок оголошень',
      labels: { singular: 'Оголошення', plural: 'Оголошення' },
      admin: { description: `Зелений рядок над шапкою; кілька повідомлень змінюють одне одне. ${boldHint}` },
      fields: [
        { name: 'text', type: 'text', label: 'Текст', required: true },
        { name: 'url', type: 'text', label: 'Посилання (необовʼязково)' },
      ],
      maxRows: 5,
    },
    {
      name: 'navItems',
      type: 'array',
      label: 'Пункти меню',
      labels: { singular: 'Пункт меню', plural: 'Пункти меню' },
      fields: [
        link({ appearances: false }),
        {
          name: 'children',
          type: 'array',
          label: 'Випадаюче меню',
          labels: { singular: 'Посилання', plural: 'Посилання' },
          fields: [link({ appearances: false })],
          maxRows: 12,
        },
      ],
      maxRows: 8,
    },
    {
      name: 'marquee',
      type: 'array',
      label: 'Біжучий рядок',
      labels: { singular: 'Фраза', plural: 'Фрази' },
      admin: { description: `Переваги магазину під меню. ${boldHint}` },
      fields: [{ name: 'text', type: 'text', label: 'Текст', required: true }],
      maxRows: 10,
    },
    {
      name: 'searchTerms',
      type: 'array',
      label: 'Популярні запити',
      labels: { singular: 'Запит', plural: 'Запити' },
      admin: { description: 'Підказки під полем пошуку.' },
      fields: [{ name: 'term', type: 'text', label: 'Запит', required: true }],
      maxRows: 8,
    },
  ],
  hooks: {
    afterChange: [revalidateGlobal],
  },
}
