// Savings calculator block config: the visitor sets how many of the listed products they buy a month and sees
// retail vs partner price, the saving per month and per year, plus the Start Box's own saving. No income claims —
// only the discount on their own purchases. Admin labels in Ukrainian; rendered by ./Component.tsx (server: loads the
// products) and ./SavingsCalcClient.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const SavingsCalc: Block = {
  slug: 'savingsCalc',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/savingsCalc.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'SavingsCalcBlock',
  labels: { singular: 'Калькулятор економії', plural: 'Калькулятори економії' },
  fields: [
    backgroundField,
    { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
    { name: 'heading', type: 'text', label: 'Заголовок', admin: { description: ACCENT_HINT } },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      type: 'row',
      fields: [
        {
          name: 'discount',
          type: 'number',
          label: 'Партнерська знижка, %',
          required: true,
          min: 1,
          max: 90,
          admin: { width: '50%' },
        },
        {
          name: 'starter',
          type: 'relationship',
          relationTo: 'products',
          label: 'Стартовий набір (його вигода окремим рядком)',
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'items',
      type: 'array',
      label: 'Товари в калькуляторі',
      labels: { singular: 'Товар', plural: 'Товари' },
      minRows: 2,
      maxRows: 12,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'product',
              type: 'relationship',
              relationTo: 'products',
              label: 'Товар',
              required: true,
              admin: { width: '70%' },
            },
            {
              name: 'qty',
              type: 'number',
              label: 'Шт. на місяць спочатку',
              min: 0,
              max: 9,
              admin: { width: '30%' },
            },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'buttonLabel', type: 'text', label: 'Кнопка', admin: { width: '50%' } },
        { name: 'buttonUrl', type: 'text', label: 'Посилання', admin: { width: '50%' } },
      ],
    },
    { name: 'note', type: 'text', label: 'Примітка під калькулятором' },
  ],
}
