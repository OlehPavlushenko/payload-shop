// Reviews wall block config (the theme's reviews-wall section): eyebrow, heading, text, the store's rating
// and a caption, and reviews typed in (stars, title, text, author, detail). Admin labels in Ukrainian;
// rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'

export const ReviewsWall: Block = {
  slug: 'reviewsWall',
  interfaceName: 'ReviewsWallBlock',
  labels: { singular: 'Стіна відгуків', plural: 'Стіни відгуків' },
  fields: [
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок' },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      type: 'row',
      fields: [
        { name: 'rating', type: 'text', label: 'Оцінка магазину (напр. 4.9)', admin: { width: '50%' } },
        { name: 'count', type: 'text', label: 'Підпис під оцінкою', admin: { width: '50%' } },
      ],
    },
    {
      name: 'reviews',
      type: 'array',
      label: 'Відгуки',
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
          type: 'row',
          fields: [
            { name: 'author', type: 'text', label: 'Автор', required: true, admin: { width: '50%' } },
            { name: 'detail', type: 'text', label: 'Деталь (напр. «Перевірений покупець»)', admin: { width: '50%' } },
          ],
        },
      ],
    },
    backgroundField,
  ],
}
