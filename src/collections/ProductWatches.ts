// ProductWatches: buyers who asked about a product — in the Telegram bot (chat) or, for stock, by e-mail from the
// product page (email; POST /next/watch). — «Повідомити, коли з'явиться» (kind stock) or
// «Стежити за ціною» (kind price; the price when they subscribed, so only a real drop is announced). Created by
// lib/productWatch.server when the buyer presses Start; stock watches are removed once announced. Admin-only,
// shown among the technical tables. Payload collection config.
import type { CollectionConfig } from 'payload'

import { allow } from '@/access/roles'

export const ProductWatches: CollectionConfig = {
  slug: 'product-watches',
  labels: { singular: 'Підписка на товар', plural: 'Підписки на товари' },
  access: {
    create: allow('orders'),
    read: allow('orders'),
    update: allow('orders'),
    delete: allow('orders'),
  },
  admin: {
    group: 'Службове',
    defaultColumns: ['product', 'kind', 'email', 'price', 'createdAt'],
    description:
      'Покупці, що чекають на товар (Telegram або e-mail) чи нижчу ціну (Telegram). Заповнюється само.',
  },
  fields: [
    {
      name: 'product',
      type: 'relationship',
      relationTo: 'products',
      label: 'Товар',
      required: true,
      index: true,
    },
    {
      name: 'kind',
      type: 'select',
      label: 'Що чекає',
      required: true,
      index: true,
      options: [
        { value: 'stock', label: 'Появу в наявності' },
        { value: 'price', label: 'Зниження ціни' },
      ],
    },
    { name: 'chat', type: 'text', label: 'Чат Telegram', index: true },
    { name: 'email', type: 'email', label: 'E-mail', index: true },
    { name: 'price', type: 'number', label: 'Ціна при підписці (копійки)' },
  ],
}
