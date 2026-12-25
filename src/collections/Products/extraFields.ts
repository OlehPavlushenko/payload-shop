// Extra product/variant fields beyond the ecommerce plugin's: old (compare-at) price, SKU and barcode, the product
// «landing» (the long structured description BioHarmony keeps in the Shopify metafield bioharmony.landing:
// subtitle, purpose, benefits, how to use, actives, composition…), the product's own FAQ and the catalogue
// filter fields (form, purpose, features).
// Used by src/collections/Products (product fields) and src/plugins (variant fields).
import { amountField } from '@payloadcms/plugin-ecommerce'
import type { ArrayField, Field, GroupField } from 'payload'

import { currenciesConfig, UAH } from '@/lib/currency'
import { cleanGtin, GTIN_WRONG, isGtin } from '@/lib/gtin'
import { FEATURE_OPTIONS, FILTER_LABELS, FORM_OPTIONS, PURPOSE_OPTIONS } from '@/lib/productFilters'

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
        // Typed in hryvnias like the price; a stored 0 («no sale») shows as an empty field, not «₴ 0.00»
        components: {
          Field: {
            path: '@/components/admin/HryvniaField#HryvniaField',
            clientProps: { zeroEmpty: true, lockWithVariants: 'whenEmpty' },
          },
        },
      },
    },
  })

export const skuField: Field = {
  name: 'sku',
  type: 'text',
  label: 'Артикул (SKU)',
  index: true,
}

/** The barcode from the package (lib/gtin): Google finds the same product in its database by it. */
export const gtinField = (admin: Field['admin'] = {}): Field => ({
  name: 'gtin',
  type: 'text',
  label: 'Штрихкод',
  validate: (v: unknown) => !v || isGtin(v) || GTIN_WRONG,
  hooks: { beforeChange: [({ value }) => (value ? cleanGtin(value) : value)] },
  admin: admin as never,
})

/** An array of plain lines, edited one per row. */
const lines = (name: string, label: string, description?: string): ArrayField => ({
  name,
  type: 'array',
  label,
  labels: { singular: 'Рядок', plural: 'Рядки' },
  // Folded rows read their text («Рядок 01» said nothing)
  admin: {
    initCollapsed: true,
    components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
    ...(description ? { description } : {}),
  },
  fields: [{ name: 'text', type: 'textarea', label: false, required: true }],
})

export const landingField: GroupField = {
  name: 'landing',
  type: 'group',
  label: 'Блоки сторінки товару',
  admin: {
    description:
      'Блоки під товаром: «Чому обирають», «Як приймати», «Що всередині», склад тощо. Порожні — не показуються.',
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'subtitle', type: 'text', label: 'Коротко під назвою', admin: { width: '50%' } },
        { name: 'volume', type: 'text', label: 'Обʼєм / фасування', admin: { width: '25%' } },
        {
          name: 'supply',
          type: 'text',
          label: 'Вистачає на',
          admin: {
            width: '25%',
            description: 'Напр. «15 днів», «25 прань». Видно під назвою й у «Купують разом».',
          },
        },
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
      admin: {
        initCollapsed: true,
        components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
      },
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
  admin: { initCollapsed: true, components: { RowLabel: '@/components/admin/RowTitle#RowTitle' } },
  fields: [
    { name: 'question', type: 'text', label: 'Питання', required: true },
    { name: 'answer', type: 'textarea', label: 'Відповідь', required: true },
  ],
}

/**
 * «Характеристики»: the product's own name / value rows (like Shopify metafields shown as a specs table) — volume,
 * country, shelf life… Optional group heads a block of rows on the page («Загальне», «Склад»). Rows with no value
 * stay hidden on the storefront (so names prefilled from the category's «Типові характеристики» are harmless).
 */
export const specsField: ArrayField = {
  name: 'specs',
  type: 'array',
  label: 'Характеристики',
  labels: { singular: 'Характеристику', plural: 'Характеристики' },
  admin: {
    // Folded rows read «Вага: 300 г · Загальне»: open one to edit it
    initCollapsed: true,
    components: { RowLabel: '@/components/admin/SpecRowLabel#SpecRowLabel' },
    description:
      'Таблиця «Характеристики» на сторінці товару. Порожні значення не показуються. Для нового товару назви підставляються з «Типових характеристик» його категорії.',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'name',
          type: 'text',
          label: 'Назва',
          required: true,
          admin: { width: '34%', placeholder: 'Обʼєм' },
        },
        {
          name: 'value',
          type: 'text',
          label: 'Значення',
          admin: { width: '30%', placeholder: '30' },
        },
        {
          name: 'unit',
          type: 'text',
          label: 'Одиниця',
          admin: { width: '14%', placeholder: 'капсул' },
        },
        {
          name: 'group',
          type: 'text',
          label: 'Група',
          admin: { width: '22%', placeholder: 'Загальне' },
        },
      ],
    },
  ],
}

