// The «Знижка» tab of the Discounts collection: template, code and title, how it switches on, what it applies to,
// what it gives (percent, sums, fixed price, buy X get Y, every N-th, gift), minimum sum / quantity, dates, limits,
// who may use it, what it combines with. Shown per template through ./template `is`; amounts via plugin-ecommerce
// amountField in UAH. Used by ./index.
import { amountField } from '@payloadcms/plugin-ecommerce'
import type { Field, NumberField } from 'payload'

import { normalizeCode } from '@/lib/discount'
import { currenciesConfig, UAH } from '@/lib/currency'
import { BENEFITS, is, SCOPED, templateOf } from './template'

/** A sum in UAH (kopecks stored, the plugin's amountField) typed as «50», not the plugin's «₴ 50.00». */
const money = (name: string, label: string, admin: NumberField['admin']) =>
  amountField({
    currenciesConfig,
    currency: UAH,
    overrides: {
      name,
      label,
      admin: { ...admin, components: { Field: '@/components/admin/HryvniaField#HryvniaField' } },
    },
  })

export const discountFields: Field[] = [
  {
    name: 'template',
    type: 'radio',
    label: 'Шаблон',
    virtual: true,
    options: [
      { label: 'Знижка на товари', value: 'products' },
      { label: 'Знижка на замовлення', value: 'order' },
      { label: 'Купи X — отримай Y', value: 'bxgy' },
      { label: 'Другий товар −P%', value: 'nth' },
      { label: 'Подарунок', value: 'gift' },
      { label: 'Безкоштовна доставка', value: 'shipping' },
    ],
    hooks: {
      afterRead: [({ siblingData }) => templateOf({ ...siblingData, template: undefined })],
    },
    admin: {
      components: { Field: '@/components/admin/Discounts/TemplatePicker#TemplatePicker' },
    },
  },
  {
    type: 'row',
    fields: [
      {
        name: 'code',
        type: 'text',
        label: 'Промокод / назва',
        required: true,
        unique: true,
        index: true,
        admin: {
          width: '40%',
          description: 'Великими літерами, без пробілів. Для автоматичної — внутрішня назва.',
        },
        hooks: {
          beforeValidate: [
            ({ value }) => (typeof value === 'string' ? normalizeCode(value) : value),
          ],
        },
      },
      {
        name: 'title',
        type: 'text',
        label: 'Назва для покупця',
        admin: {
          width: '60%',
          description: 'Видно в кошику й на товарі: «−10% на Biox».',
        },
      },
    ],
  },
  {
    name: 'trigger',
    type: 'radio',
    label: 'Як вмикається',
    defaultValue: 'code',
    options: [
      { label: 'Промокодом', value: 'code' },
      { label: 'Автоматично (без коду)', value: 'automatic' },
    ],
    admin: { layout: 'horizontal' },
  },
  {
    name: 'appliesTo',
    type: 'select',
    label: 'На що діє',
    defaultValue: 'order',
    options: [
      { label: 'Усе замовлення', value: 'order' },
      { label: 'Усі товари', value: 'all' },
      { label: 'Вибрані товари', value: 'products' },
      { label: 'Категорії або бренди', value: 'categories' },
    ],
    filterOptions: ({ options }) =>
      options.filter((o) => (typeof o === 'string' ? o : o.value) !== 'order'),
    admin: { condition: is(...SCOPED) },
  },
  {
    name: 'products',
    type: 'relationship',
    relationTo: 'products',
    hasMany: true,
    label: 'Товари',
    admin: { condition: (data) => is(...SCOPED)(data) && data?.appliesTo === 'products' },
  },
  {
    name: 'categories',
    type: 'relationship',
    relationTo: 'categories',
    hasMany: true,
    label: 'Категорії або бренди',
    admin: {
      condition: (data) => is(...SCOPED)(data) && data?.appliesTo === 'categories',
      description: 'Діє і на підкатегорії.',
    },
  },
  {
    type: 'row',
    admin: { condition: is(...SCOPED) },
    fields: [
      {
        name: 'excludeProducts',
        type: 'relationship',
        relationTo: 'products',
        hasMany: true,
        label: 'Крім товарів',
        admin: { width: '50%' },
      },
      {
        name: 'excludeCategories',
        type: 'relationship',
        relationTo: 'categories',
        hasMany: true,
        label: 'Крім категорій',
        admin: { width: '50%' },
      },
    ],
  },
  {
    name: 'skipSaleItems',
    type: 'checkbox',
    label: 'Не застосовувати до товарів зі старою ціною',
    defaultValue: false,
    admin: { condition: is(...SCOPED) },
  },
  {
    name: 'type',
    type: 'select',
    label: 'Як рахувати знижку',
    required: true,
    defaultValue: 'percentage',
    options: [
      { label: 'Відсоток', value: 'percentage' },
      { label: 'Фіксована сума на все', value: 'fixed' },
      { label: 'Сума за кожну одиницю', value: 'fixedPerItem' },
      { label: 'Фіксована ціна за одиницю', value: 'fixedPrice' },
      { label: 'Купи X — отримай Y', value: 'bxgy' },
      { label: 'Кожен N-й товар −P%', value: 'nthItem' },
      { label: 'Подарунок', value: 'gift' },
      { label: 'Безкоштовна доставка', value: 'freeShipping' },
    ],
    // Only what the template offers
    filterOptions: ({ data, options }) =>
      options.filter((o) =>
        BENEFITS[templateOf(data)].includes(typeof o === 'string' ? o : o.value),
      ),
    admin: { condition: is('products', 'order') },
  },
  {
    name: 'percent',
    type: 'number',
    label: 'Відсоток',
    min: 1,
    max: 100,
    admin: {
      condition: (data) =>
        (is('products', 'order')(data) && data?.type === 'percentage') || is('nth')(data),
    },
  },
  {
    type: 'row',
    admin: { condition: is('bxgy') },
    fields: [
      {
        name: 'buyQty',
        type: 'number',
        label: 'Купи (шт.)',
        defaultValue: 2,
        min: 1,
        admin: { width: '25%' },
      },
      {
        name: 'getQty',
        type: 'number',
        label: 'Отримай (шт.)',
        defaultValue: 1,
        min: 1,
        admin: { width: '25%' },
      },
      {
        name: 'getPercent',
        type: 'number',
        label: 'Знижка на отримані, %',
        defaultValue: 100,
        min: 1,
        max: 100,
        admin: { width: '25%' },
      },
      {
        name: 'maxUses',
        type: 'number',
        label: 'Разів на замовлення (0 — без ліміту)',
        defaultValue: 0,
        min: 0,
        admin: { width: '25%' },
      },
    ],
  },
  {
    name: 'nth',
    type: 'number',
    label: 'Кожен N-й товар',
    defaultValue: 2,
    min: 2,
    admin: {
      condition: is('nth'),
      description: '2 — «другий товар зі знижкою». Знижка — на найдешевші.',
    },
  },
  {
    type: 'row',
    admin: { condition: is('gift') },
    fields: [
      {
        name: 'giftProduct',
        type: 'relationship',
        relationTo: 'products',
        hasMany: true,
        maxRows: 1,
        label: 'Подарунок (товар)',
        admin: { width: '50%' },
      },
      {
        name: 'giftVariant',
        type: 'relationship',
        relationTo: 'variants',
        hasMany: true,
        maxRows: 1,
        label: 'Варіант подарунка (для товару з варіантами)',
        admin: { width: '50%' },
      },
    ],
  },
  money('amount', 'Сума знижки', {
    condition: (data) =>
      is('products', 'order')(data) && (data?.type === 'fixed' || data?.type === 'fixedPerItem'),
  }),
  money('fixedPrice', 'Ціна за одиницю', {
    condition: (data) => is('products')(data) && data?.type === 'fixedPrice',
  }),
  money('minSubtotal', 'Мінімальна сума', {
    description:
      'Знижка спрацює, коли в кошику товарів, на які вона діє, на цю суму або більше. Для знижки на замовлення й доставку — вже з урахуванням інших знижок.',
  }),
  {
    name: 'minQuantity',
    type: 'number',
    label: 'Мінімальна кількість придатних товарів',
    min: 0,
    admin: { condition: is(...SCOPED) },
  },
  {
    type: 'row',
    fields: [
      {
        name: 'startsAt',
        type: 'date',
        label: 'Діє з',
        admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } },
      },
      {
        name: 'endsAt',
        type: 'date',
        label: 'Діє до',
        admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'usageLimit',
        type: 'number',
        label: 'Ліміт використань (усього)',
        min: 1,
        admin: { width: '50%' },
      },
      {
        name: 'timesUsed',
        type: 'number',
        label: 'Використано',
        defaultValue: 0,
        admin: { width: '50%', readOnly: true },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'eligibility',
        type: 'select',
        label: 'Хто може скористатися',
        defaultValue: 'all',
        options: [
          { label: 'Усі', value: 'all' },
          { label: 'Лише перше замовлення', value: 'firstOrder' },
          { label: 'Зареєстровані покупці', value: 'loggedIn' },
        ],
        admin: { width: '50%' },
      },
      {
        name: 'perCustomerLimit',
        type: 'number',
        label: 'Разів на покупця',
        min: 0,
        admin: {
          width: '50%',
          description: '1 — один раз (за email або телефоном). Порожньо або 0 — без обмеження.',
        },
      },
    ],
  },
  {
    name: 'combinesWith',
    type: 'group',
    label: 'Поєднується з',
    admin: {
      description:
        'Дві знижки діють разом, лише якщо кожна дозволяє клас іншої. На одну одиницю товару — не більше однієї знижки на товари. Знижки на товари — це й «Підписка», «Більше — вигідніше» та набори: зніміть «зі знижками на товари», щоб промокод не додавався до них.',
    },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'product',
            type: 'checkbox',
            label: 'зі знижками на товари',
            defaultValue: true,
            admin: { width: '33%' },
          },
          {
            name: 'order',
            type: 'checkbox',
            label: 'зі знижками на замовлення',
            defaultValue: true,
            admin: { width: '33%' },
          },
          {
            name: 'shipping',
            type: 'checkbox',
            label: 'з безкоштовною доставкою',
            defaultValue: true,
            admin: { width: '34%' },
          },
        ],
      },
    ],
  },
  {
    name: 'oncePerCustomer',
    type: 'checkbox',
    label: 'Один раз на покупця (за email/телефоном)',
    defaultValue: false,
    // Folded into «Разів на покупця» = 1 (admin pass 2026-12-14); kept for the wheel's personal codes and old data
    admin: { hidden: true },
  },
  {
    name: 'onlyEmail',
    type: 'email',
    label: 'Тільки для пошти',
    index: true,
    admin: {
      condition: (data) => data?.trigger !== 'automatic',
      description:
        'Особистий код (напр. виграш на колесі): при оформленні працює лише з цією поштою.',
    },
  },
]
