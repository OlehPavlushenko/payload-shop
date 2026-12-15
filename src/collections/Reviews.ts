// Reviews: buyers' ratings (1–5) and texts on products, shown on the product page once a manager approves them
// (status pending → approved / rejected), with the shop's reply. «Підтверджена покупка» is set when the review's
// email placed an order with that product. Each change recounts the product's ratingAvg / ratingCount (approved
// only), which the product page, cards and search snippet (JSON-LD) show. Buyers post through
// POST /next/reviews (lib/reviews.server); the public reads approved ones only; staff moderate them with one click
// (components/admin/ReviewModeration) and reply; only the owner may change the buyer's own words. Up to 3
// buyer photos (ReviewPhotos), public exactly while the review is published. The e-mail field is read by admins only.
// Reviews from the «Відгук після отримання» link keep the order number; approving one with a photo sends the buyer
// a thank-you code (lib/reviewAsk.server rewardPhotoReview).
import type {
  Access,
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionConfig,
  Payload,
} from 'payload'

import { revalidateTag } from '@/lib/revalidate'

import { allowField, can } from '@/access/roles'
import { REVIEWS_WALL_TAG } from '@/lib/reviewsWall.server'
import { refreshProductOf } from '@/lib/productPages.server'
import { rewardPhotoReview } from '@/lib/reviewAsk.server'

// The buyer's rating, name, e-mail and words: the owner may correct them (a typo, personal data), a manager doesn't
const buyerWords = allowField('owner')

const readApprovedOrAll: Access = ({ req: { user } }) =>
  can(user, 'reviews') ? true : { status: { equals: 'approved' } }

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
  const avg = count
    ? Math.round((docs.reduce((s, r) => s + (r.rating ?? 0), 0) / count) * 10) / 10
    : 0
  // Straight to the products row: a full update re-saved the product's relations and a version each time, and
  // under the review hooks that left duplicate category relations behind. Two numbers need none of that.
  await payload.db.updateOne({
    collection: 'products',
    id: productId,
    data: { ratingAvg: avg, ratingCount: count },
  })
}

const productOf = (doc: { product?: unknown }) =>
  typeof doc.product === 'object' && doc.product
    ? (doc.product as { id: number }).id
    : (doc.product as number)

// The review's photos are visible exactly when the review is published (ReviewPhotos «public»)
async function syncPhotos(
  payload: Payload,
  doc: { status?: string | null; photos?: { photo?: unknown }[] | null },
) {
  const ids = (doc.photos ?? [])
    .map((p) =>
      typeof p.photo === 'object' && p.photo ? (p.photo as { id: number }).id : (p.photo as number),
    )
    .filter(Boolean)
  if (!ids.length) return
  await payload.update({
    collection: 'review-photos',
    where: { id: { in: ids } },
    data: { public: doc.status === 'approved' },
    overrideAccess: true,
  })
}

// The home page's «Відгуки покупців» reads a cached list: drop it (not from scripts, which run outside Next)
function refreshWall(context: Record<string, unknown>) {
  if (context.disableRevalidate) return
  try {
    revalidateTag(REVIEWS_WALL_TAG, { expire: 0 })
  } catch {
    /* outside a Next request (a script): nothing cached to drop */
  }
}

const afterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, req, context }) => {
  refreshWall(context)
  // Approved with a photo, from a «Відгук після отримання» link: the buyer gets the thank-you code (once)
  if (doc.status === 'approved' && previousDoc?.status !== 'approved' && !context.rewardSkip)
    void rewardPhotoReview(req.payload, doc.id)
  await syncPhotos(req.payload, doc)
  const now = productOf(doc)
  const before = previousDoc ? productOf(previousDoc) : null
  await recountRating(req.payload, now)
  if (before && before !== now) await recountRating(req.payload, before)
  return doc
}
const afterDelete: CollectionAfterDeleteHook = async ({ doc, req, context }) => {
  refreshWall(context)
  await recountRating(req.payload, productOf(doc))
  return doc
}

