// Header global: announcement bar messages, the main menu (items with optional dropdown links, an optional promo
// tile per item and «Широке меню з фото» for the desktop mega menu),
// the running line of benefits under the menu. Two tabs: «Меню» and «Оголошення й біжучий рядок» (unnamed tabs: no
// schema change). Admin pass 2026-12-14: the logo / favicon are edited in «Тема сайту» (/admin/theme) and the popular
// search terms in «Пошук на сайті» (search-panel.terms); their columns here stay, hidden (logo / favicon are still read
// from here; searchTerms is no longer read). Content editors; the storefront
// cache is dropped on save (revalidateGlobal). Text fields accept **bold** for emphasis.
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'
import { link } from '@/fields/link'
import { revalidateGlobal } from './revalidateGlobal'

const boldHint = 'Можна виділити слова: **жирним**.'

export const Header: GlobalConfig = {
  slug: 'header',
  label: 'Шапка',
  access: {
    read: () => true,
    update: allow('content'),
  },
  fields: [
    {
      name: 'logo',
      type: 'upload',
      label: 'Логотип',
      relationTo: 'media',
      admin: {
        hidden: true,
        description: 'PNG або SVG з прозорим фоном. Без логотипу показується назва магазину.',
      },
    },
    {
      name: 'favicon',
      type: 'upload',
      label: 'Іконка сайту (favicon)',
      relationTo: 'media',
      admin: {
        hidden: true,
        description:
          'Квадратна PNG або SVG, від 512×512. Видно на вкладці браузера, у закладках і на головному екрані телефона.',
      },
    },
    {
      name: 'themeLink',
      type: 'ui',
      admin: {
        components: {
          Field: {
            path: '@/components/admin/AdminLink#AdminLink',
            clientProps: {
              text: 'Логотип та іконка сайту — у редакторі теми.',
              href: '/admin/theme',
              label: 'Тема сайту',
            },
          },
        },
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Меню',
          description:
            'Пункти головного меню. Розділ каталогу (/catalog/…) сам бере підпункти з «Категорії й бренди».',
          fields: [
            {
              name: 'navItems',
              type: 'array',
              label: 'Пункти меню',
              labels: { singular: 'Пункт меню', plural: 'Пункти меню' },
              admin: {
                initCollapsed: true,
                components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
              },
              fields: [
                link({ appearances: false }),
                {
                  // No defaultValue on purpose (empty = on): a schema default would rebuild the table on SQLite
                  name: 'autoChildren',
                  type: 'checkbox',
                  label: 'Підпункти — категорії цього розділу з «Категорії й бренди»',
                  admin: {
                    description:
                      'Для пункту, що веде на розділ (/catalog/…): випадаюче меню будується з дерева категорій у його порядку; посилання нижче йдуть після категорій. Порожньо = увімкнено.',
                  },
                },
                {
                  name: 'children',
                  type: 'array',
                  label: 'Випадаюче меню',
                  labels: { singular: 'Посилання', plural: 'Посилання' },
                  admin: {
                    description:
                      'Для розділу з підпунктами з дерева — лише додаткові посилання (після категорій).',
                    initCollapsed: true,
                    components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
                  },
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
                  admin: {
                    description:
                      'Картинка з підписом праворуч у широкому меню цього пункту, напр. «Хіт тижня».',
                    initCollapsed: true,
                    components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
                  },
                  fields: [
                    {
                      name: 'image',
                      type: 'upload',
                      label: 'Картинка',
                      relationTo: 'media',
                      required: true,
                    },
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'eyebrow',
                          type: 'text',
                          label: 'Над заголовком',
                          defaultValue: 'Хіт тижня',
                          admin: { width: '34%' },
                        },
                        {
                          name: 'title',
                          type: 'text',
                          label: 'Заголовок',
                          required: true,
                          admin: { width: '66%' },
                        },
                      ],
                    },
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'url',
                          type: 'text',
                          label: 'Посилання',
                          required: true,
                          admin: { width: '60%', placeholder: '/products/…' },
                        },
                        {
                          name: 'buttonLabel',
                          type: 'text',
                          label: 'Кнопка',
                          defaultValue: 'Дивитися',
                          admin: { width: '40%' },
                        },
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
          ],
        },
        {
          label: 'Оголошення й біжучий рядок',
          fields: [
            {
              name: 'announcements',
              type: 'array',
              label: 'Рядок оголошень',
              labels: { singular: 'Оголошення', plural: 'Оголошення' },
              admin: {
                description: `Зелений рядок над шапкою; кілька повідомлень змінюють одне одне. ${boldHint} Суму безкоштовної доставки бере з «Оформлення замовлення» (або напишіть {поріг доставки}).`,
                initCollapsed: true,
                components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
              },
              fields: [
                { name: 'text', type: 'text', label: 'Текст', required: true },
                { name: 'url', type: 'text', label: 'Посилання (необовʼязково)' },
              ],
              maxRows: 5,
            },
            {
              name: 'marquee',
              type: 'array',
              label: 'Біжучий рядок',
              labels: { singular: 'Фраза', plural: 'Фрази' },
              admin: {
                description: `Переваги магазину під меню. ${boldHint}`,
                initCollapsed: true,
                components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
              },
              fields: [{ name: 'text', type: 'text', label: 'Текст', required: true }],
              maxRows: 10,
            },
          ],
        },
      ],
    },
    {
      name: 'searchTerms',
      type: 'array',
      label: 'Популярні запити',
      labels: { singular: 'Запит', plural: 'Запити' },
      admin: {
        hidden: true,
        description: 'Підказки під полем пошуку.',
        initCollapsed: true,
        components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
      },
      fields: [{ name: 'term', type: 'text', label: 'Запит', required: true }],
      maxRows: 8,
    },
  ],
  hooks: {
    afterChange: [revalidateGlobal],
  },
}
