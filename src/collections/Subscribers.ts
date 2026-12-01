// Subscribers collection: emails left in the footer newsletter form. Anyone can subscribe (create);
// only admins can read, edit or delete. The email is unique, so subscribing twice is harmless.
import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'

export const Subscribers: CollectionConfig = {
  slug: 'subscribers',
  labels: {
    singular: 'Підписник',
    plural: 'Підписники',
  },
  access: {
    create: () => true,
    delete: adminOnly,
    read: adminOnly,
    update: adminOnly,
  },
  admin: {
    group: 'Користувачі',
    useAsTitle: 'email',
    defaultColumns: ['email', 'createdAt'],
  },
  fields: [
    {
      name: 'email',
      type: 'email',
      label: 'Електронна пошта',
      required: true,
      unique: true,
      index: true,
    },
  ],
}
