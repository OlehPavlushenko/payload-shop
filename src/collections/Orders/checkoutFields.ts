// What the storefront checkout (POST /next/checkout, lib/checkout/placeOrder) stores on an order, on top of the
// ecommerce plugin's fields (items, customer, customerEmail, status, amount): the shop's order number, the buyer's
// contacts, delivery (carrier, method, city, branch or courier address, the carrier directory refs for waybills
// later), payment (type, its own status, the WayForPay reference), totals in kopecks (goods, promo code and its
// discount, free delivery) and a snapshot of the lines (title, options, price) so the order reads the same after
// products change; the manager's fields (stage, cancel reason, note, waybill) and panel (components/admin/OrderPanel,
// endpoints ./endpoints). ordersOverride() adds them to the plugin's collection: a tab «Усі дані замовлення», sidebar
// fields, Ukrainian labels, list columns and the buyer's Telegram updates (afterChange). Uses Payload field types and lib/checkout/options.
import type { CollectionConfig, Field, Tab } from 'payload'

import { allowField } from '@/access/roles'
import { CHANNELS } from '@/lib/attribution'
import {
  CANCEL_REASONS,
  CARRIERS,
  METHODS,
  ORDER_STAGES,
  PAYMENT_STATUSES,
  PAYMENTS,
} from '@/lib/checkout/options'

import { orderTelegramHook } from '@/lib/buyerTelegram.server'
import { orderSmsHook } from '@/lib/smsOrders.server'
import { orderCancelledHook } from '@/lib/emails.server'
import { orderMoneyHook } from '@/lib/orderMoney.server'
import { subscriptionOrderHook } from '@/lib/subscriptions.server'
import { reviewReceivedHook } from '@/lib/reviewAsk.server'
import { SOCIAL_PROOF_TAG } from '@/lib/socialProof.server'
import { RECOMMENDATIONS_TAG } from '@/lib/recommendations.server'
import { revalidateTag } from '@/lib/revalidate'
import { forgetOrderHistory, orderHistory } from '@/lib/orders/orderHistory.server'

import { orderEndpoints } from './endpoints'

// The shop's own notes on an order (manager's note, recovery, payment answers, refunds, where it came from): the
// orders job reads them; a buyer reading their own order over the API doesn't (the storefront reads with overrideAccess)
const staffOnly = allowField('orders')

const options = (o: Record<string, string | { label: string }>) =>
  Object.entries(o).map(([value, v]) => ({ value, label: typeof v === 'string' ? v : v.label }))

