// Product list block config: products of one category as a slider, a grid, a banner (image + text beside
// four products) or a bento (one big product, two small ones, a buyer's review and a video, then a row of products;
// the video tile's fields in «Бенто: відео»). Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const ProductList: Block = {
  slug: 'productList',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/productList.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'ProductListBlock',
  labels: { singular: 'Список товарів', plural: 'Списки товарів' },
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
          admin: { width: '50%', description: ACCENT_HINT },
        },
        { name: 'linkLabel', type: 'text', label: 'Текст посилання', admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'category',
          type: 'relationship',
          relationTo: 'categories',
          label: 'Категорія',
          required: true,
          admin: { width: '50%' },
        },
        {
          name: 'layout',
          type: 'select',
          label: 'Вигляд',
          defaultValue: 'slider',
          options: [
            { label: 'Слайдер', value: 'slider' },
            { label: 'Сітка', value: 'grid' },
            { label: 'Банер + товари', value: 'banner' },
            { label: 'Бенто: хіт + відгук + відео', value: 'bento' },
          ],
          admin: { width: '25%' },
        },
        {
          name: 'limit',
          type: 'number',
          label: 'Кількість',
          defaultValue: 8,
          min: 1,
          max: 24,
          admin: { width: '25%' },
        },
      ],
    },
    {
      name: 'text',
      type: 'textarea',
      label: 'Текст банера',
      admin: { condition: (_, s) => s?.layout === 'banner' },
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      label: 'Зображення банера',
      admin: { condition: (_, s) => s?.layout === 'banner' },
    },
    {
      name: 'bento',
      type: 'group',
      label: 'Бенто: відео',
      admin: {
        condition: (_, s) => s?.layout === 'bento',
        description:
          'Плитка з відео поруч із товарами. Без відео — замість неї ще один товар. Відгук береться сам: найкращий відгук із фото про один із цих товарів.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'video',
              type: 'upload',
              label: 'Відео (MP4, без звуку)',
              relationTo: 'media',
              admin: { width: '50%' },
            },
            {
              name: 'poster',
              type: 'upload',
              label: 'Обкладинка',
              relationTo: 'media',
              admin: { width: '50%' },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'title',
              type: 'text',
              label: 'Підпис',
              maxLength: 60,
              admin: { width: '50%' },
            },
            {
              name: 'product',
              type: 'relationship',
              label: 'Товар у відео',
              relationTo: 'products',
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'showReview',
          type: 'checkbox',
          label: 'Показати відгук покупця',
          defaultValue: true,
        },
      ],
    },
    backgroundField,
  ],
}
