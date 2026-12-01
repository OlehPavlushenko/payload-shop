// FAQ block config: eyebrow, heading, text and a button on one side, questions with answers (accordion) on
// the other. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

export const Faq: Block = {
  slug: 'faq',
  interfaceName: 'FaqBlock',
  labels: { singular: 'Часті запитання', plural: 'Часті запитання' },
  fields: [
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок' },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      type: 'row',
      fields: [
        { name: 'buttonLabel', type: 'text', label: 'Текст кнопки', admin: { width: '50%' } },
        { name: 'buttonUrl', type: 'text', label: 'Посилання кнопки', admin: { width: '50%' } },
      ],
    },
    {
      name: 'questions',
      type: 'array',
      label: 'Запитання',
      labels: { singular: 'Запитання', plural: 'Запитання' },
      fields: [
        { name: 'question', type: 'text', label: 'Запитання', required: true },
        { name: 'answer', type: 'textarea', label: 'Відповідь', required: true },
      ],
    },
  ],
}
