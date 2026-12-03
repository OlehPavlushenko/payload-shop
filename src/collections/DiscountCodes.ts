// Discount codes collection: unique one-off codes generated for one discount (docs/DISCOUNTS.md §6.2) — «NEWS-7K2QMX»
// from the discount's «Коди» tab (components/admin/Discounts/CodesPanel → POST /api/discounts/:id/codes). Each code
// has its own usage limit (1 by default) and remembers the last order that used it; the checkout counts a use
// (lib/checkout/placeOrder.server), the engine refuses a used one (lib/discounts/server). Not in the admin menu (the
// discount's tab shows them, CSV export there). Document locking is off, so adding the collection doesn't touch
// payload_locked_documents_rels. Admins only.
import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'

export const DiscountCodes: CollectionConfig = {
  slug: 'discount-codes',
  labels: { singular: 'Код знижки', plural: 'Коди знижок' },
  lockDocuments: false,
  access: { create: adminOnly, delete: adminOnly, read: adminOnly, update: adminOnly },
  admin: { hidden: true, useAsTitle: 'code', defaultColumns: ['code', 'discount', 'timesUsed', 'lastOrder'] },
  fields: [
    { name: 'code', type: 'text', label: 'Код', required: true, unique: true, index: true },
    { name: 'discount', type: 'relationship', relationTo: 'discounts', label: 'Знижка', required: true, index: true },
    { name: 'usageLimit', type: 'number', label: 'Разів', defaultValue: 1, min: 1 },
    { name: 'timesUsed', type: 'number', label: 'Використано', defaultValue: 0, min: 0 },
    { name: 'lastOrder', type: 'number', label: 'Замовлення' },
    { name: 'usedAt', type: 'date', label: 'Коли використано' },
  ],
}