export const Reviews: CollectionConfig = {
  slug: 'reviews',
  labels: { singular: 'Відгук', plural: 'Відгуки' },
  access: {
    read: readApprovedOrAll,
    create: ({ req: { user } }) => can(user, 'reviews'),
    update: ({ req: { user } }) => can(user, 'reviews'),
    delete: ({ req: { user } }) => can(user, 'reviews'),
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'rating', 'text', 'product', 'status', 'verified', 'createdAt'],
    description: 'Нові відгуки чекають на «Опубліковано» — до того їх не видно на сайті.',
    // Tabs «На перевірці (N) · Опубліковані · Відхилені · Усі» above the table (components/admin/ReviewList)
    components: { beforeListTable: ['@/components/admin/ReviewList#ReviewTabs'] },
  },
  // The product's cached page shows the reviews and the rating (lib/productPages.server)
  hooks: {
    afterChange: [afterChange, refreshProductOf()],
    afterDelete: [afterDelete, refreshProductOf()],
  },
  fields: [
    // «Опублікувати» / «Відхилити» in one click (components/admin/ReviewModeration)
    {
      name: 'moderation',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/ReviewModeration#ReviewModeration' } },
    },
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
    {
      name: 'verified',
      type: 'checkbox',
      label: 'Підтверджена покупка',
      admin: { position: 'sidebar' },
    },
    // Left from the «Відгук після отримання» link (lib/reviewAsk.server): the order, and the photo reward sent for it
    {
      name: 'orderNumber',
      type: 'number',
      label: 'Із замовлення №',
      admin: { position: 'sidebar', readOnly: true, condition: (data) => !!data?.orderNumber },
    },
    {
      name: 'reward',
      type: 'group',
      label: 'Подяка за фото',
      admin: { position: 'sidebar', readOnly: true, condition: (data) => !!data?.reward?.sentAt },
      fields: [
        { name: 'code', type: 'text', label: 'Код' },
        { name: 'sentAt', type: 'date', label: 'Надіслано' },
        { name: 'via', type: 'text', label: 'Як' },
      ],
    },
    {
      name: 'product',
      type: 'relationship',
      label: 'Товар',
      relationTo: 'products',
      required: true,
      index: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'rating',
          type: 'number',
          label: 'Оцінка (1–5)',
          required: true,
          min: 1,
          max: 5,
          access: { update: buyerWords },
          admin: { width: '25%', components: { Cell: '@/components/admin/ReviewList#StarsCell' } },
        },
        {
          name: 'name',
          type: 'text',
          label: 'Ім’я',
          required: true,
          access: { update: buyerWords },
          admin: { width: '35%' },
        },
        // Never public: approved reviews are readable by anyone, the buyer's e-mail only by admins
        {
          name: 'email',
          type: 'text',
          label: 'Email (не показується)',
          access: { read: allowField('orders'), update: buyerWords },
          admin: { width: '40%' },
        },
      ],
    },
    {
      name: 'text',
      type: 'textarea',
      label: 'Відгук',
      required: true,
      access: { update: buyerWords },
      admin: { components: { Cell: '@/components/admin/ReviewList#ShortTextCell' } },
    },
    {
      name: 'photos',
      type: 'array',
      label: 'Фото покупця',
      maxRows: 3,
      labels: { singular: 'Фото', plural: 'Фото' },
      admin: { description: 'До 3 фото з форми відгуку. На сайті — після публікації.' },
      fields: [
        {
          name: 'photo',
          type: 'upload',
          relationTo: 'review-photos',
          label: 'Фото',
          required: true,
        },
      ],
    },
    {
      name: 'aiReply',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/AiWriters#AiReviewReply' } },
    },
    {
      name: 'reply',
      type: 'textarea',
      label: 'Відповідь магазину',
      admin: { description: 'Показується під відгуком.' },
    },
  ],
  timestamps: true,
}
