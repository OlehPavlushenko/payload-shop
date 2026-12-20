// CheckoutSettings tab «Доставка»: carriers, the free-delivery threshold, quick cities, the dispatch schedule
// («Отримаєте завтра»: work days, holidays), Nova Poshta (branch picker, parcel weight), the note above the form and
// the public offer link.
// Part of src/globals/CheckoutSettings.ts (the global assembles its tabs); field names and defaults are the schema.
import type { Tab } from 'payload'
import { CARRIERS, QUICK_CITIES } from '@/lib/checkout/options'

export const deliveryTab: Tab = {
  label: 'Доставка',
  description:
    'Перевізники, безкоштовна доставка, коли й звідки відправляємо, сторінка оформлення.',
  fields: [
    {
      name: 'carriers',
      type: 'select',
      label: 'Перевізники',
      hasMany: true,
      defaultValue: Object.keys(CARRIERS),
      options: Object.entries(CARRIERS).map(([value, c]) => ({ value, label: c.label })),
      admin: { description: 'Які служби доставки бачить покупець на оформленні.' },
    },
    {
      name: 'freeShippingFrom',
      type: 'number',
      label: 'Безкоштовна доставка від, ₴',
      defaultValue: 2500,
      min: 0,
      admin: {
        description:
          'Відділення й поштомат; кур’єр завжди платний. 0 — без безкоштовної доставки. Діє в кошику, на сторінці товару, в оформленні й нових замовленнях. Написи «Безкоштовна доставка від …» у верхньому рядку й бігучому рядку — це текст у «Шапка».',
      },
    },
    {
      name: 'quickCities',
      type: 'text',
      label: 'Швидкий вибір міст (через кому)',
      defaultValue: QUICK_CITIES.join(', '),
    },
    {
      name: 'delivery',
      type: 'group',
      label: 'Коли відправляємо («Отримаєте завтра»)',
      admin: {
        description:
          'Дата доставки на сторінці товару й у кошику: замовлення до цієї години в робочий день їде того ж дня.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'cutoff',
              type: 'text',
              label: 'Відправляємо замовлення до',
              defaultValue: '16:00',
              admin: { width: '33%', placeholder: '16:00' },
            },
            {
              name: 'transitDays',
              type: 'number',
              label: 'Днів у дорозі',
              defaultValue: 1,
              min: 0,
              max: 10,
              admin: { width: '33%' },
            },
          ],
        },
        {
          name: 'workDays',
          type: 'select',
          label: 'Робочі дні',
          hasMany: true,
          defaultValue: ['1', '2', '3', '4', '5', '6'],
          options: [
            { value: '1', label: 'Пн' },
            { value: '2', label: 'Вт' },
            { value: '3', label: 'Ср' },
            { value: '4', label: 'Чт' },
            { value: '5', label: 'Пт' },
            { value: '6', label: 'Сб' },
            { value: '0', label: 'Нд' },
          ],
        },
        {
          name: 'holidays',
          type: 'textarea',
          label: 'Вихідні дати',
          admin: { description: 'По одній на рядок: 2026-12-25' },
        },
      ],
    },
    {
      name: 'novaPoshta',
      type: 'group',
      label: 'Нова Пошта: звідки відправляємо',
      admin: {
        description:
          'Відправник — акаунт ключа API (ім’я й телефон змінюються в кабінеті НП). Тут — відділення, з якого везете посилки.',
      },
      fields: [
        {
          name: 'picker',
          type: 'ui',
          admin: { components: { Field: '@/components/admin/SenderPicker#SenderPicker' } },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'city',
              type: 'text',
              label: 'Місто',
              admin: { width: '40%', readOnly: true, hidden: true },
            },
            {
              name: 'point',
              type: 'text',
              label: 'Відділення',
              admin: { width: '60%', readOnly: true, hidden: true },
            },
          ],
        },
        { name: 'cityRef', type: 'text', admin: { hidden: true } },
        { name: 'pointRef', type: 'text', admin: { hidden: true } },
        {
          name: 'weight',
          type: 'number',
          label: 'Вага посилки за замовчуванням, кг',
          defaultValue: 0.5,
          min: 0.1,
          admin: { step: 0.1 },
        },
      ],
    },
    {
      name: 'notice',
      type: 'text',
      label: 'Примітка над формою',
      defaultValue:
        'Демо-магазин: замовлення тестові, оплата карткою — у тестовому режимі WayForPay.',
      admin: { description: 'Порожньо — не показувати.' },
    },
    {
      name: 'termsLink',
      type: 'text',
      label: 'Сторінка оферти',
      defaultValue: '/terms-and-conditions',
    },
  ],
}
