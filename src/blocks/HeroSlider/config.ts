// Hero slider block config: slides with desktop/phone images, eyebrow, heading, text and a button; autoplay
// interval. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'
import { ACCENT_HINT } from '../shared/accentHint'

export const HeroSlider: Block = {
  slug: 'heroSlider',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/heroSlider.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'HeroSliderBlock',
  labels: { singular: 'Слайдер-банер', plural: 'Слайдери-банери' },
  fields: [
    {
      name: 'slides',
      type: 'array',
      label: 'Слайди',
      labels: { singular: 'Слайд', plural: 'Слайди' },
      minRows: 1,
      required: true,
      admin: { initCollapsed: true },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'image',
              type: 'upload',
              relationTo: 'media',
              label: 'Зображення (комп’ютер)',
              required: true,
              admin: { description: 'Широке, близько 2.5 : 1.', width: '50%' },
            },
            {
              name: 'mobileImage',
              type: 'upload',
              relationTo: 'media',
              label: 'Зображення (телефон)',
              admin: { description: 'Необов’язково; близько 4 : 3.', width: '50%' },
            },
          ],
        },
        { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
        {
          name: 'heading',
          type: 'text',
          label: 'Заголовок',
          required: true,
          admin: { description: ACCENT_HINT },
        },
        { name: 'text', type: 'textarea', label: 'Текст' },
        {
          type: 'row',
          fields: [
            { name: 'buttonLabel', type: 'text', label: 'Текст кнопки', admin: { width: '50%' } },
            {
              name: 'buttonUrl',
              type: 'text',
              label: 'Посилання кнопки',
              admin: { description: 'Напр. /catalog/krasa або /products/…', width: '50%' },
            },
          ],
        },
      ],
    },
    {
      name: 'effect',
      type: 'select',
      label: 'Зміна слайдів',
      defaultValue: 'fade',
      options: [
        { value: 'fade', label: 'Плавна зміна з наближенням фото' },
        { value: 'slide', label: 'Прокрутка вбік' },
      ],
    },
    {
      name: 'autoplay',
      type: 'number',
      label: 'Автопрокрутка, секунд',
      defaultValue: 6,
      min: 0,
      admin: { description: '0 — без автопрокрутки.' },
    },
  ],
}
