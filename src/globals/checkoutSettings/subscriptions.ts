// CheckoutSettings tab «Підписки» (named group `subscriptions`, read by lib/subscriptions subRulesOf): the percent,
// intervals, reminder days, what happens without an answer, which products, cash on delivery, packs.
// Part of src/globals/CheckoutSettings.ts (the global assembles its tabs); field names and defaults are the schema.
import type { Tab } from 'payload'

export const subscriptionsTab: Tab = {
  // App «subscriptions» (lib/subscriptions subRulesOf: empty fields = the defaults there, no schema defaults)
  name: 'subscriptions',
  label: 'Підписки',
  description:
    'Покупець оформлює товар підпискою зі знижкою; перед кожною доставкою магазин нагадує, і покупець підтверджує її.',
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'percent',
          type: 'number',
          label: 'Знижка за підписку, %',
          min: 0,
          max: 50,
          admin: {
            width: '33%',
            placeholder: '10',
            description: 'На кожне підтверджене замовлення підписки.',
          },
        },
        {
          name: 'intervals',
          type: 'text',
          label: 'Як часто можна отримувати, днів',
          admin: {
            width: '33%',
            placeholder: '30, 45, 60',
            description: 'Через кому, від 7 до 180.',
          },
        },
        {
          name: 'remindDays',
          type: 'number',
          label: 'Нагадати за, днів',
          min: 1,
          max: 10,
          admin: {
            width: '34%',
            placeholder: '3',
            description: 'Повідомлення з кнопкою «Підтвердити».',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'noAnswer',
          type: 'select',
          label: 'Покупець не підтвердив до дати',
          options: [
            { value: 'call', label: 'Менеджер телефонує (позначка «Потрібен дзвінок»)' },
            { value: 'skip', label: 'Пропустити цю доставку' },
          ],
          admin: { width: '50%', placeholder: 'Менеджер телефонує' },
        },
        {
          name: 'allProducts',
          type: 'select',
          label: 'Які товари можна оформити підпискою',
          options: [
            { value: 'all', label: 'Усі, крім вимкнених у товарі' },
            { value: 'marked', label: 'Лише позначені в товарі «Дозволити»' },
          ],
          admin: { width: '50%', placeholder: 'Лише позначені в товарі «Дозволити»' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'cod',
          type: 'select',
          label: 'Оплата при отриманні для підписки',
          options: [
            { value: 'yes', label: 'Дозволена' },
            { value: 'no', label: 'Лише картка' },
          ],
          admin: { width: '50%', placeholder: 'Дозволена' },
        },
        {
          name: 'packs',
          type: 'select',
          label: 'Скільки упаковок у доставці',
          options: [
            {
              value: 'supply',
              label: 'За запасом товару: 1, 2 або 3 уп. (на 15 днів → раз на місяць 2 уп.)',
            },
            { value: 'one', label: 'Завжди 1 упаковка' },
          ],
          admin: {
            width: '50%',
            placeholder: 'За запасом товару',
            description:
              'Запас — з поля товару «Одна упаковка на, днів» або «Вистачає на». Покупець може змінити кількість.',
          },
        },
      ],
    },
  ],
}
