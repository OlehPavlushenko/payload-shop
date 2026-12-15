// «Експерименти» (A/B tests, app «abTests»): a hypothesis, what B changes — sections of one page (a page or a
// category landing: each section is shown to both, only A or only B; components/admin/AbSections) or one theme option
// site-wide — the share of visitors in B and the goal. Started, paused, finished and applied from the panel on top
// (components/admin/AbPanel → POST /api/ab-tests/:id/manage, lib/ab.server), which also shows the results. One running
// test per page (and one theme test) at a time. Every change refreshes the storefront's list (tag ab-tests). Uses
// access/roles, lib/ab, lib/ab.server.
import type { CollectionConfig } from 'payload'
import { ValidationError } from 'payload'

import { allow } from '@/access/roles'
import { AB_GOALS, AB_STATUS, AB_THEME_OPTIONS } from '@/lib/ab'

export const AbTests: CollectionConfig = {
  slug: 'ab-tests',
  labels: { singular: 'Експеримент', plural: 'Експерименти' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'kind', 'goal', 'startedAt'],
    description:
      'Перевірка гіпотез: половина відвідувачів бачить варіант A (як зараз), половина — B. Правила: спершу запишіть гіпотезу, одна перевірка на сторінку, не зупиняйте раніше ніж за 2 тижні.',
  },
  defaultSort: '-createdAt',
  access: {
    read: allow('analytics'),
    create: allow('analytics'),
    update: allow('analytics'),
    delete: allow('analytics'),
  },
  endpoints: [
    {
      // The page's / landing's sections for the picker (components/admin/AbSections)
      path: '/sections',
      method: 'get',
      handler: async (req) => {
        const { can } = await import('@/access/roles')
        if (!can(req.user, 'analytics')) return Response.json({ ok: false }, { status: 403 })
        const page = Number(req.searchParams.get('page'))
        const category = Number(req.searchParams.get('category'))
        const owner =
          Number.isInteger(page) && page > 0
            ? { collection: 'pages' as const, id: page }
            : Number.isInteger(category) && category > 0
              ? { collection: 'categories' as const, id: category }
              : null
        if (!owner) return Response.json({ ok: true, sections: [] })
        const { sectionsOf } = await import('@/lib/admin/sections.server')
        const sections = await sectionsOf(req.payload, owner).catch(() => [])
        return Response.json({ ok: true, sections })
      },
    },
    {
      path: '/:id/manage',
      method: 'post',
      handler: async (req) => (await import('@/lib/ab.server')).manageEndpoint(req),
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, req, originalDoc }) => {
        const kind = data.kind ?? originalDoc?.kind
        if (kind === 'sections' && !data.page && !data.category) {
          throw new ValidationError(
            {
              errors: [
                {
                  path: 'page',
                  message: 'Оберіть сторінку або категорію, на якій перевіряєте секції.',
                },
              ],
            },
            req.t,
          )
        }
        if (kind === 'theme' && !data.themeB) {
          throw new ValidationError(
            { errors: [{ path: 'themeB', message: 'Оберіть, що змінює варіант B.' }] },
            req.t,
          )
        }
        return data
      },
    ],
    afterChange: [
      async ({ req }) => {
        if (req.context?.disableRevalidate) return
        const { refreshAb } = await import('@/lib/ab.server')
        refreshAb()
      },
    ],
    afterDelete: [
      async () => {
        const { refreshAb } = await import('@/lib/ab.server')
        refreshAb()
      },
    ],
  },
  fields: [
    // Status, buttons, preview links and the results
    {
      name: 'panel',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/AbPanel#AbPanel' } },
    },
    { name: 'title', type: 'text', label: 'Назва', required: true },
    {
      name: 'hypothesis',
      type: 'textarea',
      label: 'Гіпотеза',
      required: true,
      admin: {
        description:
          'Якщо <зміна>, то <що покращиться>, бо <чому>. Напр.: «Якщо першим блоком показати відгуки, то замовлень стане більше, бо новим покупцям бракує довіри».',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          label: 'Що змінює B',
          required: true,
          defaultValue: 'sections',
          options: [
            { value: 'sections', label: 'Секції сторінки' },
            { value: 'theme', label: 'Вигляд сайту' },
          ],
          admin: { width: '34%' },
        },
        {
          name: 'goal',
          type: 'select',
          label: 'Мета',
          required: true,
          defaultValue: 'order',
          options: Object.entries(AB_GOALS).map(([value, label]) => ({ value, label })),
          admin: { width: '33%' },
        },
        {
          name: 'split',
          type: 'number',
          label: 'Частка B, %',
          defaultValue: 50,
          min: 5,
          max: 95,
          admin: { width: '33%', description: '50 — порівну.' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'page',
          type: 'relationship',
          relationTo: 'pages',
          label: 'Сторінка',
          admin: {
            width: '50%',
            description: 'Сторінка, де перевіряємо секції.',
            components: { Field: '@/components/admin/AbFields#AbSectionsTarget' },
          },
        },
        {
          name: 'category',
          type: 'relationship',
          relationTo: 'categories',
          label: 'Категорія (лендинг)',
          admin: {
            width: '50%',
            description: 'Або лендинг категорії з власними блоками.',
            components: { Field: '@/components/admin/AbFields#AbSectionsTarget' },
          },
        },
      ],
    },
    {
      name: 'sections',
      type: 'json',
      label: 'Секції',
      admin: { components: { Field: '@/components/admin/AbSections#AbSections' } },
    },
    {
      name: 'themeB',
      type: 'select',
      label: 'Варіант B (вигляд сайту)',
      options: AB_THEME_OPTIONS,
      admin: {
        description: 'A — як зараз, B — з цією зміною на всіх сторінках.',
        components: { Field: '@/components/admin/AbFields#AbThemeB' },
      },
    },
    {
      name: 'status',
      type: 'select',
      label: 'Стан',
      defaultValue: 'draft',
      options: Object.entries(AB_STATUS).map(([value, s]) => ({ value, label: s.label })),
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'startedAt',
      type: 'date',
      label: 'Почато',
      admin: {
        readOnly: true,
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMMM yyyy, HH:mm' },
      },
    },
    {
      name: 'stoppedAt',
      type: 'date',
      label: 'Зупинено',
      admin: {
        readOnly: true,
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMMM yyyy, HH:mm' },
      },
    },
    {
      name: 'winner',
      type: 'select',
      label: 'Застосовано',
      options: [
        { value: 'a', label: 'A (як було)' },
        { value: 'b', label: 'B' },
      ],
      admin: { readOnly: true, position: 'sidebar' },
    },
  ],
}

/** Per test, variant and day (Kyiv): visitors who saw the page, added to the cart, started the checkout. */
export const AbStats: CollectionConfig = {
  slug: 'ab-stats',
  labels: { singular: 'Лічильник експерименту', plural: 'Лічильники експериментів' },
  access: {
    create: allow('owner'),
    read: allow('analytics'),
    update: allow('owner'),
    delete: allow('owner'),
  },
  admin: {
    useAsTitle: 'key',
    defaultColumns: ['day', 'test', 'variant', 'visitors', 'carts', 'checkouts'],
  },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true, index: true },
    { name: 'test', type: 'number', required: true, index: true },
    { name: 'variant', type: 'text', required: true },
    { name: 'day', type: 'text', required: true },
    { name: 'visitors', type: 'number', defaultValue: 0 },
    { name: 'carts', type: 'number', defaultValue: 0 },
    { name: 'checkouts', type: 'number', defaultValue: 0 },
  ],
  timestamps: false,
}
