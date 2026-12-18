// «Історія змін»: one row per change that reached the shop — who (a staff member, an order, a supplier update, an
// import), when, and what was → what became, field by field in words («Ціна: 398 ₴ → 358 ₴»). Written by
// lib/changeLog.server (hooks on products, variants, categories; orders — lib/orders/orderHistory.server, the order
// panel's «Хронологія»; their rows hold the buyer's name / phone / notes, so only the «orders» job reads them); shown on a document's «Історія» tab
// (components/admin/ChangeHistory; its «Повернути як було» posts to /api/change-log/:id/revert, ./ChangeLog.endpoints). Not edited by hand; old rows go after a year (lib/retention.server).
import type { CollectionConfig } from 'payload'

import { allow, can } from '@/access/roles'

import { changeLogEndpoints } from './ChangeLog.endpoints'

export const ChangeLog: CollectionConfig = {
  slug: 'change-log',
  labels: { singular: 'Запис історії', plural: 'Історія змін' },
  admin: { hidden: true, useAsTitle: 'docTitle' },
  endpoints: changeLogEndpoints,
  access: {
    // Content staff read the catalogue's rows, order staff the orders' rows (buyers' data), the owner all
    read: ({ req: { user } }) => {
      const content = can(user, 'content')
      const orders = can(user, 'orders')
      if (content && orders) return true
      if (content) return { collection: { not_equals: 'orders' } }
      if (orders) return { collection: { equals: 'orders' } }
      return false
    },
    create: () => false,
    update: () => false,
    delete: allow('owner'),
  },
  fields: [
    { name: 'collection', type: 'text', label: 'Розділ', index: true },
    { name: 'docId', type: 'number', label: 'Запис', index: true },
    /** The product a variant belongs to (a product's history shows its variants too); for others = docId. */
    { name: 'product', type: 'number', label: 'Товар', index: true },
    { name: 'docTitle', type: 'text', label: 'Назва' },
    { name: 'user', type: 'relationship', relationTo: 'users', label: 'Хто' },
    /** The name as it was then (the account may be renamed or removed later). */
    { name: 'who', type: 'text', label: 'Хто (імʼя)' },
    {
      name: 'source',
      type: 'select',
      label: 'Звідки',
      options: [
        { label: 'Працівник', value: 'admin' },
        { label: 'Замовлення', value: 'order' },
        { label: 'Постачальник', value: 'supplier' },
        { label: 'Імпорт / скрипт', value: 'system' },
      ],
    },
    { name: 'note', type: 'text', label: 'Примітка' },
    /** [{ label, from, to }] — already in words. */
    { name: 'changes', type: 'json', label: 'Зміни' },
  ],
}
