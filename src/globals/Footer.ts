// Footer global: the newsletter form texts, the shop's short description, link columns, contacts and social
// links, the floating contact button and the site chat. Three unnamed tabs (admin pass 2026-12-14; no schema
// change): «Підвал» · «Контакти й соцмережі» · «Кнопка звʼязку й чат». The button's channels and the chat's days
// have no schema default (SQLite rebuild); an empty value means the code default (components/FloatingContact,
// lib/chat.server), so afterRead shows that default in the form. Content editors; the storefront cache is dropped
// on save (revalidateGlobal).
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'
import { link } from '@/fields/link'
import { revalidateGlobal } from './revalidateGlobal'

/** An empty hasMany select reads as the default the storefront uses, so the form shows what is in effect */
const showDefault =
  (fallback: string[]) =>
  ({ value }: { value?: unknown }) =>
    Array.isArray(value) && value.length ? value : fallback

export const Footer: GlobalConfig = {
  slug: 'footer',
  label: 'Підвал',
  access: {
    read: () => true,
    update: allow('content'),
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Підвал',
          fields: [
            {
              name: 'newsletter',
              type: 'group',
              label: 'Підписка на розсилку',
              admin: {
                description:
                  'Невелика форма в підвалі, під описом магазину. Порожній заголовок — форми немає.',
              },
              fields: [
                { name: 'heading', type: 'text', label: 'Заголовок' },
                { name: 'text', type: 'textarea', label: 'Текст' },
              ],
            },
            {
              name: 'about',
              type: 'textarea',
              label: 'Про магазин',
              admin: { description: 'Короткий текст під логотипом.' },
            },
            {
              name: 'columns',
              type: 'array',
              label: 'Колонки посилань',
              labels: { singular: 'Колонка', plural: 'Колонки' },
              admin: {
                initCollapsed: true,
                components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
              },
              fields: [
                { name: 'heading', type: 'text', label: 'Заголовок', required: true },
                {
                  name: 'links',
                  type: 'array',
                  label: 'Посилання',
                  labels: { singular: 'Посилання', plural: 'Посилання' },
                  admin: {
                    initCollapsed: true,
                    components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
                  },
                  fields: [link({ appearances: false })],
                  maxRows: 10,
                },
              ],
              maxRows: 4,
            },
          ],
        },
        {
          label: 'Контакти й соцмережі',
          fields: [
            {
              name: 'contacts',
              type: 'group',
              label: 'Контакти',
              admin: {
                description:
                  'Ще й на сторінці «Контакти», у листах покупцям, у чат-помічнику та на кнопці звʼязку.',
              },
              fields: [
                { name: 'address', type: 'text', label: 'Адреса' },
                { name: 'phone', type: 'text', label: 'Телефон' },
                { name: 'email', type: 'email', label: 'Електронна пошта' },
                { name: 'hours', type: 'text', label: 'Години роботи' },
              ],
            },
            {
              name: 'socials',
              type: 'array',
              label: 'Соцмережі',
              labels: { singular: 'Соцмережа', plural: 'Соцмережі' },
              admin: {
                initCollapsed: true,
                components: { RowLabel: '@/components/admin/RowTitle#RowTitle' },
              },
              fields: [
                {
                  name: 'platform',
                  type: 'select',
                  label: 'Мережа',
                  required: true,
                  options: [
                    { label: 'Instagram', value: 'instagram' },
                    { label: 'Facebook', value: 'facebook' },
                    { label: 'TikTok', value: 'tiktok' },
                    { label: 'YouTube', value: 'youtube' },
                    { label: 'Telegram', value: 'telegram' },
                    { label: 'Viber', value: 'viber' },
                    { label: 'Etsy', value: 'etsy' },
                  ],
                },
                { name: 'url', type: 'text', label: 'Посилання', required: true },
              ],
              maxRows: 6,
            },
          ],
        },
        {
          label: 'Кнопка звʼязку й чат',
          fields: [
            // The floating contact button (components/FloatingContact): links from «Контакти» and «Соцмережі» above
            {
              name: 'contactButton',
              type: 'group',
              label: 'Кнопка звʼязку на сайті',
              admin: {
                description:
                  'Кругла кнопка в правому нижньому куті: відкриває Telegram, Viber, дзвінок чи Instagram. Посилання беруться з «Контакти» і «Соцмережі».',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'enabled',
                      type: 'checkbox',
                      label: 'Показувати',
                      defaultValue: true,
                      admin: { width: '30%' },
                    },
                    {
                      name: 'label',
                      type: 'text',
                      label: 'Підказка',
                      defaultValue: 'Напишіть нам',
                      admin: { width: '70%' },
                    },
                  ],
                },
                {
                  name: 'channels',
                  type: 'select',
                  label: 'Канали (у такому порядку)',
                  hasMany: true,
                  defaultValue: ['telegram', 'viber', 'phone', 'instagram'],
                  hooks: { afterRead: [showDefault(['telegram', 'viber', 'phone', 'instagram'])] },
                  options: [
                    { label: 'Telegram', value: 'telegram' },
                    { label: 'Viber', value: 'viber' },
                    { label: 'Дзвінок', value: 'phone' },
                    { label: 'Instagram', value: 'instagram' },
                  ],
                  admin: {
                    description:
                      'Канал без посилання (немає соцмережі чи телефону) не показується.',
                  },
                },
                // The site chat (components/Chat, lib/chat.server): first in the button's list
                {
                  name: 'chat',
                  type: 'group',
                  label: 'Чат на сайті',
                  admin: {
                    description:
                      'Покупець пише у вікні на сайті (після імені та телефону чи пошти), менеджер відповідає в Telegram відповіддю на повідомлення бота або в «Клієнти → Чати».',
                  },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'enabled',
                          type: 'checkbox',
                          label: 'Увімкнено',
                          defaultValue: true,
                          admin: { width: '30%' },
                        },
                        {
                          name: 'replyTime',
                          type: 'text',
                          label: 'Зазвичай відповідаємо за',
                          defaultValue: '15 хвилин',
                          admin: { width: '70%' },
                        },
                      ],
                    },
                    {
                      name: 'greeting',
                      type: 'textarea',
                      label: 'Привітання',
                      defaultValue:
                        'Вітаємо! Напишіть питання — підкажемо з вибором, доставкою чи оплатою.',
                    },
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'hoursFrom',
                          type: 'number',
                          label: 'Працюємо з (година)',
                          defaultValue: 9,
                          min: 0,
                          max: 23,
                          admin: { width: '25%' },
                        },
                        {
                          name: 'hoursTo',
                          type: 'number',
                          label: 'до (година)',
                          defaultValue: 20,
                          min: 1,
                          max: 24,
                          admin: { width: '25%' },
                        },
                        {
                          name: 'days',
                          type: 'select',
                          label: 'Робочі дні',
                          hasMany: true,
                          defaultValue: ['1', '2', '3', '4', '5', '6'],
                          hooks: { afterRead: [showDefault(['1', '2', '3', '4', '5', '6'])] },
                          options: [
                            { value: '1', label: 'Пн' },
                            { value: '2', label: 'Вт' },
                            { value: '3', label: 'Ср' },
                            { value: '4', label: 'Чт' },
                            { value: '5', label: 'Пт' },
                            { value: '6', label: 'Сб' },
                            { value: '0', label: 'Нд' },
                          ],
                          admin: { width: '50%' },
                        },
                      ],
                    },
                    {
                      name: 'ai',
                      type: 'checkbox',
                      label: 'AI-помічник',
                      defaultValue: false,
                      admin: {
                        description:
                          'Одразу відповідає на питання про товари, ціни, наявність, доставку й оплату — з даних магазину; про замовлення, повернення й скарги передає менеджеру. Замовкає, щойно в чат напише менеджер. Відповіді приходять і вам у Telegram. Модель і витрати — «Налаштування → Штучний інтелект».',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  hooks: {
    afterChange: [revalidateGlobal],
  },
}