const sidebar: Field[] = [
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
const giftField: Field = {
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

const deliveryTab: Tab = {
  label: 'Покупець і доставка',
  description:
    'Тут можна виправити імʼя, телефон чи адресу, якщо покупець попросив, — і натиснути «Зберегти». Етап, оплату й ТТН змінюйте кнопками в панелі зверху.',
  fields: [
    {
      name: 'contact',
      type: 'group',
      label: 'Покупець',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'fullName', type: 'text', label: 'Ім’я та прізвище', admin: { width: '50%' } },
            { name: 'phone', type: 'text', label: 'Телефон', index: true, admin: { width: '50%' } },
          ],
        },
        { name: 'dontCall', type: 'checkbox', label: 'Не телефонувати для підтвердження' },
        {
          name: 'telegramChat',
          type: 'text',
          label: 'Telegram покупця',
          admin: {
            readOnly: true,
            condition: (_, sibling) => !!sibling?.telegramChat,
            description:
              'Покупець підписався на статус: підтвердження, оплата, ТТН і чек приходять йому в Telegram самі.',
          },
        },
        { name: 'comment', type: 'textarea', label: 'Коментар покупця' },
        {
          name: 'giftNote',
          type: 'textarea',
          label: 'Подарунок',
          admin: {
            readOnly: true,
            condition: (_, sibling) => !!sibling?.giftNote,
            description: 'Набір як подарунок: пакування й текст листівки (з «Збери свій набір»).',
          },
        },
      ],
    },
    {
      name: 'delivery',
      type: 'group',
      label: 'Доставка',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'carrier',
              type: 'select',
              label: 'Перевізник',
              options: options(CARRIERS),
              admin: { width: '50%' },
            },
            {
              name: 'method',
              type: 'select',
              label: 'Спосіб',
              options: options(METHODS),
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'summary',
          type: 'text',
          label: 'Куди',
          admin: { description: 'Рядок для накладної та листа.' },
        },
        {
          type: 'row',
          fields: [
            { name: 'city', type: 'text', label: 'Місто', admin: { width: '50%' } },
            {
              name: 'point',
              type: 'text',
              label: 'Відділення / поштомат',
              admin: { width: '50%' },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'street', type: 'text', label: 'Вулиця', admin: { width: '40%' } },
            { name: 'house', type: 'text', label: 'Будинок', admin: { width: '20%' } },
            { name: 'apartment', type: 'text', label: 'Квартира', admin: { width: '20%' } },
            { name: 'zip', type: 'text', label: 'Індекс', admin: { width: '20%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'cityRef',
              type: 'text',
              label: 'Код міста в довіднику',
              admin: { width: '50%', readOnly: true, hidden: true },
            },
            {
              name: 'pointRef',
              type: 'text',
              label: 'Код відділення в довіднику',
              admin: { width: '50%', readOnly: true, hidden: true },
            },
          ],
        },
        { name: 'free', type: 'checkbox', label: 'Безкоштовна доставка (платить магазин)' },
        {
          name: 'waybill',
          type: 'text',
          label: 'ТТН',
          admin: { readOnly: true, description: 'Створюється й видаляється в панелі зверху' },
        },
        { name: 'waybillRef', type: 'text', admin: { hidden: true } },
      ],
    },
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
    {
      // Where the buyer came from is shown in the panel on top; here the marks themselves, read-only and folded
      type: 'collapsible',
      label: 'Звідки прийшов покупець (мітки)',
      admin: {
        initCollapsed: true,
        description:
          'Останній візит із мітками (UTM, реклама, інший сайт) за 30 днів до замовлення.',
      },
      fields: [
        {
          access: { read: staffOnly },
          name: 'source',
          type: 'group',
          label: false,
          admin: { readOnly: true, hideGutter: true },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'channel',
                  type: 'select',
                  label: 'Канал',
                  options: options(CHANNELS),
                  index: true,
                  admin: { width: '50%' },
                },
                {
                  name: 'firstChannel',
                  type: 'select',
                  label: 'Перший візит — канал',
                  options: options(CHANNELS),
                  admin: { width: '50%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'utmSource', type: 'text', label: 'utm_source', admin: { width: '33%' } },
                { name: 'utmMedium', type: 'text', label: 'utm_medium', admin: { width: '33%' } },
                {
                  name: 'utmCampaign',
                  type: 'text',
                  label: 'utm_campaign',
                  admin: { width: '33%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'referrer',
                  type: 'text',
                  label: 'Звідки перейшов',
                  admin: { width: '50%' },
                },
                { name: 'landing', type: 'text', label: 'Сторінка входу', admin: { width: '50%' } },
              ],
            },
            {
              name: 'firstVisit',
              type: 'text',
              label: 'Перший візит',
              admin: { readOnly: true, hidden: true },
            },
          ],
        },
      ],
    },
    {
      name: 'lines',
      type: 'json',
      label: 'Рядки замовлення (знімок)',
      // The panel on top shows the goods with photos
      admin: {
        readOnly: true,
        hidden: true,
        description: 'Назва, варіант, ціна й кількість на момент замовлення.',
      },
    },
    {
      // App «ads»: the buyer's cookie choice and browser ids until the purchase goes to GA4 / Meta (lib/ads/server)
      name: 'ads',
      type: 'json',
      access: { read: () => false, update: () => false },
      admin: { readOnly: true, hidden: true },
    },
    {
      // App «abTests»: the A/B tests the buyer saw before ordering, «12:b» (lib/ab.server exposedOf → results)
      name: 'ab',
      type: 'json',
      access: { read: () => false, update: () => false },
      admin: { readOnly: true, hidden: true },
    },
  ],
}

// «Купили N разів за тиждень» (lib/socialProof.server) and «Часто купують разом» (lib/recommendations.server) count
// orders: mark their caches stale when one is placed or changes («max» = the next visitor still gets the old numbers
// at once and they are recounted in the background; expire 0 made that visitor wait for a year of orders to be
// re-read — 3 s at 30 000 orders, after every stage change; scale test 2026-12-09).
// Scripts run outside Next (no cache to drop there): skipped quietly.
const refreshSocialProof = ({
  doc,
  req,
}: {
  doc: unknown
  req: { context: Record<string, unknown> }
}) => {
  if (!req.context.disableRevalidate) {
    try {
      revalidateTag(SOCIAL_PROOF_TAG, 'max')
      revalidateTag(RECOMMENDATIONS_TAG, 'max')
    } catch {
      // outside a Next request
    }
  }
  return doc
}

