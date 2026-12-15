// «Подарункові сертифікати»: one record per certificate the shop sold (POST /next/gift-card → paid → issued by
// lib/orderMoney.server) or made by hand: the code (GIFT-XXXX-XXXX), the starting sum and what is left, until when it
// works, who it is for, the order it was bought with, and every use (order, sum, when; «returned» once that order
// was cancelled). Blocked or expired certificates can't be used at checkout. Admins only; sums in kopecks.
import type { CollectionConfig } from 'payload'

import { allow } from '@/access/roles'
import { newGiftCode } from '@/lib/giftCards'

export const GiftCards: CollectionConfig = {
  slug: 'gift-cards',
  labels: { singular: 'Подарунковий сертифікат', plural: 'Подарункові сертифікати' },
  access: {
    create: allow('orders'),
    read: allow('orders'),
    update: allow('orders'),
    delete: allow('owner'),
  },
  admin: {
    useAsTitle: 'code',
    defaultColumns: ['code', 'initial', 'balance', 'status', 'recipientEmail', 'expiresAt'],
    description:
      'Сертифікати, куплені на сайті, з’являються тут самі після оплати; тут можна створити й вручну (напр. для подарунка партнеру). Номінали, картинка й умови — у «Налаштування → Оформлення й доставка», вкладка «Знижки й бонуси».',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'code',
          type: 'text',
          label: 'Код',
          required: true,
          unique: true,
          index: true,
          defaultValue: () => newGiftCode(),
          admin: { width: '34%' },
        },
        {
          name: 'status',
          type: 'select',
          label: 'Стан',
          defaultValue: 'active',
          options: [
            { value: 'active', label: 'Діє' },
            { value: 'blocked', label: 'Заблоковано' },
          ],
          admin: { width: '33%' },
        },
        { name: 'expiresAt', type: 'date', label: 'Діє до', admin: { width: '33%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'initial',
          type: 'number',
          label: 'Номінал',
          required: true,
          min: 0,
          admin: {
            width: '50%',
            components: {
              Field: '@/components/admin/HryvniaField#HryvniaField',
              Cell: '@/components/admin/PriceCell#PriceCell',
            },
          },
        },
        {
          name: 'balance',
          type: 'number',
          label: 'Залишок',
          required: true,
          min: 0,
          admin: {
            width: '50%',
            components: {
              Field: '@/components/admin/HryvniaField#HryvniaField',
              Cell: '@/components/admin/PriceCell#PriceCell',
            },
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'recipientName', type: 'text', label: 'Кому', admin: { width: '50%' } },
        {
          name: 'recipientEmail',
          type: 'email',
          label: 'Email отримувача',
          admin: { width: '50%' },
        },
      ],
    },
    { name: 'message', type: 'textarea', label: 'Побажання' },
    {
      name: 'buyerOrder',
      type: 'number',
      label: 'Куплено замовленням №',
      admin: { readOnly: true },
    },
    {
      name: 'sentAt',
      type: 'date',
      label: 'Лист надіслано',
      admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'uses',
      type: 'array',
      label: 'Використання',
      admin: { readOnly: true },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'orderNumber', type: 'number', label: 'Замовлення №', admin: { width: '25%' } },
            {
              name: 'amount',
              type: 'number',
              label: 'Сума',
              admin: {
                width: '25%',
                components: { Field: '@/components/admin/HryvniaField#HryvniaField' },
              },
            },
            { name: 'at', type: 'date', label: 'Коли', admin: { width: '25%' } },
            {
              name: 'returned',
              type: 'checkbox',
              label: 'Повернено (скасування)',
              admin: { width: '25%' },
            },
          ],
        },
      ],
    },
  ],
}
