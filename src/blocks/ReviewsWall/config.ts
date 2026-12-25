// Reviews wall block config (the theme's reviews-wall section): eyebrow, heading, text and the source — reviews
// typed in (the store's rating and caption; stars, title, text, author, detail) or «Відгуки з магазину» (the real
// approved reviews, buyers' photos first, with the products and the computed rating; lib/reviewsWall.server). Admin labels in Ukrainian;
// rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const ReviewsWall: Block = {
  slug: 'reviewsWall',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/reviewsWall.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'ReviewsWallBlock',
  labels: { singular: 'Стіна відгуків', plural: 'Стіни відгуків' },
  fields: [
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      type: 'row',
      fields: [
        {
          name: 'source',
          type: 'select',
          label: 'Відгуки',
          defaultValue: 'manual',
          options: [
            { label: 'Введені тут', value: 'manual' },
            { label: 'Відгуки з магазину (найкращі, з фото покупців)', value: 'shop' },
            {
              label: 'Відгуки з магазину — стіною, зі зведенням (для сторінки відгуків)',
              value: 'shopWall',
            },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'limit',
          type: 'number',
          label: 'Скільки показати',
          defaultValue: 8,
          min: 3,
          max: 16,
          admin: {
            width: '50%',
            condition: (_, s) => s?.source === 'shop' || s?.source === 'shopWall',
          },
        },
      ],
    },
    {
      type: 'row',
      admin: { condition: (_, s) => s?.source !== 'shop' && s?.source !== 'shopWall' },
      fields: [
        {
          name: 'rating',
          type: 'text',
          label: 'Оцінка магазину (напр. 4.9)',
          admin: { width: '50%' },
        },
        { name: 'count', type: 'text', label: 'Підпис під оцінкою', admin: { width: '50%' } },
      ],
    },
    {
      name: 'reviews',
      type: 'array',
      label: 'Відгуки',
      admin: { condition: (_, s) => s?.source !== 'shop' && s?.source !== 'shopWall' },
      labels: { singular: 'Відгук', plural: 'Відгуки' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'stars',
              type: 'number',
              label: 'Зірки',
              min: 1,
              max: 5,
              defaultValue: 5,
              admin: { width: '20%' },
            },
            { name: 'title', type: 'text', label: 'Заголовок', admin: { width: '80%' } },
          ],
        },
        { name: 'text', type: 'textarea', label: 'Текст', required: true },
        {
          name: 'productSlug',
          type: 'text',
          label: 'Адреса товару',
          admin: {
            description:
              'Кінець посилання на товар, напр. 3d-burger-konstruktor. Картка покаже його фото й назву, а розділ стане слайдером.',
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'author',
              type: 'text',
              label: 'Автор',
              required: true,
              admin: { width: '50%' },
            },
            {
              name: 'detail',
              type: 'text',
              label: 'Деталь (напр. «Перевірений покупець»)',
              admin: { width: '50%' },
            },
          ],
        },
      ],
    },
    backgroundField,
  ],
}
