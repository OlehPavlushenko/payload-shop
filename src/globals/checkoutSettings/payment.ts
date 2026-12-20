// CheckoutSettings tab «Оплата»: payment types, bank details for «Переказ на рахунок», cash on delivery guardrails,
// «Оплата частинами», fiscal receipts (card orders automatically, cash on delivery by carrier).
// Part of src/globals/CheckoutSettings.ts (the global assembles its tabs); field names and defaults are the schema.
import type { Tab } from 'payload'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { PAYMENTS } from '@/lib/checkout/options'

export const paymentTab: Tab = {
  label: 'Оплата',
  description:
    'Способи оплати, реквізити для переказу, накладений платіж, оплата частинами, фіскальні чеки.',
  fields: [
    {
      name: 'payments',
      type: 'select',
      label: 'Способи оплати',
      hasMany: true,
      defaultValue: Object.keys(PAYMENTS),
      options: Object.entries(PAYMENTS).map(([value, p]) => ({ value, label: p.label })),
      admin: { description: 'Що бачить покупець на оформленні. Картка — WayForPay.' },
    },
    {
      name: 'bank',
      type: 'group',
      label: 'Реквізити для переказу',
      fields: [
        {
          name: 'receiver',
          type: 'text',
          label: 'Отримувач',
          defaultValue: 'ФОП Демо Магазин (зразок)',
        },
        {
          name: 'iban',
          type: 'text',
          label: 'IBAN',
          defaultValue: 'UA00 0000 0000 0000 0000 0000 0000 0 (демо)',
        },
        { name: 'code', type: 'text', label: 'ЄДРПОУ / ІПН', defaultValue: '0000000000' },
        {
          name: 'note',
          type: 'textarea',
          label: 'Примітка',
          defaultValue: 'Демо-магазин: реквізити показані як зразок, не переказуйте кошти.',
        },
      ],
    },
    // Cash on delivery guardrails (lib/checkout/codGuard): every field empty = off
    {
      name: 'codGuard',
      type: 'group',
      label: 'Накладений платіж: захист від відмов',
      admin: {
        description:
          'Відмови від посилок коштують доставку в обидва боки. Порожнє поле — правило вимкнене. Відмову рахуємо, коли замовлення скасовано з причиною «Не забрав посилку».',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'prepay',
              type: 'number',
              label: 'Передоплата карткою, ₴',
              min: 0,
              admin: {
                width: '25%',
                placeholder: 'напр. 150',
                description: 'Решту покупець платить на пошті.',
              },
            },
            {
              name: 'prepayFor',
              type: 'select',
              label: 'Передоплата для кого',
              options: [
                { value: 'new', label: 'Нові покупці (ще не отримали жодного замовлення)' },
                { value: 'all', label: 'Усі' },
              ],
              admin: { width: '25%', placeholder: 'Нові покупці' },
            },
            {
              name: 'maxAmount',
              type: 'number',
              label: 'Накладений платіж до, ₴',
              min: 0,
              admin: {
                width: '25%',
                placeholder: 'без ліміту',
                description: 'Дорожчі замовлення — лише карткою чи переказом.',
              },
            },
            {
              name: 'refusals',
              type: 'number',
              label: 'Не пропонувати після відмов',
              min: 0,
              admin: {
                width: '25%',
                placeholder: 'напр. 2',
                description: 'Скільки посилок той самий телефон не забрав.',
              },
            },
          ],
        },
        {
          name: 'riskFrom',
          type: 'number',
          label: 'Позначати для дзвінка замовлення від, ₴',
          min: 0,
          admin: {
            description:
              'Нові покупці й ті, хто вже відмовлявся, позначаються завжди — менеджер бачить це в замовленні.',
          },
        },
      ],
    },
    {
      name: 'installments',
      type: 'group',
      label: 'Оплата частинами',
      admin: {
        description:
          'Бейдж «від N ₴/міс» і калькулятор на сторінці товару. Поки інформаційно; підключення банку — окремо.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'enabled',
              type: 'checkbox',
              label: 'Показувати',
              defaultValue: true,
              admin: { width: '33%' },
            },
            {
              name: 'maxMonths',
              type: 'number',
              label: 'Найбільше місяців',
              defaultValue: 10,
              min: 2,
              max: 24,
              admin: { width: '33%' },
            },
            {
              name: 'minSum',
              type: 'number',
              label: 'Від суми, ₴',
              defaultValue: 500,
              min: 0,
              admin: { width: '34%' },
            },
          ],
        },
      ],
    },
    {
      name: 'fiscal',
      type: 'group',
      // Cash register settings: admins only in the API (the server reads them via the Local API)
      access: { read: adminOnlyFieldAccess },
      label: 'Фіскальні чеки (Checkbox)',
      admin: {
        description:
          'ПРРО Checkbox: ключ ліцензії каси й PIN касира вписує розробник у налаштуваннях сервера (раз, під час підключення). Для тесту — тестова каса з кабінету Checkbox.',
      },
      fields: [
        {
          name: 'cardAuto',
          type: 'checkbox',
          label: 'Видавати чек автоматично при оплаті карткою',
          defaultValue: true,
        },
        {
          name: 'codByCarrier',
          type: 'checkbox',
          label: 'Накладений платіж: чек видає перевізник (Нова Пошта «Контроль оплати»)',
          defaultValue: true,
          admin: {
            description:
              'Вимкніть, якщо чеки за накладений платіж видаєте самі — тоді кнопка «Видати чек» у замовленні.',
          },
        },
      ],
    },
  ],
}
