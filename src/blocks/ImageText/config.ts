// Image + text block config (the theme's image-text section, split layout): a photo or a muted looping
// video (the photo is its poster and fallback) on one side, eyebrow, heading, paragraphs and a button on
// the other. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { infoVisualField } from '../shared/infoVisual'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const ImageText: Block = {
  slug: 'imageText',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/imageText.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'ImageTextBlock',
  labels: { singular: 'Фото / відео з текстом', plural: 'Фото / відео з текстом' },
  fields: [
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
          name: 'video',
          type: 'upload',
          relationTo: 'media',
          label: 'Відео (mp4, замість фото)',
          filterOptions: { mimeType: { contains: 'video' } },
          admin: { width: '50%' },
        },
      ],
    },
    infoVisualField,
    {
      type: 'row',
      fields: [
        {
          name: 'imagePosition',
          type: 'select',
          label: 'Фото з боку',
          defaultValue: 'left',
          options: [
            { label: 'Ліворуч', value: 'left' },
            { label: 'Праворуч', value: 'right' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'imageWidth',
          type: 'select',
          label: 'Ширина фото',
          defaultValue: 'medium',
          options: [
            { label: 'Вузька (2/5)', value: 'small' },
            { label: 'Половина', value: 'medium' },
            { label: 'Широка (3/5)', value: 'large' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'ratio',
          type: 'select',
          label: 'Пропорції',
          defaultValue: '1',
          options: [
            { label: '1:1', value: '1' },
            { label: '4:3', value: '4/3' },
            { label: '4:5', value: '4/5' },
          ],
          admin: { width: '34%' },
        },
      ],
    },
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    {
      name: 'text',
      type: 'textarea',
      label: 'Текст',
      admin: { description: 'Абзаци розділяйте порожнім рядком; **жирний**.' },
    },
    {
      type: 'row',
      fields: [
        { name: 'buttonLabel', type: 'text', label: 'Текст кнопки', admin: { width: '50%' } },
        { name: 'buttonUrl', type: 'text', label: 'Посилання кнопки', admin: { width: '50%' } },
      ],
    },
    backgroundField,
  ],
}
