// «Історія змін»: one row per change that reached the shop — who (a staff member, an order, a supplier update, an
// import), when, and what was → what became, field by field in words («Ціна: 398 ₴ → 358 ₴»). Written by
// lib/changeLog.server (hooks on products, variants, categories); shown on a document's «Історія» tab
// (components/admin/ChangeHistory; its «Повернути як було» posts to /api/change-log/:id/revert). Not edited by hand; old rows go after a year (lib/retention.server).
import type { CollectionConfig } from 'payload'

import { allow, can } from '@/access/roles'
import { fail, routeId } from '@/lib/api.server'

export const ChangeLog: CollectionConfig = {
  slug: 'change-log',
  labels: { singular: 'Запис історії', plural: 'Історія змін' },
  admin: { hidden: true, useAsTitle: 'docTitle' },
  endpoints: [
    // «Повернути як було» on a product's history row (lib/changeLogRevert.server)
    {
      path: '/:id/revert',
      method: 'post',
      handler: async (req) => {
        if (!can(req.user, 'content')) return fail('Немає доступу', 403)
        const id = routeId(req)
        if (!id) return fail('Немає запису')
        const { revertChange } = await import('@/lib/changeLogRevert.server')
        const r = await revertChange(req, id)
        return r.ok ? Response.json(r) : fail(r.message, r.status)
      },
    },
  ],
  access: {
    read: allow('content'),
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
