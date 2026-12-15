// Mentor block config: the shop's CHOICE mentor (photo, name, qualification, a quote, key facts, Telegram / Viber /
// phone) and short stories of people in the team (name, city, since when, what changed). Admin labels in Ukrainian;
// rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const Mentor: Block = {
  slug: 'mentor',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/mentor.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'MentorBlock',
  labels: { singular: 'Наставник і команда', plural: 'Наставник і команда' },
  fields: [
    backgroundField,
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    {
      type: 'row',
      fields: [
        {
          name: 'photo',
          type: 'upload',
          relationTo: 'media',
          label: 'Фото',
          admin: { width: '50%' },
        },
        { name: 'name', type: 'text', label: 'Імʼя', required: true, admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'role', type: 'text', label: 'Кваліфікація / роль', admin: { width: '50%' } },
        {
          name: 'responds',
          type: 'text',
          label: 'Як швидко відповідає',
          admin: { width: '50%', description: 'Напр. «Відповідаю протягом години».' },
        },
      ],
    },
    { name: 'quote', type: 'textarea', label: 'Кілька слів від себе' },
    {
      name: 'facts',
      type: 'array',
      label: 'Факти',
      labels: { singular: 'Факт', plural: 'Факти' },
      maxRows: 3,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'value',
              type: 'text',
              label: 'Значення',
              required: true,
              admin: { width: '35%' },
            },
            {
              name: 'label',
              type: 'text',
              label: 'Підпис',
              required: true,
              admin: { width: '65%' },
            },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'telegram', type: 'text', label: 'Telegram (посилання)', admin: { width: '34%' } },
        { name: 'viber', type: 'text', label: 'Viber (посилання)', admin: { width: '33%' } },
        { name: 'phone', type: 'text', label: 'Телефон', admin: { width: '33%' } },
      ],
    },
    {
      name: 'note',
      type: 'text',
      label: 'Примітка під карткою',
      admin: { description: 'Напр. «Уже маєте наставника в CHOICE? Пишіть йому».' },
    },
    { name: 'storiesTitle', type: 'text', label: 'Заголовок історій' },
    {
      name: 'stories',
      type: 'array',
      label: 'Історії команди',
      labels: { singular: 'Історія', plural: 'Історії' },
      maxRows: 6,
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', type: 'text', label: 'Імʼя', required: true, admin: { width: '34%' } },
            { name: 'city', type: 'text', label: 'Місто', admin: { width: '33%' } },
            {
              name: 'since',
              type: 'text',
              label: 'У команді',
              admin: { width: '33%', description: 'Напр. «з 2024».' },
            },
          ],
        },
        { name: 'text', type: 'textarea', label: 'Історія', required: true },
        {
          name: 'tag',
          type: 'text',
          label: 'Формат',
          admin: { description: 'Напр. «Для себе», «Команда».' },
        },
      ],
    },
  ],
}
