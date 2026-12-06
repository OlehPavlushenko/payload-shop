// «Запросіть друга» block config: the intro, what the friend and the inviter get (icon, title, text), the link to
// share (empty: this page) with the message, and a small note. The storefront shows a share card: the link with
// «Копіювати», Telegram / Viber / WhatsApp / Facebook and a QR code. Rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { iconOptions } from '../shared/iconOptions'
import { ACCENT_HINT } from '../shared/accentHint'

export const Invite: Block = {
  slug: 'invite',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/invite.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'InviteBlock',
  labels: { singular: 'Запросіть друга', plural: 'Запросіть друга' },
  fields: [
    backgroundField,
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      name: 'perks',
      type: 'array',
      label: 'Що отримують',
      labels: { singular: 'Пункт', plural: 'Пункти' },
      maxRows: 4,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'icon',
              type: 'select',
              label: 'Іконка',
              options: iconOptions,
              admin: { width: '30%' },
            },
            {
              name: 'title',
              type: 'text',
              label: 'Заголовок',
              required: true,
              admin: { width: '70%' },
            },
          ],
        },
        { name: 'text', type: 'textarea', label: 'Текст' },
      ],
    },
    {
      name: 'link',
      type: 'text',
      label: 'Посилання, яким діляться',
      admin: {
        description: 'Напр. реферальне посилання CHOICE. Порожньо — посилання на цю сторінку.',
      },
    },
    {
      name: 'shareText',
      type: 'text',
      label: 'Текст повідомлення',
      admin: { description: 'Додається до посилання в Telegram, Viber, WhatsApp.' },
    },
    { name: 'note', type: 'text', label: 'Примітка' },
  ],
}
