// Contact block config (the theme's main-contact section): the store's contacts and social links come from
// the Footer global; here a text above them, a photo under them and the form «Напишіть нам» (a
// form-builder form: its fields, button label and confirmation). Admin labels in Ukrainian; rendered by
// ./Component.tsx.
import type { Block } from 'payload'

import { infoVisualField } from '../shared/infoVisual'

export const Contact: Block = {
  slug: 'contact',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/contact.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'ContactBlock',
  labels: { singular: 'Контакти з формою', plural: 'Контакти з формою' },
  fields: [
    {
      name: 'text',
      type: 'textarea',
      label: 'Текст над контактами',
      admin: { description: 'Контакти й соцмережі беруться з «Підвалу».' },
    },
    { name: 'image', type: 'upload', relationTo: 'media', label: 'Фото під контактами' },
    infoVisualField,
    { name: 'formHeading', type: 'text', label: 'Заголовок форми', defaultValue: 'Напишіть нам' },
    { name: 'form', type: 'relationship', relationTo: 'forms', label: 'Форма', required: true },
  ],
}
