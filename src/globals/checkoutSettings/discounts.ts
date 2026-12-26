// CheckoutSettings tab «Знижки й бонуси»: «Більше — вигідніше» default tiers, the «Часто купують разом» set,
// bonuses and gift certificates.
// Part of src/globals/CheckoutSettings.ts (the global assembles its tabs); field names and defaults are the schema.
import type { Tab } from 'payload'
import { volumeTiers } from '@/collections/Products/extraFields'

export const discountsTab: Tab = {
  label: 'Знижки й бонуси',
  description:
    '«Більше — вигідніше», комплект «Часто купують разом», бонуси, подарункові сертифікати.',
  fields: [
    {
      name: 'maxDiscountPercent',
      type: 'number',
      label: 'Усі знижки разом — не більше, %',
      min: 0,
      max: 100,
      admin: {
        description:
          'Стеля для наборів, акцій, промокодів, колеса й бонусів на одне замовлення. Товари зі старою ціною вже знижені, тож другої знижки не отримують. Подарунок і безкоштовна доставка сюди не входять. Порожньо або 0 — без стелі.',
      },
    },
    {
      name: 'volumeDefault',
      type: 'group',
      label: 'Більше — вигідніше (для всіх товарів)',
      admin: {
        description:
          'Знижка за кількість одного товару. Товар може мати свої сходинки або вимкнути їх.',
      },
      fields: [
        {
          name: 'enabled',
          type: 'checkbox',
          label: 'Увімкнути для всіх товарів',
          defaultValue: false,
        },
        ...volumeTiers('Напр. від 2 шт. −5%, від 3 шт. −10%.'),
      ],
    },
    {
      name: 'together',
      type: 'group',
      label: 'Комплект «Часто купують разом»',
      fields: [
        {
          name: 'percent',
          type: 'number',
          label: 'Знижка за комплект, %',
          min: 0,
          max: 50,
          admin: {
            description:
              'Коли покупець додає товар разом із запропонованими (від 2 товарів). Порожньо або 0 — без знижки, блок лише підбирає комплект. Товари з «Без знижки за комплект» не знижуються.',
          },
        },
      ],
    },
    {
      name: 'bonuses',
      type: 'group',
      label: 'Бонуси (кешбек)',
      admin: {
        description:
          '1 бонус = 1 ₴. Нараховуються зареєстрованим покупцям, стають доступними, коли замовлення «Отримане». Скасування повертає списані й скасовує нараховані.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'enabled',
              type: 'checkbox',
              label: 'Увімкнути',
              defaultValue: true,
              admin: { width: '33%' },
            },
            {
              name: 'percent',
              type: 'number',
              label: 'Нараховувати, % від суми',
              defaultValue: 3,
              min: 0,
              max: 50,
              admin: { width: '33%' },
            },
            {
              name: 'maxShare',
              type: 'number',
              label: 'Можна оплатити бонусами до, %',
              defaultValue: 30,
              min: 0,
              max: 100,
              admin: { width: '34%' },
            },
          ],
        },
      ],
    },
    {
      name: 'giftCards',
      type: 'group',
      label: 'Подарункові сертифікати',
      admin: {
        description:
          'Сторінка /gift-card. Лише передоплата карткою; код надсилається отримувачу одразу після оплати.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'enabled',
              type: 'checkbox',
              label: 'Продавати сертифікати',
              defaultValue: true,
              admin: { width: '25%' },
            },
            {
              name: 'amounts',
              type: 'text',
              label: 'Номінали, ₴',
              defaultValue: '500, 1000, 2000',
              admin: { width: '25%' },
            },
            {
              name: 'min',
              type: 'number',
              label: 'Своя сума від, ₴',
              defaultValue: 200,
              min: 1,
              admin: { width: '25%' },
            },
            {
              name: 'max',
              type: 'number',
              label: 'до, ₴',
              defaultValue: 10000,
              min: 1,
              admin: { width: '25%' },
            },
          ],
        },
        {
          name: 'months',
          type: 'number',
          label: 'Діє, місяців',
          defaultValue: 12,
          min: 1,
          max: 60,
        },
      ],
    },
  ],
}
