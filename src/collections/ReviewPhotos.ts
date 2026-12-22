// Review photos: pictures buyers attach to a review (up to 3, resized in the browser to ≤1600 px). Stored outside
// /public (review-photos/), served only through /api/review-photos/file/<name>, which checks access: a photo is
// visible once its review is published («public», kept in step by the Reviews hook); admins see all. Created only
// by POST /next/reviews (lib/reviews.server, rate-limited) — no public create. Admin label «Фото відгуків».
import type { CollectionConfig } from 'payload'
import path from 'path'
import { fileURLToPath } from 'url'

import { can } from '@/access/roles'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export const ReviewPhotos: CollectionConfig = {
  slug: 'review-photos',
  labels: { singular: 'Фото відгуку', plural: 'Фото відгуків' },
  access: {
    read: ({ req: { user } }) => (can(user, 'reviews') ? true : { public: { equals: true } }),
    create: ({ req: { user } }) => can(user, 'reviews'),
    update: ({ req: { user } }) => can(user, 'reviews'),
    delete: ({ req: { user } }) => can(user, 'reviews'),
  },
  admin: {
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'public', 'createdAt'],
    description:
      'Фото, які покупці додали до відгуків. Видно на сайті лише після публікації відгуку.',
  },
  fields: [
    { name: 'alt', type: 'text', label: 'Опис' },
    {
      name: 'public',
      type: 'checkbox',
      label: 'Видно на сайті',
      defaultValue: false,
      index: true,
      admin: { readOnly: true, description: 'Ставиться сам, коли відгук опубліковано.' },
    },
  ],
  upload: {
    // FILES_DIR: the demo shop's own copy of the files (scripts/demo-shop.mjs)
    staticDir: path.resolve(
      process.env.FILES_DIR || path.resolve(dirname, '../..'),
      'review-photos',
    ),
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  },
}
