// Offer hero block config: the first screen of a landing (Start Box, a promo): a beige panel with the eyebrow,
// heading, text, ticked points, two buttons and a small note, the photo beside it with a round badge
// («−30%» · «партнерська ціна»). On a category page it becomes the page's h1. Rendered by ./Component.tsx.
import type { Block } from 'payload'
import { ACCENT_HINT } from '../shared/accentHint'

export const OfferHero: Block = {
  slug: 'offerHero',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/offerHero.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'OfferHeroBlock',
  labels: { singular: 'Герой з пропозицією', plural: 'Герой з пропозицією' },
  fields: [
    { name: 'image', type: 'upload', relationTo: 'media', label: 'Фото' },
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
      name: 'points',
      type: 'array',
      label: 'Пункти з галочкою',
      labels: { singular: 'Пункт', plural: 'Пункти' },
      maxRows: 5,
      fields: [{ name: 'text', type: 'text', label: 'Текст', required: true }],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'badgeValue',
          type: 'text',
          label: 'Значок: число',
          admin: { width: '50%', description: 'Напр. «−30%». Порожньо — без значка.' },
        },
        {
          name: 'badgeLabel',
          type: 'text',
          label: 'Значок: підпис',
          admin: { width: '50%', description: 'Напр. «партнерська ціна».' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'primaryLabel', type: 'text', label: 'Головна кнопка', admin: { width: '50%' } },
        {
          name: 'primaryUrl',
          type: 'text',
          label: 'Посилання',
          admin: { width: '50%', description: '#catalog — до товарів на цій сторінці.' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'secondaryLabel', type: 'text', label: 'Друга кнопка', admin: { width: '50%' } },
        {
          name: 'secondaryUrl',
          type: 'text',
          label: 'Посилання',
          admin: { width: '50%', description: 'Напр. #zaiavka — до блоку з такою назвою.' },
        },
      ],
    },
    { name: 'note', type: 'text', label: 'Примітка під кнопками' },
  ],
}
