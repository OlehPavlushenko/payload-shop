// «Заявка» block config: a sign-up section — the intro, ticked points and the shop's consultant contacts on the
// left, a form-builder form in a white card on the right (submissions reach the managers' Telegram via
// lib/formNotify.server), a small note under it. Rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const LeadForm: Block = {
  slug: 'leadForm',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/leadForm.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'LeadFormBlock',
  labels: { singular: 'Заявка (форма)', plural: 'Заявка (форма)' },
  fields: [
    backgroundField,
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      name: 'points',
      type: 'array',
      label: 'Пункти з галочкою',
      labels: { singular: 'Пункт', plural: 'Пункти' },
      maxRows: 5,
      fields: [{ name: 'text', type: 'text', label: 'Текст', required: true }],
    },
    { name: 'form', type: 'relationship', relationTo: 'forms', label: 'Форма', required: true },
    { name: 'formTitle', type: 'text', label: 'Заголовок над формою' },
    { name: 'note', type: 'textarea', label: 'Примітка під формою' },
    {
      name: 'showContacts',
      type: 'checkbox',
      label: 'Показати «Консультант на зв’язку» (Telegram, Viber)',
      defaultValue: true,
    },
  ],
}
