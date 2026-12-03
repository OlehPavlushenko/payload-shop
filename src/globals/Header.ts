// Header global: announcement bar messages, the main menu (items with optional dropdown links, an optional promo
// tile per item and «Широке меню з фото» for the desktop mega menu),
// the running line of benefits under the menu, and popular search terms. Admin-only edits; the storefront
// cache is dropped on save (revalidateGlobal). Text fields accept **bold** for emphasis.
import type { GlobalConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { link } from '@/fields/link'
import { revalidateGlobal } from './revalidateGlobal'

const boldHint = 'Можна виділити слова: **жирним**.'

export const Header: GlobalConfig = {
  slug: 'header',
  label: 'Шапка',
  access: {
    read: () => true,
    update: adminOnly,
  },
  fields: [
    {
      name: 'logo',
      type: 'upload',
      label: 'Логотип',
      relationTo: 'media',
      admin: { description: 'PNG або SVG з прозорим фоном. Без логотипу показується назва магазину.' },
    },
    {
      name: 'favicon',
      type: 'upload',
      label: 'Іконка сайту (favicon)',
      relationTo: 'media',
      admin: {
        description:
          'Квадратна PNG або SVG, від 512×512. Видно на вкладці браузера, у закладках і на головному екрані телефона.',
      },
    },
    {
      name: 'announcements',
      type: 'array',
      label: 'Рядок оголошень',
      labels: { singular: 'Оголошення', plural: 'Оголошення' },
      admin: { description: `Зелений рядок над шапкою; кілька повідомлень змінюють одне одне. ${boldHint}` },
      fields: [
        { name: 'text', type: 'text', label: 'Текст', required: true },
        { name: 'url', type: 'text', label: 'Посилання (необовʼязково)' },
      ],
      maxRows: 5,
    },
    {
      name: 'navItems',
      type: 'array',
      label: 'Пункти меню',
      labels: { singular: 'Пункт меню', plural: 'Пункти меню' },
      fields: [
        link({ appearances: false }),
        {
          name: 'children',
          type: 'array',
          label: 'Випадаюче меню',
          labels: { singular: 'Посилання', plural: 'Посилання' },
          fields: [link({ appearances: false })],
          maxRows: 12,
        },
        {
          name: 'menuStyle',
          type: 'select',
          label: 'Вигляд випадаючого меню',
          defaultValue: 'auto',
          options: [
            { value: 'auto', label: 'Автоматично' },
            { value: 'wide', label: 'Широке з фото (на всю ширину)' },
            { value: 'compact', label: 'Компактне з фото (під пунктом)' },
            { value: 'logos', label: 'Логотипи брендів' },
            { value: 'list', label: 'Простий список' },
          ],
          admin: {
            description:
              'Автоматично: бренди — логотипами, до 5 підпунктів — компактне під пунктом, більше — широке. Працює, коли увімкнено «Широке меню з фото».',
          },
        },
        // A promo tile on the right of this item's wide menu («Хіт тижня»); kept in its own small table
        {
          name: 'promo',
          type: 'array',
          label: 'Промо-плитка у меню (необовʼязково)',
          labels: { singular: 'промо-плитку', plural: 'Промо-плитка' },
          maxRows: 1,
          admin: { description: 'Картинка з підписом праворуч у широкому меню цього пункту, напр. «Хіт тижня».' },
          fields: [
            { name: 'image', type: 'upload', label: 'Картинка', relationTo: 'media', required: true },
            {
              type: 'row',
              fields: [
                { name: 'eyebrow', type: 'text', label: 'Над заголовком', defaultValue: 'Хіт тижня', admin: { width: '34%' } },
                { name: 'title', type: 'text', label: 'Заголовок', required: true, admin: { width: '66%' } },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'url', type: 'text', label: 'Посилання', required: true, admin: { width: '60%', placeholder: '/products/…' } },
                { name: 'buttonLabel', type: 'text', label: 'Кнопка', defaultValue: 'Дивитися', admin: { width: '40%' } },
              ],
            },
          ],
        },
      ],
      maxRows: 8,
    },
    {
      name: 'megaPhotos',
      type: 'checkbox',
      label: 'Широке меню з фото',
      defaultValue: true,
      admin: {
        description:
          'Випадаюче меню на компʼютері — широка панель з фото підкатегорій (беруться з картинки категорії або першого товару; у брендів — лого) і промо-плиткою. Вимкніть, щоб був простий список.',
      },
    },
    {
      name: 'marquee',
      type: 'array',
      label: 'Біжучий рядок',
      labels: { singular: 'Фраза', plural: 'Фрази' },
      admin: { description: `Переваги магазину під меню. ${boldHint}` },
      fields: [{ name: 'text', type: 'text', label: 'Текст', required: true }],
      maxRows: 10,
    },
    {
      name: 'searchTerms',
      type: 'array',
      label: 'Популярні запити',
      labels: { singular: 'Запит', plural: 'Запити' },
      admin: { description: 'Підказки під полем пошуку.' },
      fields: [{ name: 'term', type: 'text', label: 'Запит', required: true }],
      maxRows: 8,
    },
  ],
  hooks: {
    afterChange: [revalidateGlobal],
  },
}
