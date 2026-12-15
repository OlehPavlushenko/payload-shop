// Image + features block config («Чому варто обрати нас»): eyebrow, heading, text, a photo on one side and
// icon features with a button on the other. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { infoVisualField } from '../shared/infoVisual'

import { iconOptions } from '../shared/iconOptions'
import { ACCENT_HINT } from '../shared/accentHint'

export const ImageFeatures: Block = {
  slug: 'imageFeatures',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/imageFeatures.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'ImageFeaturesBlock',
  labels: { singular: 'Фото з перевагами', plural: 'Фото з перевагами' },
  fields: [
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      type: 'row',
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          label: 'Фото',
          admin: { width: '50%' },
        },
        {
          name: 'imagePosition',
          type: 'select',
          label: 'Фото з боку',
          defaultValue: 'right',
          options: [
            { label: 'Праворуч', value: 'right' },
            { label: 'Ліворуч', value: 'left' },
          ],
          admin: { width: '50%' },
        },
      ],
    },
    infoVisualField,
    {
      name: 'features',
      type: 'array',
      label: 'Переваги',
      labels: { singular: 'Перевага', plural: 'Переваги' },
      maxRows: 6,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'icon',
              type: 'select',
              label: 'Іконка',
              options: iconOptions,
              defaultValue: 'check',
              admin: { width: '30%' },
            },
            {
              name: 'title',
              type: 'text',
              label: 'Заголовок',
              required: true,
              admin: { width: '70%' },
            },
          ],
        },
        { name: 'text', type: 'textarea', label: 'Текст' },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'buttonLabel', type: 'text', label: 'Текст кнопки', admin: { width: '50%' } },
        { name: 'buttonUrl', type: 'text', label: 'Посилання кнопки', admin: { width: '50%' } },
      ],
    },
  ],
}
