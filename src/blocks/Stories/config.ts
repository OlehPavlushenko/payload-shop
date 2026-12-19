// «Сторіс» block config: shoppable stories as circles like Instagram (usually on the home page under the hero).
// Each story: a title for the circle, a vertical video (mp4 / webm) or a photo (shown with a slow zoom), and up to
// two products shown as a chip with the price and «У кошик». Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'
import { ACCENT_HINT } from '../shared/accentHint'

export const Stories: Block = {
  slug: 'stories',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/stories.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'StoriesBlock',
  labels: { singular: 'Сторіс', plural: 'Сторіс' },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: 'Заголовок (необовʼязково)',
      admin: { description: ACCENT_HINT },
    },
    {
      name: 'items',
      type: 'array',
      label: 'Історії',
      labels: { singular: 'Історія', plural: 'Історії' },
      minRows: 1,
      maxRows: 12,
      admin: {
        description:
          'Вертикальне відео (MP4 / WebM, до 30\u00a0с) або фото — фото показується з повільним наближенням.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'title',
              type: 'text',
              label: 'Підпис під кружечком',
              required: true,
              maxLength: 24,
              admin: { width: '50%' },
            },
            {
              name: 'seconds',
              type: 'number',
              label: 'Тривалість фото, с',
              defaultValue: 6,
              min: 3,
              max: 20,
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'media',
          type: 'upload',
          label: 'Відео або фото',
          relationTo: 'media',
          required: true,
        },
        {
          name: 'cover',
          type: 'upload',
          label: 'Обкладинка кружечка (для відео)',
          relationTo: 'media',
        },
        { name: 'caption', type: 'text', label: 'Текст на історії', maxLength: 90 },
        {
          name: 'products',
          type: 'relationship',
          label: 'Товари в історії',
          relationTo: 'products',
          hasMany: true,
          maxRows: 2,
          admin: { description: 'Показуються внизу історії з ціною й кнопкою «У кошик».' },
        },
      ],
    },
  ],
}
