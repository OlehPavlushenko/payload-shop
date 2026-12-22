// An order's tab «Покупець і доставка» (./checkoutFields ordersOverride): contacts, delivery (carrier, method, city,
// branch or courier address, waybill), the money fields (./orderMoneyFields), where the buyer came from, the lines
// snapshot, ads and A/B marks. Payload field configs.
import type { Tab } from 'payload'

import { CHANNELS } from '@/lib/attribution'
import { CARRIERS, METHODS } from '@/lib/checkout/options'
import { staffOnly, options } from './fieldKit'
import { moneyFields } from './orderMoneyFields'

export const deliveryTab: Tab = {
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
    ...moneyFields,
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
      // App «ads»: the buyer's cookie choice and browser ids until the purchase goes to the ad accounts (lib/ads/server)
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
