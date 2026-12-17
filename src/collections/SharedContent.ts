// «Спільні блоки» (shared-content): pieces of content written once and shown on many pages, like Shopify's
// metaobjects + templates — an FAQ (questions and answers) or a text (an SEO / info paragraph with an optional
// heading). Each piece says where it shows: all categories, all brand pages, chosen categories or brands (with
// their sub-categories if asked), all products, products of chosen categories, or chosen products; before or
// after the page's own content; in what order; on / off. A category or a product with «Без загальних текстів
// магазину» shows only its own content. Resolved for a page by lib/sharedContent.server; the storefront cache of
// those pages is per request, so changes show at once. Admin-only edits.
import type { CollectionConfig } from 'payload'

import { allow } from '@/access/roles'
import { withRowTitles } from '@/lib/admin/blockTitles'
import { refreshAllProductPages } from '@/lib/productPages.server'

export const SHARED_TARGETS = [
  { value: 'all-categories', label: 'Усі категорії (крім брендів)' },
  { value: 'all-brands', label: 'Усі сторінки брендів' },
  { value: 'categories', label: 'Вибрані категорії / бренди' },
  { value: 'all-products', label: 'Усі товари' },
  { value: 'products-in', label: 'Товари з вибраних категорій / брендів' },
  { value: 'products', label: 'Вибрані товари' },
] as const

export const SharedContent: CollectionConfig = {
  slug: 'shared-content',
  labels: { singular: 'Спільний блок', plural: 'Спільні блоки' },
  // They show on the cached product pages (lib/productPages.server)
  hooks: { afterChange: [refreshAllProductPages], afterDelete: [refreshAllProductPages] },
  access: {
    create: allow('content'),
    delete: allow('content'),
    read: allow('content'),
    update: allow('content'),
  },
  admin: {
    useAsTitle: 'title',
    group: 'Контент',
    defaultColumns: ['title', 'kind', 'target', 'position', 'enabled'],
    description:
      'Питання та тексти, які пишуться один раз і показуються на багатьох сторінках: «Доставка й оплата» на всіх товарах, ' +
      'FAQ для всіх категорій, SEO-абзац для товарів бренду. Власні питання й тексти категорії чи товару — у самій категорії чи товарі.',
  },
  // Folded FAQ rows read their question (lib/admin/blockTitles)
  fields: withRowTitles([
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          type: 'text',
          label: 'Назва (для себе)',
          required: true,
          admin: { width: '60%' },
        },
        {
          name: 'kind',
          type: 'select',
          label: 'Що це',
          required: true,
          defaultValue: 'faq',
          options: [
            { value: 'faq', label: 'Питання та відповіді' },
            { value: 'text', label: 'Текст (SEO / інформація)' },
          ],
          admin: { width: '40%' },
        },
      ],
    },
    {
      name: 'faq',
      type: 'array',
      label: 'Питання та відповіді',
      labels: { singular: 'Питання', plural: 'Питання' },
      admin: { condition: (data) => data?.kind === 'faq' },
      fields: [
        { name: 'question', type: 'text', label: 'Питання', required: true },
        { name: 'answer', type: 'textarea', label: 'Відповідь', required: true },
      ],
    },
    {
      name: 'heading',
      type: 'text',
      label: 'Заголовок тексту',
      admin: { condition: (data) => data?.kind === 'text', description: 'Необовʼязково.' },
    },
    {
      name: 'text',
      type: 'textarea',
      label: 'Текст',
      admin: {
        condition: (data) => data?.kind === 'text',
        description: 'Порожній рядок між абзацами. На сторінці згортається до кількох рядків.',
      },
    },
    {
      type: 'collapsible',
      label: 'Де показувати',
      fields: [
        {
          name: 'target',
          type: 'select',
          label: 'Сторінки',
          required: true,
          defaultValue: 'all-categories',
          options: [...SHARED_TARGETS],
        },
        {
          name: 'categories',
          type: 'relationship',
          label: 'Категорії / бренди',
          relationTo: 'categories',
          hasMany: true,
          admin: { condition: (_, s) => s?.target === 'categories' || s?.target === 'products-in' },
        },
        {
          name: 'withChildren',
          type: 'checkbox',
          label: 'І в їхніх підкатегоріях',
          defaultValue: true,
          admin: { condition: (_, s) => s?.target === 'categories' || s?.target === 'products-in' },
        },
        {
          name: 'products',
          type: 'relationship',
          label: 'Товари',
          relationTo: 'products',
          hasMany: true,
          admin: { condition: (_, s) => s?.target === 'products' },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'position',
              type: 'select',
              label: 'Відносно власного вмісту сторінки',
              defaultValue: 'after',
              options: [
                { value: 'after', label: 'Після' },
                { value: 'before', label: 'Перед' },
              ],
              admin: { width: '40%' },
            },
            {
              name: 'order',
              type: 'number',
              label: 'Порядок',
              defaultValue: 0,
              admin: { width: '30%', description: 'Менше — вище.' },
            },
            {
              name: 'enabled',
              type: 'checkbox',
              label: 'Увімкнено',
              defaultValue: true,
              admin: { width: '30%' },
            },
          ],
        },
      ],
    },
  ]),
}

/** «Без загальних текстів магазину» for a category or a product (sidebar). */
export const noSharedField = {
  name: 'noShared',
  type: 'checkbox' as const,
  label: 'Без загальних текстів (доставка, оплата)',
  admin: {
    position: 'sidebar' as const,
    description: 'Лише власні питання й тексти, без «Спільних блоків».',
  },
}
