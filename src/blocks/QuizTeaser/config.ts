// «Підбір (квіз)» block config: a teaser band for the product-finder quiz (/quiz, globals/Quiz) — heading, text, a
// button label and an optional picture. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'
import { ACCENT_HINT } from '../shared/accentHint'

export const QuizTeaser: Block = {
  slug: 'quizTeaser',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/quizTeaser.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'QuizTeaserBlock',
  labels: { singular: 'Підбір (квіз)', plural: 'Підбір (квіз)' },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: 'Заголовок',
      defaultValue: 'Не знаєте, з чого почати?',
      admin: { description: ACCENT_HINT },
    },
    {
      name: 'text',
      type: 'textarea',
      label: 'Текст',
      defaultValue: 'Дайте відповідь на 3 питання — і ми підберемо продукти саме під вас.',
    },
    { name: 'buttonLabel', type: 'text', label: 'Кнопка', defaultValue: 'Пройти підбір' },
    { name: 'image', type: 'upload', label: 'Картинка (необовʼязково)', relationTo: 'media' },
  ],
}