/** «Типові характеристики» of a category: the names (and groups) new products of it start with. */
export const specTemplateField: ArrayField = {
  name: 'specTemplate',
  type: 'array',
  label: 'Типові характеристики',
  labels: { singular: 'Характеристику', plural: 'Характеристики' },
  admin: {
    initCollapsed: true,
    components: { RowLabel: '@/components/admin/SpecRowLabel#SpecRowLabel' },
    description:
      'Назви, які підставляються в «Характеристики» нового товару цієї категорії (значення менеджер вписує сам).',
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', label: 'Назва', required: true, admin: { width: '50%' } },
        { name: 'unit', type: 'text', label: 'Одиниця', admin: { width: '20%' } },
        { name: 'group', type: 'text', label: 'Група', admin: { width: '30%' } },
      ],
    },
  ],
}

/** Filter fields for the shop and search pages (options in src/lib/productFilters). */
export const filterFields: Field = {
  type: 'collapsible',
  label: 'Фільтри в каталозі',
  admin: {
    initCollapsed: false,
    description: 'За цими полями покупці фільтрують товари. Імпорт заповнює їх автоматично.',
  },
  fields: [
    { name: 'form', type: 'select', label: FILTER_LABELS.form, options: FORM_OPTIONS, index: true },
    {
      name: 'purpose',
      type: 'select',
      hasMany: true,
      label: FILTER_LABELS.purpose,
      options: PURPOSE_OPTIONS,
    },
    {
      name: 'features',
      type: 'select',
      hasMany: true,
      label: FILTER_LABELS.features,
      options: FEATURE_OPTIONS,
    },
  ],
}

// «Більше — вигідніше» (lib/quantityBreaks): up to three tiers «from N pcs −P%» and which tile is «Популярний».
const tierFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'quantity',
        type: 'number',
        label: 'Від, шт.',
        required: true,
        min: 2,
        max: 99,
        admin: { width: '50%' },
      },
      {
        name: 'percent',
        type: 'number',
        label: 'Знижка, %',
        required: true,
        min: 1,
        max: 90,
        admin: { width: '50%' },
      },
    ],
  },
]
export const volumeTiers = (description: string): Field[] => [
  {
    name: 'tiers',
    type: 'array',
    label: 'Сходинки',
    labels: { singular: 'Сходинка', plural: 'Сходинки' },
    maxRows: 3,
    admin: {
      description,
      initCollapsed: true,
      components: { RowLabel: '@/components/admin/MarketingRows#TierRow' },
    },
    fields: tierFields,
  },
  {
    name: 'popular',
    type: 'number',
    label: 'Позначка «Популярний» на плитці №',
    min: 0,
    max: 4,
    admin: { description: '1 — «1 шт.», 2 — перша сходинка… 0 — без позначки.' },
  },
]

/** The product's own quantity breaks, or the shop's, or none. */
export const volumeField: Field = {
  name: 'volume',
  type: 'group',
  label: 'Більше — вигідніше',
  admin: {
    description:
      'Знижка за кількість одного товару: плитки «1 шт · 2 шт −10% · 3 шт −15%» на сторінці товару.',
  },
  fields: [
    {
      name: 'mode',
      type: 'select',
      label: 'Знижка за кількість',
      defaultValue: 'default',
      options: [
        { value: 'default', label: 'Як у магазині (Оформлення й доставка)' },
        { value: 'own', label: 'Свої сходинки для цього товару' },
        { value: 'off', label: 'Вимкнено для цього товару' },
      ],
    },
    // Shown only for «own»
    ...volumeTiers('Напр. від 2 шт. −10%, від 3 шт. −15%.').map(
      (f): Field =>
        ({
          ...f,
          admin: {
            ...(f as { admin?: object }).admin,
            condition: (_: unknown, sibling: { mode?: string }) => sibling?.mode === 'own',
          },
        }) as Field,
    ),
  ],
}

/** «Підписка» for this product (app «subscriptions», lib/subscriptions productSubPercent): as the shop says, always
 * allowed (with its own percent), or never. No schema defaults: empty = «Як у магазині». */
export const subscriptionField: Field = {
  name: 'subscription',
  type: 'group',
  label: 'Підписка',
  admin: {
    description: 'Покупець може оформити товар підпискою зі знижкою й отримувати його регулярно.',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'mode',
          type: 'select',
          label: 'Підписка на цей товар',
          options: [
            { value: 'default', label: 'Як у магазині (Оформлення замовлення → Підписки)' },
            { value: 'on', label: 'Дозволити' },
            { value: 'off', label: 'Не пропонувати' },
          ],
          admin: { width: '60%', placeholder: 'Як у магазині' },
        },
        {
          name: 'percent',
          type: 'number',
          label: 'Своя знижка, %',
          min: 0,
          max: 50,
          admin: { width: '40%', description: 'Порожньо — знижка магазину.' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'packDays',
          type: 'number',
          label: 'Одна упаковка на, днів',
          min: 1,
          max: 180,
          admin: {
            width: '40%',
            description:
              'Порожньо — з «Вистачає на». Від цього залежить, скільки упаковок у доставці.',
          },
        },
        {
          name: 'plans',
          type: 'text',
          label: 'Свої плани',
          admin: {
            width: '60%',
            placeholder: '30:2, 60:4',
            description:
              '«днів:упаковок» через кому, до 3 планів. Порожньо — 1, 2 і 3 упаковки за запасом (на 15 днів → 15, 30, 45 днів).',
          },
        },
      ],
    },
  ],
}
