// Category tiles block config («Що вам потрібно сьогодні?»): photo tiles (category photo on a tint) that link to a category and show
// its live product count; «Бенто без фото» draws each tile's icon on its colour instead of a photo. Admin labels in Ukrainian; rendered by ./Component.tsx; icon names from ../shared/iconOptions.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { iconOptions } from '../shared/iconOptions'
import { ACCENT_HINT } from '../shared/accentHint'

export const CategoryTiles: Block = {
  slug: 'categoryTiles',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/categoryTiles.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'CategoryTilesBlock',
  labels: { singular: 'Плитки категорій', plural: 'Плитки категорій' },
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
          admin: { width: '40%', description: ACCENT_HINT },
        },
        { name: 'linkLabel', type: 'text', label: 'Текст посилання', admin: { width: '30%' } },
        {
          name: 'linkUrl',
          type: 'text',
          label: 'Посилання',
          defaultValue: '/shop',
          admin: { width: '30%' },
        },
      ],
    },
    {
      name: 'layout',
      type: 'select',
      label: 'Вигляд',
      defaultValue: 'grid',
      options: [
        { label: 'Рівна сітка (картки з описом)', value: 'grid' },
        { label: 'Бенто: перша плитка велика, фото на всю плитку', value: 'bento' },
        { label: 'Бенто без фото: іконка на кольорі плитки', value: 'bentoIcons' },
      ],
    },
    {
      name: 'tiles',
      type: 'array',
      label: 'Плитки',
      labels: { singular: 'Плитка', plural: 'Плитки' },
      maxRows: 8,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'title',
              type: 'text',
              label: 'Назва',
              required: true,
              admin: { width: '50%' },
            },
            {
              name: 'category',
              type: 'relationship',
              relationTo: 'categories',
              label: 'Категорія',
              required: true,
              admin: { width: '50%' },
            },
          ],
        },
        { name: 'text', type: 'text', label: 'Опис' },
        {
          type: 'row',
          fields: [
            {
              name: 'icon',
              type: 'select',
              label: 'Іконка',
              options: iconOptions,
              defaultValue: 'leaf',
              admin: { width: '50%' },
            },
            {
              name: 'tint',
              type: 'text',
              label: 'Колір фону',
              admin: { description: 'HEX, напр. #e9efe4', width: '50%' },
              validate: (v: unknown) =>
                !v ||
                /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(v)) ||
                'Вкажіть колір у форматі #rrggbb',
            },
          ],
        },
      ],
    },
    backgroundField,
  ],
}
