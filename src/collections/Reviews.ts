// Reviews: buyers' ratings (1–5) and texts on products, shown on the product page once a manager approves them
// (status pending → approved / rejected), with the shop's reply. «Підтверджена покупка» is set when the review's
// email placed an order with that product. Each change recounts the product's ratingAvg / ratingCount (approved
// only), which the product page, cards and search snippet (JSON-LD) show. Buyers post through
// POST /next/reviews (lib/reviews.server); the public reads approved ones only; staff moderate them with one click
// (components/admin/ReviewModeration) and reply; only the owner may change the buyer's own words. Up to 3
// buyer photos (ReviewPhotos), public exactly while the review is published. The e-mail field is read by admins only.
// Reviews from the «Відгук після отримання» link keep the order number; approving one with a photo sends the buyer
// a thank-you code (lib/reviewAsk.server rewardPhotoReview). The recount, photos and these: lib/reviewHooks.server.
import type { Access, CollectionConfig } from 'payload'

import { allowField, can } from '@/access/roles'
import { refreshProductOf } from '@/lib/productPages.server'
import { reviewAfterChange, reviewAfterDelete } from '@/lib/reviewHooks.server'

// The buyer's rating, name, e-mail and words: the owner may correct them (a typo, personal data), a manager doesn't
const buyerWords = allowField('owner')

const readApprovedOrAll: Access = ({ req: { user } }) =>
  can(user, 'reviews') ? true : { status: { equals: 'approved' } }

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
    afterChange: [reviewAfterChange, refreshProductOf()],
    afterDelete: [reviewAfterDelete, refreshProductOf()],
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
