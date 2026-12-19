// The order's sidebar fields (number, stage, cancel reason, payment status, manager's note, recovery, source…) and the
// gift certificate group, added by ./checkoutFields ordersOverride. Payload field configs.
import type { Field } from 'payload'

import { CANCEL_REASONS, PAYMENT_STATUSES } from '@/lib/checkout/options'
import { staffOnly } from './fieldKit'

export const sidebar: Field[] = [
  {
    name: 'orderNumber',
    type: 'number',
    label: 'Номер замовлення',
    unique: true,
    index: true,
    // The title and the panel on top show it
    admin: { position: 'sidebar', readOnly: true, hidden: true },
  },
  {
    name: 'cancelReason',
    type: 'select',
    label: 'Причина скасування',
    options: CANCEL_REASONS,
    admin: {
      position: 'sidebar',
      readOnly: true,
      condition: (data) => data?.status === 'cancelled',
    },
  },
  // «Курс закінчується» (lib/reorder.server): when the reminder went, how, with which one-off code (or why it was
  // skipped: «reordered» — the buyer ordered these again, «expired» — found too late)
  {
    access: { read: staffOnly },
    name: 'reorder',
    type: 'group',
    label: 'Нагадування про повторну покупку',
    admin: { position: 'sidebar', readOnly: true, condition: (data) => !!data?.reorder?.sentAt },
    fields: [
      { name: 'sentAt', type: 'date', label: 'Коли' },
      { name: 'via', type: 'text', label: 'Як' },
      { name: 'code', type: 'text', label: 'Код знижки' },
    ],
  },
  // «Відгук після отримання» (lib/reviewAsk.server): when the order became «Отримане» (set by reviewReceivedHook) and when /
  // how the buyer was asked for a review (via «reviewed» / «late» = skipped for good)
  {
    access: { read: staffOnly },
    name: 'reviewAsk',
    type: 'group',
    label: 'Прохання про відгук',
    admin: {
      position: 'sidebar',
      readOnly: true,
      // Human lines («Попросили 16 груд. у Telegram») instead of the raw fields and their service words. Filled by
      // itself: «Отримано» when the order became «Отримане»; N days later (Оформлення й доставка → «Відгук після
      // отримання») the buyer gets the review link — sentAt + via (telegram / sms / email; reviewed — already left
      // a review, late — over 45 days passed)
      components: { Field: '@/components/admin/ReviewAskField#ReviewAskField' },
      condition: (data) => !!data?.reviewAsk?.receivedAt,
    },
    fields: [
      { name: 'receivedAt', type: 'date', label: 'Отримано' },
      { name: 'sentAt', type: 'date', label: 'Попросили' },
      { name: 'via', type: 'text', label: 'Як' },
    ],
  },
  // «Підписка» (lib/subscriptions.server): which subscription the order belongs to and its number there (1 = the order
  // that started it). Plain numbers, not a relationship (a new relationship column rebuilds the orders table).
  {
    access: { read: staffOnly },
    name: 'subscription',
    type: 'group',
    label: 'Підписка',
    admin: { position: 'sidebar', readOnly: true, condition: (data) => !!data?.subscription?.ref },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'ref',
            type: 'number',
            label: 'Підписка №',
            index: true,
            admin: { width: '50%' },
          },
          { name: 'seq', type: 'number', label: 'Доставка №', admin: { width: '50%' } },
        ],
      },
    ],
  },
  // Edited in the panel on top (OrderPanel «Нотатка менеджера»)
  {
    name: 'managerNote',
    access: { read: staffOnly },
    type: 'textarea',
    label: 'Нотатка менеджера',
    admin: { position: 'sidebar', hidden: true },
  },
  {
    access: { read: staffOnly },
    name: 'recovery',
    type: 'group',
    label: 'Довели до замовлення',
    // Filled from «Незавершені» (components/admin/Recovery); shown only on the orders it concerns
    admin: {
      position: 'sidebar',
      condition: (data) => !!(data?.recovery?.recovered || data?.recovery?.handled),
      description:
        'Позначка з розділу «Незавершені»: як менеджер допоміг покупцю оформити замовлення.',
    },
    fields: [
      {
        name: 'recovered',
        type: 'select',
        label: 'Як саме',
        options: [
          { value: 'call', label: 'Після дзвінка' },
          { value: 'link', label: 'За посиланням' },
          { value: 'cod', label: 'Накладений замість картки' },
        ],
      },
      { name: 'handled', type: 'checkbox', label: 'Невдалу оплату вже опрацювали' },
      // Calls from «Незавершені» (lib/checkout/contactLog)
      { name: 'callAgainAt', type: 'date', admin: { hidden: true } },
      { name: 'log', type: 'json', admin: { hidden: true } },
    ],
  },
  {
    name: 'paymentStatus',
    type: 'select',
    label: 'Оплата',
    defaultValue: 'pending',
    options: PAYMENT_STATUSES.map(({ value, label }) => ({ value, label })),
    // Set by WayForPay, «Оплачено» and refunds in the panel on top (shown there); a direct REST update can't change
    // it — only server code with overrideAccess, which follows lib/checkout/stageRules
    access: { update: () => false },
    admin: { position: 'sidebar', readOnly: true, hidden: true },
  },
]

// A gift certificate bought on /gift-card (POST /next/gift-card): the recipient, and the code once it is paid
// (lib/giftCards.server issueGiftCards)
export const giftField: Field = {
  name: 'gift',
  type: 'group',
  label: 'Подарунковий сертифікат',
  admin: {
    condition: (data) => !!data?.gift?.recipientEmail,
    description: 'Це покупка сертифіката: код надсилається отримувачу одразу після оплати.',
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'recipientName', type: 'text', label: 'Кому', admin: { width: '34%' } },
        {
          name: 'recipientEmail',
          type: 'email',
          label: 'Email отримувача',
          admin: { width: '33%' },
        },
        {
          name: 'codes',
          type: 'text',
          label: 'Код сертифіката',
          admin: { width: '33%', readOnly: true },
        },
      ],
    },
    { name: 'message', type: 'textarea', label: 'Побажання' },
  ],
}
