// ProductStats: how much interest the shop gets, counted per day and product (no personal data): product page
// views, «В обране», «У кошик» — each once per visitor session (the storefront dedups) — and, in the product 0
// row of each day, the store funnel: visits, visitors who viewed a product, added to the cart, started the
// checkout. Written by POST /next/track (lib/analytics.server, an atomic SQL upsert per counter), read by the
// «Аналітика» admin view. key = «<day>:<product>», day = YYYY-MM-DD in Kyiv. Admins only.
import type { CollectionConfig } from 'payload'

import { allow } from '@/access/roles'

export const ProductStats: CollectionConfig = {
  slug: 'product-stats',
  labels: { singular: 'Статистика дня', plural: 'Статистика інтересу' },
  access: {
    create: allow('owner'),
    read: allow('analytics'),
    update: allow('owner'),
    delete: allow('owner'),
  },
  admin: {
    useAsTitle: 'key',
    defaultColumns: ['day', 'product', 'views', 'wishlist', 'cart', 'checkout', 'visits'],
  },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true, index: true },
    { name: 'day', type: 'text', required: true, index: true },
    {
      name: 'product',
      type: 'number',
      required: true,
      index: true,
      admin: { description: '0 — увесь магазин' },
    },
    { name: 'visits', type: 'number', defaultValue: 0 },
    { name: 'views', type: 'number', defaultValue: 0 },
    { name: 'wishlist', type: 'number', defaultValue: 0 },
    { name: 'cart', type: 'number', defaultValue: 0 },
    { name: 'checkout', type: 'number', defaultValue: 0 },
  ],
  timestamps: false,
}
