// Footer global: newsletter band texts, the shop's short description, link columns, contacts and social
// links. Admin-only edits; the storefront cache is dropped on save (revalidateGlobal).
import type { GlobalConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { link } from '@/fields/link'
import { revalidateGlobal } from './revalidateGlobal'

export const Footer: GlobalConfig = {
  slug: 'footer',
  label: 'Підвал',
  access: {
    read: () => true,
    update: adminOnly,
  },
  fields: [
    {
      name: 'newsletter',
      type: 'group',
      label: 'Підписка на розсилку',
      admin: { description: 'Зелена смуга над підвалом. Порожній заголовок — смуги немає.' },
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
      fields: [
        { name: 'heading', type: 'text', label: 'Заголовок', required: true },
        {
          name: 'links',
          type: 'array',
          label: 'Посилання',
          labels: { singular: 'Посилання', plural: 'Посилання' },
          fields: [link({ appearances: false })],
          maxRows: 10,
        },
      ],
      maxRows: 4,
    },
    {
      name: 'contacts',
      type: 'group',
      label: 'Контакти',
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
          ],
        },
        { name: 'url', type: 'text', label: 'Посилання', required: true },
      ],
      maxRows: 6,
    },
    // The floating contact button (components/FloatingContact): links from «Контакти» and «Соцмережі» above
    {
      name: 'contactButton',
      type: 'group',
      label: 'Кнопка звʼязку на сайті',
      admin: { description: 'Кругла кнопка в правому нижньому куті: відкриває Telegram, Viber, дзвінок чи Instagram. Посилання беруться з «Контакти» і «Соцмережі».' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'enabled', type: 'checkbox', label: 'Показувати', defaultValue: true, admin: { width: '30%' } },
            { name: 'label', type: 'text', label: 'Підказка', defaultValue: 'Напишіть нам', admin: { width: '70%' } },
          ],
        },
        {
          name: 'channels',
          type: 'select',
          label: 'Канали (у такому порядку)',
          hasMany: true,
          defaultValue: ['telegram', 'viber', 'phone', 'instagram'],
          options: [
            { label: 'Telegram', value: 'telegram' },
            { label: 'Viber', value: 'viber' },
            { label: 'Дзвінок', value: 'phone' },
            { label: 'Instagram', value: 'instagram' },
          ],
          admin: { description: 'Канал без посилання (немає соцмережі чи телефону) не показується.' },
        },
      ],
    },
  ],
  hooks: {
    afterChange: [revalidateGlobal],
  },
}
