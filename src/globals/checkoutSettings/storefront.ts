// CheckoutSettings tab «Вітрина»: the product page's course and guarantee, how variants show, the «Новинка» badge
// days, «Рекомендації» and the cart's upsell.
// Part of src/globals/CheckoutSettings.ts (the global assembles its tabs); field names and defaults are the schema.
import type { Tab } from 'payload'

export const storefrontTab: Tab = {
  label: 'Вітрина',
  description:
    'Як показувати варіанти, курс прийому й гарантію, бейдж «Новинка», рекомендації в кошику й на оформленні.',
  fields: [
    // «Курс прийому» in the product buy box (components/product/QuantityBreaks course look) and the guarantee line
    // under «У кошик»: no schema defaults — empty = the course look on, no guarantee line
    {
      name: 'course',
      type: 'group',
      label: 'Вітрина: курс прийому й гарантія',
      admin: {
        description:
          'Товари з «Вистачає на …» показують кількість як курс: «30 днів · 1 уп.», «60 днів», «90 днів», ціну за день і «Найвигідніше» на найдешевшому за день.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'pieces',
              type: 'checkbox',
              label: 'Показувати штуки замість курсу',
              admin: { width: '25%' },
            },
            {
              name: 'guarantee',
              type: 'text',
              label: 'Рядок гарантії під кнопкою «У кошик»',
              admin: {
                width: '45%',
                placeholder: 'напр. Повернення протягом 14 днів, якщо упаковку не відкрито',
                description: 'Порожньо — не показувати.',
              },
            },
            {
              name: 'guaranteeLink',
              type: 'text',
              label: 'Посилання «умови»',
              admin: { width: '30%', placeholder: '/return-policy' },
            },
          ],
        },
      ],
    },
    // How variants look on the storefront (providers/ShopSettings useVariantDisplay)
    {
      name: 'variantDisplay',
      type: 'group',
      label: 'Вітрина: варіанти товарів',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'swatch',
              type: 'select',
              label: 'Свотчі кольору показують',
              defaultValue: 'colour',
              options: [
                { value: 'colour', label: 'Колір (з «Колір для фільтра» або за назвою)' },
                { value: 'photo', label: 'Фото варіанта (з галереї; без фото — колір)' },
              ],
              admin: { width: '50%' },
            },
            {
              name: 'cardButton',
              type: 'select',
              label: 'Кнопка на картці (товар з варіантами)',
              defaultValue: 'quick',
              options: [
                { value: 'quick', label: 'Швидкий вибір у вікні' },
                { value: 'page', label: 'Перейти на сторінку товару' },
              ],
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'cardSwatches',
          type: 'select',
          label: 'Кольори під ціною на картках товарів',
          defaultValue: 'show',
          options: [
            { value: 'show', label: 'Показувати' },
            { value: 'hide', label: 'Лише на сторінці товару' },
          ],
          admin: {
            description:
              'Сховайте, якщо колір має лише частина товару (напр. коробка): у каталозі такі кружечки збивають.',
          },
        },
        {
          name: 'byType',
          type: 'array',
          label: 'Інакше для типу варіанта',
          labels: { singular: 'тип', plural: 'Типи' },
          admin: {
            initCollapsed: true,
            description: 'Напр. «Відтінок» — фото, а «Колір» — кольором.',
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'variantType',
                  type: 'text',
                  label: 'Тип варіанта',
                  admin: {
                    width: '50%',
                    components: {
                      Field: '@/components/admin/VariantTypeSelect#VariantTypeSelect',
                    },
                  },
                },
                {
                  name: 'swatch',
                  type: 'select',
                  label: 'Показувати',
                  defaultValue: 'photo',
                  options: [
                    { value: 'colour', label: 'Колір' },
                    { value: 'photo', label: 'Фото варіанта' },
                  ],
                  admin: { width: '50%' },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'newDays',
      type: 'number',
      label: 'Бейдж «Новинка»: днів після додавання',
      defaultValue: 30,
      min: 0,
      max: 365,
      admin: {
        description:
          '0 — лише товари з позначкою «Новинка». Після імпорту всі товари «нові» — тоді краще 0.',
      },
    },
    {
      name: 'recommendations',
      type: 'group',
      label: 'Рекомендації',
      fields: [
        {
          name: 'cartUpsell',
          type: 'relationship',
          label: 'Кошик: «Вам також сподобається»',
          relationTo: 'products',
          hasMany: true,
          admin: {
            description:
              'Товари для каруселі в кошику, у цьому порядку. Порожньо — хіти продажу. Те, що вже в кошику, і розпродане не показується.',
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'checkoutAddons',
              type: 'checkbox',
              label: 'Показувати «Додати до замовлення» на оформленні',
              defaultValue: true,
              admin: {
                width: '50%',
                description:
                  '2–3 недорогі товари одним кліком: що купують разом із товарами кошика, далі карусель кошика й хіти.',
              },
            },
            {
              name: 'addonMaxPrice',
              type: 'number',
              label: '«Додати до замовлення»: товари до, ₴',
              defaultValue: 700,
              min: 0,
              admin: { width: '50%', description: '0 — будь-якої ціни.' },
            },
          ],
        },
      ],
    },
  ],
}
