// «Фільтри каталогу» global (Налаштування): the manager's setup of the catalogue and search filters — the groups
// in order (drag rows), each with its look, how many options show first, folded, in the quick chips above the
// grid, on/off; and what to do with options that have no products under the current choice (grey «0» or hide);
// on desktops a left column or a bar above the grid (layout).
// An empty list means the built-in defaults (lib/filterConfig). Admin-only edits; the storefront cache is dropped
// on save (revalidateGlobal).
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'
import { DEFAULT_FILTERS, DISPLAYS, SOURCES } from '@/lib/filterConfig'

import { revalidateGlobal } from './revalidateGlobal'

export const CatalogFilters: GlobalConfig = {
  slug: 'catalog-filters',
  label: 'Фільтри каталогу',
  access: { read: () => true, update: allow('content') },
  admin: {
    description:
      'Які фільтри бачать покупці в каталозі й пошуку, в якому порядку і як. Порожній список — стандартний набір. Значення без товарів у поточному каталозі не показуються взагалі.',
  },
  fields: [
    {
      name: 'groups',
      type: 'array',
      label: 'Групи фільтрів',
      labels: { singular: 'групу', plural: 'Групи' },
      // A new shop starts with the standard set, ready to reorder and change
      defaultValue: DEFAULT_FILTERS.groups.map((g) => ({
        source: g.source,
        display: g.display,
        initial: g.initial,
        collapsed: g.collapsed,
        quick: g.quick,
        enabled: true,
      })),
      admin: {
        description:
          'Перетягніть рядок, щоб змінити порядок. Групи, яких немає у списку, не показуються.',
        initCollapsed: true,
        components: { RowLabel: '@/components/admin/FilterGroupLabel#FilterGroupLabel' },
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'source',
              type: 'select',
              label: 'Параметр',
              required: true,
              options: SOURCES.map(({ value, label }) => ({ value, label })),
              admin: { width: '34%' },
            },
            {
              name: 'display',
              type: 'select',
              label: 'Вигляд',
              options: DISPLAYS,
              admin: {
                width: '33%',
                description:
                  'Ціна — завжди повзунок; наявність і знижки — перемикач або чекбокс; рейтинг — зірки. Невідповідний вигляд замінюється на перший можливий.',
              },
            },
            {
              name: 'label',
              type: 'text',
              label: 'Назва на сайті',
              admin: { width: '33%', placeholder: 'Як у параметра' },
            },
          ],
        },
        {
          name: 'variantType',
          type: 'text',
          label: 'Тип варіанта',
          admin: {
            condition: (_, sibling) => sibling?.source === 'variant',
            description: 'Колір, Розмір, Обʼєм… — з «Типів варіантів» товарів.',
            components: { Field: '@/components/admin/VariantTypeSelect#VariantTypeSelect' },
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'initial',
              type: 'number',
              label: 'Показати спершу',
              defaultValue: 6,
              min: 2,
              max: 30,
              admin: { width: '25%', description: 'Решта — під «Показати ще».' },
            },
            { name: 'collapsed', type: 'checkbox', label: 'Згорнута', admin: { width: '25%' } },
            {
              name: 'quick',
              type: 'checkbox',
              label: 'У швидких чіпах над товарами',
              admin: {
                width: '25%',
                description: 'Найпопулярніші значення (для ціни — готові діапазони).',
              },
            },
            {
              name: 'enabled',
              type: 'checkbox',
              label: 'Увімкнена',
              defaultValue: true,
              admin: { width: '25%' },
            },
          ],
        },
      ],
    },
    {
      // No schema default (a default would rebuild the table): empty = the column (lib/filterConfig)
      name: 'layout',
      type: 'radio',
      label: 'Де фільтри на компʼютері',
      options: [
        { value: 'sidebar', label: 'Колонка зліва (зручно, коли груп багато)' },
        {
          value: 'top',
          label: 'Рядок над товарами (більше місця для карток; кожна група — випадаюче вікно)',
        },
      ],
      admin: {
        description: 'На телефонах і планшетах фільтри завжди відкриваються кнопкою «Фільтри».',
      },
    },
    {
      name: 'zero',
      type: 'radio',
      label: 'Варіанти, яких немає при поточному виборі',
      defaultValue: 'grey',
      options: [
        { value: 'grey', label: 'Показувати сірим з «0» (список не стрибає)' },
        { value: 'hide', label: 'Ховати' },
      ],
      admin: {
        description:
          'Те, що нічого не змінює (напр. «В наявності», коли в наявності все), ховається завжди.',
      },
    },
  ],
  hooks: { afterChange: [revalidateGlobal] },
}
