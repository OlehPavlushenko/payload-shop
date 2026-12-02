// CheckoutSettings global («Оформлення замовлення»): what the shop owner sets for the checkout and the thank-you
// page — the free-delivery threshold (read by the whole storefront), the note above the form (e.g. «демо-магазин»), the public offer link, the quick city buttons, which
// carriers and payment types are offered, the Telegram alerts (notify, ./notifyEndpoints), and the bank details shown after a «Переказ на рахунок» order. Read by
// the checkout page (app/(app)/checkout) and the thank-you page through getCachedGlobal; admin-only edits, cache
// dropped on save (revalidateGlobal).
import type { GlobalConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { volumeTiers } from '@/collections/Products/extraFields'
import { CARRIERS, PAYMENTS, QUICK_CITIES } from '@/lib/checkout/options'

import { notifyEndpoints } from './notifyEndpoints'
import { revalidateGlobal } from './revalidateGlobal'

export const CheckoutSettings: GlobalConfig = {
  slug: 'checkout-settings',
  label: 'Оформлення замовлення',
  access: { read: () => true, update: adminOnly },
  admin: { group: 'Магазин' },
  hooks: { afterChange: [revalidateGlobal] },
  endpoints: notifyEndpoints,
  fields: [
    {
      name: 'notice',
      type: 'text',
      label: 'Примітка над формою',
      defaultValue: 'Демо-магазин: замовлення тестові, оплата карткою — у тестовому режимі WayForPay.',
      admin: { description: 'Порожньо — не показувати.' },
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
      name: 'volumeDefault',
      type: 'group',
      label: 'Більше — вигідніше (для всіх товарів)',
      admin: { description: 'Знижка за кількість одного товару. Товар може мати свої сходинки або вимкнути їх.' },
      fields: [{ name: 'enabled', type: 'checkbox', label: 'Увімкнути для всіх товарів', defaultValue: false }, ...volumeTiers('Напр. від 2 шт. −5%, від 3 шт. −10%.')],
    },
    { name: 'termsLink', type: 'text', label: 'Сторінка оферти', defaultValue: '/terms-and-conditions' },
    {
      name: 'quickCities',
      type: 'text',
      label: 'Швидкий вибір міст (через кому)',
      defaultValue: QUICK_CITIES.join(', '),
    },
    {
      type: 'row',
      fields: [
        {
          name: 'carriers',
          type: 'select',
          label: 'Перевізники',
          hasMany: true,
          defaultValue: Object.keys(CARRIERS),
          options: Object.entries(CARRIERS).map(([value, c]) => ({ value, label: c.label })),
          admin: { width: '50%' },
        },
        {
          name: 'payments',
          type: 'select',
          label: 'Способи оплати',
          hasMany: true,
          defaultValue: Object.keys(PAYMENTS),
          options: Object.entries(PAYMENTS).map(([value, p]) => ({ value, label: p.label })),
          admin: { width: '50%' },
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
        { name: 'picker', type: 'ui', admin: { components: { Field: '@/components/admin/SenderPicker#SenderPicker' } } },
        {
          type: 'row',
          fields: [
            { name: 'city', type: 'text', label: 'Місто', admin: { width: '40%', readOnly: true } },
            { name: 'point', type: 'text', label: 'Відділення', admin: { width: '60%', readOnly: true } },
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
      name: 'notify',
      type: 'group',
      label: 'Сповіщення менеджерам (Telegram)',
      admin: { description: 'Менеджер дізнається одразу: ім’я, телефон, товари, сума й посилання для клієнта.' },
      fields: [
        { name: 'connect', type: 'ui', admin: { components: { Field: '@/components/admin/NotifySettings#NotifySettings' } } },
        { name: 'telegram', type: 'json', admin: { hidden: true } },
        {
          name: 'emails',
          type: 'text',
          label: 'Email менеджерів для нових замовлень (через кому)',
          admin: { description: 'Лист про кожне нове замовлення. Порожньо — лише Telegram.' },
        },
        {
          type: 'row',
          fields: [
            { name: 'callback', type: 'checkbox', label: 'Просять передзвонити', defaultValue: true, admin: { width: '33%' } },
            { name: 'cardDeclined', type: 'checkbox', label: 'Картка не пройшла', defaultValue: true, admin: { width: '33%' } },
            { name: 'newOrder', type: 'checkbox', label: 'Кожне нове замовлення', defaultValue: false, admin: { width: '34%' } },
          ],
        },
      ],
    },
    {
      name: 'fiscal',
      type: 'group',
      label: 'Фіскальні чеки (Checkbox)',
      admin: {
        description:
          'ПРРО Checkbox: ключ ліцензії каси й PIN касира — у змінних сервера CHECKBOX_LICENSE_KEY і CHECKBOX_PIN (або CHECKBOX_LOGIN / CHECKBOX_PASSWORD). Для тесту — тестова каса з кабінету Checkbox.',
      },
      fields: [
        { name: 'cardAuto', type: 'checkbox', label: 'Видавати чек автоматично при оплаті карткою', defaultValue: true },
        {
          name: 'codByCarrier',
          type: 'checkbox',
          label: 'Накладений платіж: чек видає перевізник (Нова Пошта «Контроль оплати»)',
          defaultValue: true,
          admin: { description: 'Вимкніть, якщо чеки за накладений платіж видаєте самі — тоді кнопка «Видати чек» у замовленні.' },
        },
      ],
    },
    {
      name: 'bank',
      type: 'group',
      label: 'Реквізити для переказу',
      fields: [
        { name: 'receiver', type: 'text', label: 'Отримувач', defaultValue: 'ФОП Демо Магазин (зразок)' },
        { name: 'iban', type: 'text', label: 'IBAN', defaultValue: 'UA00 0000 0000 0000 0000 0000 0000 0 (демо)' },
        { name: 'code', type: 'text', label: 'ЄДРПОУ / ІПН', defaultValue: '0000000000' },
        {
          name: 'note',
          type: 'textarea',
          label: 'Примітка',
          defaultValue: 'Демо-магазин: реквізити показані як зразок, не переказуйте кошти.',
        },
      ],
    },
  ],
}
