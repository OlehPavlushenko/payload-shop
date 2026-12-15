// «Бонуси»: the ledger of a buyer's bonuses (1 бонус = 1 ₴; sums in kopecks): earned for an order (pending until
// the order is «Отримане», then active), spent on an order, given by hand, or voided when an order is cancelled.
// The balance is the sum of the active entries (lib/bonuses.server). Written by the checkout and the order hooks
// (lib/orderMoney.server); admins may add a manual entry. Buyers read their own (the cabinet).
import type { CollectionConfig } from 'payload'

import { allow, can } from '@/access/roles'

export const BonusEntries: CollectionConfig = {
  slug: 'bonus-entries',
  labels: { singular: 'Бонус', plural: 'Бонуси' },
  access: {
    create: allow('orders'),
    update: allow('orders'),
    delete: allow('orders'),
    // A buyer sees only their own entries
    read: ({ req: { user } }) =>
      !user ? false : can(user, 'orders') ? true : { customer: { equals: user.id } },
  },
  admin: {
    defaultColumns: ['customer', 'kind', 'amount', 'status', 'orderNumber', 'createdAt'],
    description:
      'Журнал бонусів покупців. Баланс — сума активних записів. 1 бонус = 1 ₴; щоб списати, впишіть суму з мінусом (−50).',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'customer',
          type: 'relationship',
          relationTo: 'users',
          label: 'Покупець',
          required: true,
          index: true,
          admin: { width: '50%' },
        },
        {
          name: 'orderNumber',
          type: 'number',
          label: 'Замовлення №',
          index: true,
          admin: { width: '50%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          label: 'Що',
          required: true,
          defaultValue: 'manual',
          options: [
            { value: 'earned', label: 'Нараховано' },
            { value: 'spent', label: 'Списано' },
            { value: 'manual', label: 'Вручну' },
          ],
          admin: { width: '34%' },
        },
        {
          name: 'amount',
          type: 'number',
          label: 'Сума (+ / −)',
          required: true,
          admin: {
            width: '33%',
            components: {
              Field: '@/components/admin/HryvniaField#HryvniaField',
              Cell: '@/components/admin/PriceCell#PriceCell',
            },
          },
        },
        {
          name: 'status',
          type: 'select',
          label: 'Стан',
          defaultValue: 'active',
          index: true,
          options: [
            { value: 'pending', label: 'Чекає отримання замовлення' },
            { value: 'active', label: 'Діє' },
            { value: 'void', label: 'Скасовано' },
          ],
          admin: { width: '33%' },
        },
      ],
    },
    { name: 'note', type: 'text', label: 'Примітка' },
  ],
}
