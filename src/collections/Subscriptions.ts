// «Підписки» (app «subscriptions», docs/subscriptions.md): a buyer's regular delivery of some products every N days.
// Started by the checkout (lib/subscriptions.server startSubscriptions), run by lib/subscriptions.server: a reminder
// before each date, the buyer confirms on /subscription/<key> (a signed link) and the delivery becomes an ordinary
// order (orders.subscription), or skips / moves / pauses / cancels. What the order form held is kept in `form` so a
// delivery is placed the same way (address, payment). Never created through the API; the managers (job «orders») see
// and act on it in «Замовлення → Підписки» (components/admin/Subscriptions) and on its page (SubscriptionPanel over
// POST /api/subscriptions/:id/manage). Uses access/roles, lib/subscriptions.
import type { CollectionConfig } from 'payload'

import { allow, allowField } from '@/access/roles'
import { CANCEL_REASONS, SUB_STATUS, intervalLabel } from '@/lib/subscriptions'

const options = (o: Record<string, string | { label: string }>) =>
  Object.entries(o).map(([value, v]) => ({ value, label: typeof v === 'string' ? v : v.label }))

export const Subscriptions: CollectionConfig = {
  slug: 'subscriptions',
  labels: { singular: 'Підписка', plural: 'Підписки' },
  admin: {
    group: 'Магазин',
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'nextDate', 'payment', 'count', 'createdAt'],
    description:
      'Покупці, що отримують товари регулярно. Перед кожною доставкою покупець отримує нагадування й підтверджує її.',
  },
  defaultSort: 'nextDate',
  access: {
    read: allow('orders'),
    create: () => false,
    update: allow('orders'),
    delete: allow('owner'),
  },
  endpoints: [
    {
      path: '/:id/manage',
      method: 'post',
      handler: async (req) => (await import('@/lib/subscriptions.server')).manageEndpoint(req),
    },
  ],
  hooks: {
    beforeChange: [
      ({ data }) => {
        // The list's title: «Олена Коваль · кожні 30 днів»
        const name = data.contact?.fullName || data.contact?.phone || 'Покупець'
        data.title = `${name} · ${intervalLabel(Number(data.days) || 30)}`
        return data
      },
    ],
  },
  fields: [
    // What the manager sees on top: the box, the next date, the history and the buttons
    {
      name: 'panel',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/SubscriptionPanel#SubscriptionPanel' } },
    },
    { name: 'title', type: 'text', label: 'Підписка', admin: { hidden: true } },
    // The raw data under the panel (it shows all of it): folded, for checks only
    {
      type: 'collapsible',
      label: 'Дані підписки',
      admin: { initCollapsed: true },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'status',
              type: 'select',
              label: 'Стан',
              options: options(SUB_STATUS),
              index: true,
              admin: { width: '25%', readOnly: true },
            },
            {
              name: 'days',
              type: 'number',
              label: 'Кожні, днів',
              min: 7,
              max: 180,
              admin: { width: '25%', readOnly: true },
            },
            {
              name: 'nextDate',
              type: 'date',
              label: 'Наступна доставка',
              index: true,
              admin: {
                width: '25%',
                readOnly: true,
                date: { pickerAppearance: 'dayOnly', displayFormat: 'd.MM.yyyy' },
              },
            },
            {
              name: 'pausedUntil',
              type: 'date',
              label: 'Пауза до',
              admin: {
                width: '25%',
                readOnly: true,
                date: { pickerAppearance: 'dayOnly', displayFormat: 'd.MM.yyyy' },
              },
            },
          ],
        },
        {
          name: 'lines',
          type: 'array',
          label: 'Що привозимо',
          labels: { singular: 'Товар', plural: 'Товари' },
          admin: { readOnly: true },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'product',
                  type: 'relationship',
                  relationTo: 'products',
                  label: 'Товар',
                  admin: { width: '40%' },
                },
                {
                  name: 'variant',
                  type: 'relationship',
                  relationTo: 'variants',
                  label: 'Варіант',
                  admin: { width: '25%' },
                },
                {
                  name: 'quantity',
                  type: 'number',
                  label: 'Кількість',
                  min: 1,
                  max: 99,
                  admin: { width: '15%' },
                },
                { name: 'title', type: 'text', label: 'Назва', admin: { width: '20%' } },
              ],
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'payment',
              type: 'select',
              label: 'Оплата',
              options: [
                { value: 'card', label: 'Картка' },
                { value: 'cod', label: 'При отриманні' },
              ],
              admin: { width: '25%', readOnly: true },
            },
            {
              name: 'count',
              type: 'number',
              label: 'Доставок',
              admin: { width: '25%', readOnly: true, description: 'Разом із першим замовленням.' },
            },
            {
              name: 'originOrder',
              type: 'number',
              label: 'Перше замовлення №',
              index: true,
              admin: { width: '25%', readOnly: true },
            },
            {
              name: 'lastOrder',
              type: 'number',
              label: 'Останнє замовлення №',
              admin: { width: '25%', readOnly: true },
            },
          ],
        },
        {
          name: 'contact',
          type: 'group',
          label: 'Покупець',
          admin: { readOnly: true },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'fullName', type: 'text', label: 'Ім’я', admin: { width: '34%' } },
                {
                  name: 'phone',
                  type: 'text',
                  label: 'Телефон',
                  index: true,
                  admin: { width: '33%' },
                },
                {
                  name: 'email',
                  type: 'text',
                  label: 'E-mail',
                  index: true,
                  admin: { width: '33%' },
                },
              ],
            },
          ],
        },
        {
          name: 'customer',
          type: 'relationship',
          relationTo: 'users',
          label: 'Акаунт',
          index: true,
          admin: { readOnly: true },
        },
        {
          name: 'consent',
          type: 'group',
          label: 'Згода покупця',
          admin: { readOnly: true },
          fields: [
            { name: 'version', type: 'number', label: 'Версія тексту' },
            {
              name: 'at',
              type: 'date',
              label: 'Коли',
              admin: { date: { pickerAppearance: 'dayAndTime', displayFormat: 'd.MM.yyyy HH:mm' } },
            },
            { name: 'ip', type: 'text', label: 'IP' },
            { name: 'text', type: 'textarea', label: 'Текст' },
          ],
        },
        {
          name: 'cancel',
          type: 'group',
          label: 'Скасування',
          admin: { readOnly: true },
          fields: [
            { name: 'reason', type: 'select', label: 'Причина', options: options(CANCEL_REASONS) },
            { name: 'note', type: 'text', label: 'Коментар' },
            {
              name: 'at',
              type: 'date',
              label: 'Коли',
              admin: { date: { displayFormat: 'd.MM.yyyy HH:mm' } },
            },
            { name: 'saved', type: 'checkbox', label: 'Покупець спершу обрав іншу пропозицію' },
          ],
        },
      ],
    },
    // The checkout form of the first order (delivery, payment), reused for every delivery
    { name: 'form', type: 'json', access: { read: allowField('orders') }, admin: { hidden: true } },
    {
      name: 'cycle',
      type: 'group',
      label: 'Поточна доставка',
      admin: { hidden: true },
      fields: [
        { name: 'remindedAt', type: 'date' },
        { name: 'dayRemindedAt', type: 'date' },
        { name: 'needsCall', type: 'checkbox', index: true },
      ],
    },
    {
      name: 'timeline',
      type: 'array',
      label: 'Історія',
      labels: { singular: 'Подія', plural: 'Події' },
      admin: { hidden: true },
      fields: [
        { name: 'at', type: 'date' },
        { name: 'kind', type: 'text' },
        { name: 'note', type: 'text' },
        { name: 'by', type: 'text' },
      ],
    },
  ],
}
