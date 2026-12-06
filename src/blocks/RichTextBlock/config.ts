// Rich text block config (the theme's rich-text section): a heading and paragraphs (blank line between
// them, **bold**), left or centered, regular or small, optionally collapsed to a few lines with
// «Читати далі». Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const RichTextBlock: Block = {
  slug: 'richTextBlock',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/richTextBlock.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'RichTextSectionBlock',
  labels: { singular: 'Текст', plural: 'Тексти' },
  fields: [
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    {
      name: 'text',
      type: 'textarea',
      label: 'Текст',
      admin: { description: 'Абзаци розділяйте порожнім рядком; **жирний**.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'alignment',
          type: 'select',
          label: 'Вирівнювання',
          defaultValue: 'left',
          options: [
            { label: 'Ліворуч', value: 'left' },
            { label: 'По центру', value: 'center' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'size',
          type: 'select',
          label: 'Розмір тексту',
          defaultValue: 'regular',
          options: [
            { label: 'Звичайний', value: 'regular' },
            { label: 'Дрібний', value: 'small' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'collapse',
          type: 'checkbox',
          label: 'Згорнути («Читати далі»)',
          admin: { width: '34%' },
        },
      ],
    },
    {
      // No defaultValue on purpose (a schema default makes the dev push rebuild the table)
      name: 'contactButtons',
      type: 'checkbox',
      label: 'Кнопки «Telegram» і «Viber» під текстом',
      admin: { description: 'Контакти беруться з футера (соцмережі, телефон).' },
    },
    backgroundField,
  ],
}
