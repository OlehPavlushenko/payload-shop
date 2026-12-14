// «Панель пошуку» global (Контент, next to «Шапка й меню»; admin pass 2026-12-14 moved it out of «Попапи, колесо,
// пошук»): what the search panel shows before the buyer types — quick links, a «Часто купують» category and a row of
// categories. Read by /next/search and the /search page. Data moved from promo.search by the migration
// 20261214_120000_search_panel_cookie_banner. Content editors; the storefront cache is dropped on save.
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'

import { revalidateGlobal } from './revalidateGlobal'

export const SearchPanel: GlobalConfig = {
  slug: 'search-panel',
  label: 'Панель пошуку',
  access: { read: () => true, update: allow('content') },
  admin: {
    description: 'Що видно в пошуку, поки покупець ще нічого не ввів. Підказки під полем пошуку («Популярні запити») — у «Шапка й меню».',
  },
  fields: [
    {
      name: 'quickLinks',
      type: 'array',
      label: 'Швидкі посилання',
      labels: { singular: 'Посилання', plural: 'Посилання' },
      maxRows: 8,
      admin: { initCollapsed: true, components: { RowLabel: '@/components/admin/MarketingRows#LinkRow' } },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'label', type: 'text', label: 'Назва', required: true },
            { name: 'url', type: 'text', label: 'Адреса', required: true },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'productsHeading', type: 'text', label: 'Заголовок товарів', defaultValue: 'Часто купують' },
        { name: 'productsLimit', type: 'number', label: 'Скільки товарів', min: 1, max: 12, defaultValue: 6 },
      ],
    },
    { name: 'productsCategory', type: 'relationship', label: 'Товари з категорії', relationTo: 'categories' },
    { name: 'categoriesHeading', type: 'text', label: 'Заголовок категорій', defaultValue: 'Категорії' },
    { name: 'categories', type: 'relationship', label: 'Категорії', relationTo: 'categories', hasMany: true, maxRows: 10 },
  ],
  hooks: { afterChange: [revalidateGlobal] },
}
