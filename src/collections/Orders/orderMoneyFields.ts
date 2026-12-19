// The money part of an order's «Покупець і доставка» tab (./orderDataTab): payment (type, its status, prepayment, the
// WayForPay answers, the fiscal receipt), totals in kopecks (goods, promo code and discount, delivery, bonuses,
// certificate) and refunds. Change only through server code that checks lib/checkout/stageRules. Payload field configs.
import type { Field } from 'payload'

import { PAYMENTS } from '@/lib/checkout/options'
import { staffOnly, options } from './fieldKit'

export const moneyFields: Field[] = [
  {
    name: 'payment',
    type: 'group',
    label: 'Оплата',
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'type',
            type: 'select',
            label: 'Спосіб оплати',
            options: options(PAYMENTS),
            admin: { width: '50%' },
          },
        ],
      },
      // Payment ids, prepayment and the fiscal receipt: the panel on top shows what matters, the raw values stay folded
      // (a collapsible is presentational: no schema change)
      {
        type: 'collapsible',
        label: 'Службові дані оплати',
        admin: {
          initCollapsed: true,
          description: 'Номер платежу, передоплата, фіскальний чек — заповнюються самі.',
        },
        fields: [
          {
            name: 'reference',
            type: 'text',
            label: 'Платіж WayForPay',
            admin: { readOnly: true },
          },
          {
            name: 'log',
            access: { read: staffOnly },
            type: 'textarea',
            label: 'Відповіді платіжної системи',
            admin: { readOnly: true, hidden: true },
          },
          // Cash on delivery guardrails (lib/checkout/codGuard): the prepayment asked / paid by card (kopecks), the rest
          // is the waybill's cash on delivery; the risk notes for the manager's call
          {
            type: 'row',
            fields: [
              {
                name: 'prepay',
                type: 'number',
                label: 'Передоплата, коп.',
                admin: { width: '25%', readOnly: true },
              },
              {
                name: 'prepaid',
                type: 'number',
                label: 'Передоплачено, коп.',
                admin: { width: '25%', readOnly: true },
              },
              {
                name: 'risk',
                access: { read: staffOnly },
                type: 'text',
                label: 'Ризик відмови',
                admin: { width: '50%', readOnly: true },
              },
            ],
          },
          {
            type: 'row',
            fields: [
              {
                name: 'receiptId',
                type: 'text',
                label: 'Чек Checkbox (id)',
                admin: { readOnly: true, hidden: true },
              },
              {
                name: 'receiptFiscalCode',
                type: 'text',
                label: 'Фіскальний номер чека',
                admin: { width: '50%', readOnly: true },
              },
              {
                name: 'receiptUrl',
                type: 'text',
                label: 'Посилання на чек',
                admin: { width: '50%', readOnly: true },
              },
            ],
          },
          {
            name: 'receiptError',
            type: 'text',
            label: 'Помилка чека',
            admin: { readOnly: true },
          },
        ],
      },
    ],
  },
  {
    name: 'totals',
    type: 'group',
    label: 'Суми (копійки)',
    // Computed when the order is placed (the panel on top shows them in hryvnias); refunds change them through
    // «Повернення коштів». Data only.
    admin: { readOnly: true, hidden: true },
    fields: [
      {
        type: 'row',
        fields: [
          { name: 'subtotal', type: 'number', label: 'Товари', admin: { width: '25%' } },
          {
            name: 'volumeDiscount',
            type: 'number',
            label: 'Більше — вигідніше',
            admin: { width: '25%' },
          },
          { name: 'discountCode', type: 'text', label: 'Промокод', admin: { width: '25%' } },
          { name: 'discount', type: 'number', label: 'Знижка за кодом', admin: { width: '25%' } },
        ],
      },
      // «Збери свій набір» (lib/bundles): the sets' discount and what they were
      {
        type: 'row',
        fields: [
          {
            name: 'bundleDiscount',
            type: 'number',
            label: 'Знижка за набір',
            admin: { width: '25%' },
          },
          { name: 'bundleNote', type: 'text', label: 'Набори', admin: { width: '75%' } },
        ],
      },
      // Every discount that applied (lib/discounts/engine): id, code, title, class, amount — the per-line split is
      // in «lines» (each line's discounts and total)
      { name: 'applied', type: 'json', label: 'Знижки (усі)', admin: { readOnly: true } },
      { name: 'discountTotal', type: 'number', label: 'Знижки разом', admin: { readOnly: true } },
      // Bonuses and a gift certificate (lib/bonuses.server, lib/giftCards.server): what paid part of the order;
      // «amount» is what is left to pay
      {
        type: 'row',
        fields: [
          {
            name: 'bonusSpent',
            type: 'number',
            label: 'Оплачено бонусами',
            admin: { width: '25%' },
          },
          {
            name: 'bonusEarned',
            type: 'number',
            label: 'Бонусів нараховано',
            admin: { width: '25%' },
          },
          { name: 'giftCardCode', type: 'text', label: 'Сертифікат', admin: { width: '25%' } },
          {
            name: 'giftCard',
            type: 'number',
            label: 'Оплачено сертифікатом',
            admin: { width: '25%' },
          },
        ],
      },
    ],
  },
  // «Повернення коштів» (lib/checkout/refund.server): each refund with its lines, parts, how and the return receipt
  {
    access: { read: staffOnly },
    name: 'refunds',
    type: 'array',
    label: 'Повернення коштів',
    labels: { singular: 'Повернення', plural: 'Повернення' },
    // Shown in the panel on top (Оплата → повернення). The condition stays: it keeps the columns' nullability.
    admin: {
      readOnly: true,
      hidden: true,
      condition: (data) => (data?.refunds?.length ?? 0) > 0,
    },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'at',
            type: 'date',
            label: 'Коли',
            admin: { width: '25%', date: { pickerAppearance: 'dayAndTime' } },
          },
          { name: 'by', type: 'text', label: 'Хто', admin: { width: '25%' } },
          {
            name: 'reason',
            type: 'select',
            label: 'Причина',
            options: [
              { value: 'return', label: 'Повернув товар' },
              { value: 'defect', label: 'Брак / пошкодження' },
              { value: 'wrong', label: 'Не той товар' },
              { value: 'cancel', label: 'Скасування після оплати' },
              { value: 'other', label: 'Інше' },
            ],
            admin: { width: '25%' },
          },
          {
            name: 'method',
            type: 'select',
            label: 'Як повернули гроші',
            options: [
              { value: 'card', label: 'На картку (WayForPay)' },
              { value: 'transfer', label: 'Переказ на картку' },
              { value: 'cash', label: 'Готівкою' },
              { value: 'other', label: 'Інше' },
              { value: 'none', label: 'Без грошей (сертифікат / бонуси)' },
            ],
            admin: { width: '25%' },
          },
        ],
      },
      { name: 'lines', type: 'json', label: 'Товари' },
      {
        type: 'row',
        fields: [
          { name: 'goods', type: 'number', label: 'Разом, коп.', admin: { width: '20%' } },
          { name: 'money', type: 'number', label: 'Гроші, коп.', admin: { width: '20%' } },
          { name: 'gift', type: 'number', label: 'На сертифікат, коп.', admin: { width: '20%' } },
          { name: 'bonus', type: 'number', label: 'Бонусами, коп.', admin: { width: '20%' } },
          {
            name: 'bonusVoid',
            type: 'number',
            label: 'Нараховані бонуси знято, коп.',
            admin: { width: '20%' },
          },
        ],
      },
      {
        type: 'row',
        fields: [
          {
            name: 'wfpStatus',
            type: 'text',
            label: 'Відповідь WayForPay',
            admin: { width: '50%' },
          },
          {
            name: 'restocked',
            type: 'checkbox',
            label: 'Товар на склад',
            admin: { width: '50%' },
          },
        ],
      },
      {
        type: 'row',
        fields: [
          {
            name: 'receiptId',
            type: 'text',
            label: 'Чек повернення (id)',
            admin: { width: '34%' },
          },
          {
            name: 'receiptFiscalCode',
            type: 'text',
            label: 'Фіскальний номер',
            admin: { width: '33%' },
          },
          {
            name: 'receiptUrl',
            type: 'text',
            label: 'Посилання на чек',
            admin: { width: '33%' },
          },
        ],
      },
      { name: 'receiptError', type: 'text', label: 'Помилка чека' },
      { name: 'comment', type: 'textarea', label: 'Коментар' },
    ],
  },
]
