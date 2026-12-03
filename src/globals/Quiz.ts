// «Підбір за 30 секунд» global (Маркетинг): the product-finder quiz at /quiz and its home teaser (blocks/QuizTeaser).
// Questions with answers; each answer points at product filter values (lib/productFilters: «Для чого», «Форма
// випуску», «Особливості») and/or a price limit, which rank the products for the result (lib/quiz). An optional
// promo code is shown after the buyer leaves an e-mail (saved to Subscribers, source «Квіз»). Admin-only edits;
// the storefront cache is dropped on save (revalidateGlobal).
import type { GlobalConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { FEATURE_OPTIONS, FORM_OPTIONS, PURPOSE_OPTIONS } from '@/lib/productFilters'

import { revalidateGlobal } from './revalidateGlobal'

export const Quiz: GlobalConfig = {
  slug: 'quiz',
  label: 'Підбір за 30 секунд',
  access: { read: () => true, update: adminOnly },
  admin: { description: 'Квіз на /quiz: кілька питань — і добірка товарів під відповіді. Анонс на головну — блок «Підбір (квіз)».' },
  fields: [
    { name: 'enabled', type: 'checkbox', label: 'Увімкнено', defaultValue: true },
    {
      type: 'row',
      fields: [
        { name: 'title', type: 'text', label: 'Заголовок', defaultValue: 'Підбір за 30 секунд', admin: { width: '50%' } },
        { name: 'results', type: 'number', label: 'Товарів у результаті', defaultValue: 4, min: 2, max: 8, admin: { width: '50%' } },
      ],
    },
    { name: 'intro', type: 'textarea', label: 'Вступ', defaultValue: 'Дайте відповідь на 3 питання — підберемо те, що підійде саме вам.' },
    {
      name: 'questions',
      type: 'array',
      label: 'Питання',
      labels: { singular: 'Питання', plural: 'Питання' },
      minRows: 1,
      maxRows: 6,
      fields: [
        { name: 'question', type: 'text', label: 'Питання', required: true },
        {
          name: 'answers',
          type: 'array',
          label: 'Відповіді',
          labels: { singular: 'Відповідь', plural: 'Відповіді' },
          minRows: 2,
          maxRows: 8,
          fields: [
            { name: 'label', type: 'text', label: 'Відповідь', required: true },
            {
              type: 'row',
              fields: [
                { name: 'purposes', type: 'select', label: 'Для чого', hasMany: true, options: PURPOSE_OPTIONS, admin: { width: '34%' } },
                { name: 'forms', type: 'select', label: 'Форма випуску', hasMany: true, options: FORM_OPTIONS, admin: { width: '33%' } },
                { name: 'features', type: 'select', label: 'Особливості', hasMany: true, options: FEATURE_OPTIONS, admin: { width: '33%' } },
              ],
            },
            { name: 'maxPrice', type: 'number', label: 'Ціна до, ₴ (для питання про бюджет)', min: 0 },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'promoCode', type: 'text', label: 'Промокод за email', admin: { width: '40%', description: 'Показується після того, як покупець залишить email. Порожньо — без промокоду.' } },
        { name: 'promoText', type: 'text', label: 'Текст пропозиції', defaultValue: 'Залиште email — і отримайте −10% на перше замовлення', admin: { width: '60%' } },
      ],
    },
  ],
  hooks: { afterChange: [revalidateGlobal] },
}
