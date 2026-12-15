// Latest posts block config: heading, link label, how many of the newest published blog posts to show and the look
// (equal cards, or the newest big with the next ones as a list).
// Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const PostsList: Block = {
  slug: 'postsList',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/postsList.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'PostsListBlock',
  labels: { singular: 'Статті блогу', plural: 'Статті блогу' },
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
      label: 'Надзаголовок',
      admin: {
        description: 'Маленький рядок над заголовком, напр. «Бестселери». Порожньо — без нього.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'heading',
          type: 'text',
          label: 'Заголовок',
          defaultValue: 'Блог',
          admin: { width: '40%', description: ACCENT_HINT },
        },
        {
          name: 'linkLabel',
          type: 'text',
          label: 'Текст посилання',
          defaultValue: 'Усі статті',
          admin: { width: '40%' },
        },
        {
          name: 'limit',
          type: 'number',
          label: 'Кількість',
          defaultValue: 4,
          min: 1,
          max: 12,
          admin: { width: '20%' },
        },
      ],
    },
    {
      name: 'layout',
      type: 'select',
      label: 'Вигляд',
      defaultValue: 'grid',
      options: [
        { label: 'Рівні картки', value: 'grid' },
        { label: 'Головна стаття + список', value: 'featured' },
      ],
    },
    backgroundField,
  ],
}