/** The plugin's orders collection with the checkout's fields. */
export function ordersOverride(c: CollectionConfig): CollectionConfig {
  const fields = c.fields.map((f): Field => {
    // The plugin's «Доставка» tab (its shippingAddress, unused: the checkout fills «Доставка і оплата») goes away;
    // its fields stay hidden in our tab, so the table keeps its columns
    // The plugin's tabs go: its «Товари» list («Товар 01»…) and «Доставка» (shippingAddress, unused) stay in the
    // data but hidden — the panel on top shows the goods with photos; one tab «Усі дані замовлення» stays for the
    // raw fields
    if (f.type === 'tabs') {
      const hidden = f.tabs
        .flatMap((t) => t.fields)
        .map((x) => ({ ...x, admin: { ...x.admin, hidden: true } }) as Field)
      return { ...f, tabs: [{ ...deliveryTab, fields: [...deliveryTab.fields, ...hidden] }] }
    }
    // The plugin's sidebar row «Сума · Валюта»: the panel on top shows the sum
    if (f.type === 'row' && f.fields.some((x) => 'name' in x && x.name === 'amount')) {
      return {
        ...f,
        fields: f.fields.map(
          (x) => ({ ...x, admin: { ...x.admin, readOnly: true, hidden: true } }) as Field,
        ),
      }
    }
    // The plugin's payment records (Stripe): only on the orders that have them
    if ('name' in f && f.name === 'transactions') {
      return {
        ...f,
        admin: {
          ...f.admin,
          condition: (data) => Array.isArray(data?.transactions) && data.transactions.length > 0,
        },
      } as Field
    }
    // The sum, currency and account are the order's facts: read-only (refunds go through the panel) and hidden —
    // the panel on top shows them (grey copies in the sidebar only confused managers, admin pass 5)
    if ('name' in f && ['amount', 'currency', 'customer', 'customerEmail'].includes(f.name)) {
      return {
        ...f,
        access: { ...('access' in f ? f.access : {}), update: () => false },
        admin: { ...f.admin, readOnly: true, hidden: true },
      } as Field
    }
    // The shop's stages instead of the plugin's four (its values kept)
    if ('name' in f && f.name === 'status' && f.type === 'select') {
      // Changed only by the panel's buttons (cancelling returns the stock, a refund moves money)
      // A direct REST update can't change it either (only the panel's endpoints, lib/checkout/stageRules)
      return {
        ...f,
        label: 'Етап',
        access: { ...f.access, update: () => false },
        admin: { ...f.admin, readOnly: true, hidden: true },
        options: ORDER_STAGES.map(({ value, label }) => ({ value, label })),
      }
    }
    return f
  })
  // The manager's panel on top of the order: stage buttons, buyer, waybill (components/admin/OrderPanel)
  const panel: Field = {
    name: 'panel',
    type: 'ui',
    admin: { components: { Field: '@/components/admin/OrderPanel#OrderPanel' } },
  }
  return {
    ...c,
    labels: { singular: 'Замовлення', plural: 'Замовлення' },
    admin: {
      ...c.admin,
      group: 'Магазин',
      useAsTitle: 'orderNumber',
      // The plugin's generic «Замовлення представляють намір клієнта…» above the panel says nothing to a manager
      description: undefined,
      // The manager's work table instead of the default list (components/admin/OrdersList)
      components: {
        ...c.admin?.components,
        views: {
          ...c.admin?.components?.views,
          list: { Component: '@/components/admin/OrdersList#OrdersList' },
        },
      },
      defaultColumns: [
        'orderNumber',
        'createdAt',
        'contact.fullName',
        'amount',
        'status',
        'paymentStatus',
        'delivery.waybill',
        'source.channel',
      ],
    },
    endpoints: [...(Array.isArray(c.endpoints) ? c.endpoints : []), ...orderEndpoints],
    // The subscribed buyer hears of each change in Telegram (lib/buyerTelegram.server); money hooks: a paid certificate
    // is issued, a cancelled order gives back its bonuses and certificate money, «Отримане» makes earned bonuses
    // usable (lib/orderMoney.server)
    hooks: {
      ...c.hooks,
      beforeChange: [
        ...(c.hooks?.beforeChange ?? []),
        reviewReceivedHook as never,
        orderHistory.beforeChange as never,
      ],
      afterChange: [
        ...(c.hooks?.afterChange ?? []),
        // «Хронологія» of the order panel: what changed, who, when (lib/orders/orderHistory.server)
        orderHistory.afterChange as never,
        orderMoneyHook as never,
        orderTelegramHook as never,
        orderSmsHook as never,
        orderCancelledHook as never,
        subscriptionOrderHook as never,
        refreshSocialProof as never,
      ],
      // the order's «Хронологія» rows hold the buyer's name / phone / note: deleted with it
      afterDelete: [...(c.hooks?.afterDelete ?? []), forgetOrderHistory as never],
    },
    fields: [panel, ...fields, giftField, ...sidebar],
  }
}
