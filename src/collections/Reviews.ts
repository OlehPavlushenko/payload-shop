// Reviews: buyers' ratings (1–5) and texts on products, shown on the product page once a manager approves them
// (status pending → approved / rejected), with the shop's reply. «Підтверджена покупка» is set when the review's
// email placed an order with that product. Each change recounts the product's ratingAvg / ratingCount (approved
// only), which the product page, cards and search snippet (JSON-LD) show. Buyers post through
// POST /next/reviews (lib/reviews.server); the public reads approved ones only; admins see and edit all.
import type { Access, CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionConfig, Payload } from 'payload'

import { checkRole } from '@/access/utilities'

const isAdmin = (user: unknown) => !!user && checkRole(['admin'], user as never)

const readApprovedOrAll: Access = ({ req: { user } }) => (isAdmin(user) ? true : { status: { equals: 'approved' } })

export async function recountRating(payload: Payload, productId: number) {
  const { docs } = await payload.find({
    collection: 'reviews',
    where: { and: [{ product: { equals: productId } }, { status: { equals: 'approved' } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { rating: true },
  })
  const count = docs.length
  const avg = count ? Math.round((docs.reduce((s, r) => s + (r.rating ?? 0), 0) / count) * 10) / 10 : 0
  // Straight to the products row: a full update re-saved the product's relations and a version each time, and
  // under the review hooks that left duplicate category relations behind. Two numbers need none of that.
  await payload.db.updateOne({ collection: 'products', id: productId, data: { ratingAvg: avg, ratingCount: count } })
}

const productOf = (doc: { product?: unknown }) => (typeof doc.product === 'object' && doc.product ? (doc.product as { id: number }).id : (doc.product as number))

const afterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, req }) => {
  const now = productOf(doc)
  const before = previousDoc ? productOf(previousDoc) : null
  await recountRating(req.payload, now)
  if (before && before !== now) await recountRating(req.payload, before)
  return doc
}
const afterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  await recountRating(req.payload, productOf(doc))
  return doc
}

export const Reviews: CollectionConfig = {
  slug: 'reviews',
  labels: { singular: 'Відгук', plural: 'Відгуки' },
  access: {
    read: readApprovedOrAll,
    create: ({ req: { user } }) => isAdmin(user),
    update: ({ req: { user } }) => isAdmin(user),
    delete: ({ req: { user } }) => isAdmin(user),
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'rating', 'product', 'status', 'verified', 'createdAt'],
    description: 'Нові відгуки чекають на «Опубліковано» — до того їх не видно на сайті.',
  },
  hooks: { afterChange: [afterChange], afterDelete: [afterDelete] },
  fields: [
    {
      name: 'status',
      type: 'select',
      label: 'Стан',
      defaultValue: 'pending',
      index: true,
      options: [
        { value: 'pending', label: 'На перевірці' },
        { value: 'approved', label: 'Опубліковано' },
        { value: 'rejected', label: 'Відхилено' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'verified', type: 'checkbox', label: 'Підтверджена покупка', admin: { position: 'sidebar' } },
    { name: 'product', type: 'relationship', label: 'Товар', relationTo: 'products', required: true, index: true },
    {
      type: 'row',
      fields: [
        { name: 'rating', type: 'number', label: 'Оцінка (1–5)', required: true, min: 1, max: 5, admin: { width: '25%' } },
        { name: 'name', type: 'text', label: 'Ім’я', required: true, admin: { width: '35%' } },
        { name: 'email', type: 'text', label: 'Email (не показується)', admin: { width: '40%' } },
      ],
    },
    { name: 'text', type: 'textarea', label: 'Відгук', required: true },
    { name: 'reply', type: 'textarea', label: 'Відповідь магазину', admin: { description: 'Показується під відгуком.' } },
  ],
  timestamps: true,
}
