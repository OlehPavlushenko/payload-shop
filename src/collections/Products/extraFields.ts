// Extra product/variant fields beyond the ecommerce plugin's: old (compare-at) price and SKU, the product
// «landing» (the long structured description BioHarmony keeps in the Shopify metafield bioharmony.landing:
// subtitle, purpose, benefits, how to use, actives, composition…), the product's own FAQ and the catalogue
// filter fields (form, purpose, features).
// Used by src/collections/Products (product fields) and src/plugins (variant fields).
import { amountField } from '@payloadcms/plugin-ecommerce'
import type { ArrayField, Field, GroupField } from 'payload'

import { currenciesConfig, UAH } from '@/lib/currency'
import { FEATURE_OPTIONS, FORM_OPTIONS, PURPOSE_OPTIONS } from '@/lib/productFilters'

/** Old price shown crossed out next to the price (kopecks). Empty = no sale. */
export const compareAtPriceField = (): Field =>
  amountField({
    currenciesConfig,
    currency: UAH,
    overrides: {
      name: 'compareAtPriceInUAH',
      label: 'Стара ціна (закреслена)',
      admin: {
        description: 'Якщо вища за ціну — показується закресленою, з бейджем знижки.',
      },
    },
  })

export const skuField: Field = {
  name: 'sku',
  type: 'text',
  label: 'Артикул (SKU)',
  index: true,
}

/** An array of plain lines, edited one per row. */
const lines = (name: string, label: string, description?: string): ArrayField => ({
  name,
  type: 'array',
  label,
  labels: { singular: 'Рядок', plural: 'Рядки' },
  admin: { initCollapsed: true, ...(description ? { description } : {}) },
  fields: [{ name: 'text', type: 'textarea', label: false, required: true }],
})

export const landingField: GroupField = {
  name: 'landing',
  type: 'group',
  label: 'Опис для сторінки товару',
  admin: {
    description:
      'Блоки під товаром: «Чому обирають», «Як приймати», «Що всередині», склад тощо. Порожні — не показуються.',
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'subtitle', type: 'text', label: 'Підзаголовок', admin: { width: '70%' } },
        { name: 'volume', type: 'text', label: 'Обʼєм / фасування', admin: { width: '30%' } },
      ],
    },
    { name: 'purpose', type: 'textarea', label: 'Для чого (вступ)' },
    lines('benefits', 'Переваги («Чому обирають»)'),
    lines('usage', 'Як приймати / використовувати', 'Кожен рядок — окремий крок.'),
    {
      name: 'actives',
      type: 'array',
      label: 'Що всередині (активні компоненти)',
      labels: { singular: 'Компонент', plural: 'Компоненти' },
      admin: { initCollapsed: true },
      fields: [
        { name: 'name', type: 'text', label: 'Назва', required: true },
        { name: 'text', type: 'textarea', label: 'Опис' },
      ],
    },
    lines('composition', 'Склад'),
    lines('results', 'Результат'),
    lines('freeFrom', 'Не містить'),
    lines('cautions', 'Важливо знати'),
    lines('tips', 'Поради'),
    lines('storage', 'Зберігання'),
    { name: 'source', type: 'text', label: 'Джерело інформації' },
  ],
}

export const productFaqField: ArrayField = {
  name: 'faq',
  type: 'array',
  label: 'Питання та відповіді',
  labels: { singular: 'Питання', plural: 'Питання' },
  admin: { initCollapsed: true },
  fields: [
    { name: 'question', type: 'text', label: 'Питання', required: true },
    { name: 'answer', type: 'textarea', label: 'Відповідь', required: true },
  ],
}

/** Filter fields for the shop and search pages (options in src/lib/productFilters). */
export const filterFields: Field = {
  type: 'collapsible',
  label: 'Фільтри в каталозі',
  admin: { initCollapsed: false, description: 'За цими полями покупці фільтрують товари. Імпорт заповнює їх автоматично.' },
  fields: [
    { name: 'form', type: 'select', label: 'Форма випуску', options: FORM_OPTIONS, index: true },
    { name: 'purpose', type: 'select', hasMany: true, label: 'Для чого', options: PURPOSE_OPTIONS },
    { name: 'features', type: 'select', hasMany: true, label: 'Особливості', options: FEATURE_OPTIONS },
  ],
}
