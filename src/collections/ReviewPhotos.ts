// Review photos: pictures buyers attach to a review (up to 3, resized in the browser to ≤1600 px). Stored outside
// /public (review-photos/), served only through /api/review-photos/file/<name>, which checks access: a photo is
// visible once its review is published («public», kept in step by the Reviews hook); admins see all. Created only
// by POST /next/reviews (lib/reviews.server, rate-limited) — no public create. Admin label «Фото відгуків».
import type { CollectionConfig } from 'payload'
import path from 'path'
import { fileURLToPath } from 'url'

import { checkRole } from '@/access/utilities'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const isAdmin = (user: unknown) => !!user && checkRole(['admin'], user as never)

export const ReviewPhotos: CollectionConfig = {
  slug: 'review-photos',
  labels: { singular: 'Фото відгуку', plural: 'Фото відгуків' },
  access: {
    read: ({ req: { user } }) => (isAdmin(user) ? true : { public: { equals: true } }),
    create: ({ req: { user } }) => isAdmin(user),
    update: ({ req: { user } }) => isAdmin(user),
    delete: ({ req: { user } }) => isAdmin(user),
  },
  admin: { useAsTitle: 'filename', defaultColumns: ['filename', 'public', 'createdAt'], description: 'Фото, які покупці додали до відгуків. Видно на сайті лише після публікації відгуку.' },
  fields: [
    { name: 'alt', type: 'text', label: 'Опис' },
    { name: 'public', type: 'checkbox', label: 'Видно на сайті', defaultValue: false, index: true, admin: { readOnly: true, description: 'Ставиться сам, коли відгук опубліковано.' } },
  ],
  upload: {
    staticDir: path.resolve(dirname, '../../review-photos'),
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  },
}
