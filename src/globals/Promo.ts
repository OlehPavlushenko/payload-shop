// Promo global («Попапи й колесо», Маркетинг): settings of the storefront's marketing overlays, in tabs:
// - popup: the −10% promo popup with an email sign-up (texts, discount code, «Хіти продажів» products, triggers);
// - wheel: the spin-to-win side panel (texts, triggers, the side gift button, and the wheel segments: label, code,
//   chance, colours, «no prize»);
// - socialProof: «Купили N разів за тиждень» thresholds.
// Admin pass 2026-12-14: cookies → global cookie-banner, search → global search-panel, the SendPulse panel → the
// Subscribers list. Their old tabs stay here hidden (cookies, search; newsletter keeps the SendPulse book id that
// lib/sendpulse.server writes) — dropping the columns would rebuild SQLite tables for nothing.
// Read by components/Promo and the /next/spin route.
// Filled from the Loyalty theme by scripts/lib/theme-overlay.ts. Admin-only edits; cache dropped on save.
import type { Field, GlobalConfig } from 'payload'

import { allow, allowField } from '@/access/roles'
import { EMPTY_CODE } from '@/components/admin/WheelFields/emptyCode'
import { revalidateGlobal } from './revalidateGlobal'

// When a popup opens: whichever trigger comes first; not again for `days` after it was closed.
const triggers: Field = {
  name: 'triggers',
  type: 'group',
  label: 'Коли показувати',
  admin: {
    description: 'Спрацьовує те, що настане першим. За один візит показується лише один попап.',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'delay',
          type: 'number',
          label: 'Через, секунд (0 — ні)',
          min: 0,
          max: 120,
          defaultValue: 8,
        },
        {
          name: 'scroll',
          type: 'number',
          label: 'Після прокрутки, % (0 — ні)',
          min: 0,
          max: 95,
          defaultValue: 40,
        },
        {
          name: 'days',
          type: 'number',
          label: 'Після закриття не показувати, днів',
          min: 0,
          max: 60,
          defaultValue: 7,
        },
      ],
    },
    {
      name: 'exitIntent',
      type: 'checkbox',
      label: 'Коли курсор іде зі сторінки',
      defaultValue: true,
    },
  ],
}

export const Promo: GlobalConfig = {
  slug: 'promo',
  label: 'Попапи й колесо',
  access: {
    read: () => true,
    update: allow('content'),
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          name: 'popup',
          label: 'Промо-попап',
          fields: [
            { name: 'enabled', type: 'checkbox', label: 'Показувати', defaultValue: true },
            { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
            { name: 'heading', type: 'text', label: 'Заголовок' },
            { name: 'text', type: 'textarea', label: 'Текст' },
            {
              type: 'row',
              fields: [
                { name: 'placeholder', type: 'text', label: 'Підказка в полі email' },
                { name: 'buttonLabel', type: 'text', label: 'Кнопка' },
                {
                  name: 'discountCode',
                  type: 'text',
                  label: 'Код знижки',
                  admin: {
                    description: 'Код з «Знижок»; після підписки застосовується до кошика.',
                  },
                },
              ],
            },
            { name: 'note', type: 'text', label: 'Примітка під формою' },
            {
              name: 'successText',
              type: 'textarea',
              label: 'Текст після підписки',
              admin: { description: 'Можна **жирним**.' },
            },
            { name: 'alreadyText', type: 'textarea', label: 'Текст, якщо email уже підписаний' },
            { name: 'productsHeading', type: 'text', label: 'Заголовок товарів' },
            {
              name: 'products',
              type: 'relationship',
              label: 'Товари',
              relationTo: 'products',
              hasMany: true,
              maxRows: 8,
            },
            triggers,
          ],
        },
        {
          name: 'wheel',
          label: 'Колесо фортуни',
          fields: [
            { name: 'enabled', type: 'checkbox', label: 'Показувати', defaultValue: true },
            {
              name: 'launcher',
              type: 'checkbox',
              label: 'Кнопка-подарунок збоку екрана',
              defaultValue: true,
              admin: {
                description:
                  'Колесо виїжджає збоку й не закриває сайт; після «Не зараз» згортається в кнопку з подарунком, щоб крутнути пізніше. Після виграшу кнопка показує код.',
              },
            },
            { name: 'eyebrow', type: 'text', label: 'Надзаголовок' },
            { name: 'heading', type: 'text', label: 'Заголовок' },
            { name: 'text', type: 'textarea', label: 'Текст' },
            { name: 'buttonLabel', type: 'text', label: 'Кнопка' },
            { name: 'note', type: 'textarea', label: 'Примітка під формою' },
            { name: 'missText', type: 'textarea', label: 'Текст, коли приз не випав' },
            triggers,
            {
              name: 'preview',
              type: 'ui',
              admin: { components: { Field: '@/components/admin/WheelFields#WheelPreview' } },
            },
            {
              name: 'segments',
              type: 'array',
              label: 'Сектори колеса',
              labels: { singular: 'Сектор', plural: 'Сектори' },
              admin: {
                description:
                  'Код знижки береться з «Знижок» як зразок: залиште там ту знижку вимкненою — колесо видає кожному покупцю власну одноразову копію.',
                initCollapsed: true,
                components: { RowLabel: '@/components/admin/MarketingRows#WheelSegmentRow' },
              },
              minRows: 2,
              maxRows: 16,
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'label', type: 'text', label: 'Напис', required: true },
                    // Never public: the wheel hands out personal copies (/next/spin); the template itself stays off in «Знижки»
                    {
                      name: 'code',
                      type: 'text',
                      label: 'Код знижки',
                      required: true,
                      access: { read: allowField('content') },
                      admin: {
                        components: { Field: '@/components/admin/WheelFields#SectorCodeField' },
                      },
                      // A sector without a prize needs no code: a placeholder keeps the column filled (no fake MISS1…5)
                      hooks: {
                        beforeValidate: [
                          ({ value, siblingData }) =>
                            siblingData?.empty && !value ? EMPTY_CODE : value,
                        ],
                      },
                      validate: (
                        value: unknown,
                        { siblingData }: { siblingData: { empty?: boolean } },
                      ) =>
                        siblingData?.empty ||
                        (typeof value === 'string' && value.trim() && value !== EMPTY_CODE)
                          ? true
                          : 'Вкажіть код знижки з «Знижок» або позначте «Без призу»',
                    },
                    {
                      name: 'weight',
                      type: 'number',
                      label: 'Вага (шанс)',
                      min: 0,
                      defaultValue: 10,
                      required: true,
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'empty', type: 'checkbox', label: 'Без призу' },
                    {
                      name: 'color',
                      type: 'text',
                      label: 'Колір сектора',
                      defaultValue: '#6a9a5f',
                      admin: { components: { Field: '@/components/admin/WheelFields#ColorField' } },
                    },
                    {
                      name: 'textColor',
                      type: 'text',
                      label: 'Колір напису',
                      defaultValue: '#ffffff',
                      admin: { components: { Field: '@/components/admin/WheelFields#ColorField' } },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'socialProof',
          label: 'Соціальний доказ',
          description:
            'На картці й сторінці товару: «Купили 5 разів за тиждень», а на сторінці товару ще «Найбільше замовлень з міста Київ». Лише справжні цифри із замовлень за 7 днів (без скасованих); поки замовлень менше за пороги нижче — нічого не показується.',
          fields: [
            {
              name: 'enabled',
              type: 'checkbox',
              label: 'Показувати «Купили N разів за тиждень»',
              defaultValue: true,
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'minWeek',
                  type: 'number',
                  label: '«Купили N разів» — від скількох продажів за тиждень',
                  defaultValue: 3,
                  min: 1,
                  admin: { width: '50%' },
                },
                {
                  name: 'minCity',
                  type: 'number',
                  label: '«Найбільше з міста…» — від скількох замовлень з одного міста',
                  defaultValue: 2,
                  min: 1,
                  admin: { width: '50%' },
                },
              ],
            },
          ],
        },
        {
          // Moved to the cookie-banner global (data copied by a migration); hidden, columns kept
          name: 'cookies',
          label: 'Cookie',
          admin: { condition: () => false },
          fields: [
            { name: 'enabled', type: 'checkbox', label: 'Показувати банер', defaultValue: true },
            { name: 'heading', type: 'text', label: 'Заголовок' },
            { name: 'text', type: 'textarea', label: 'Текст' },
          ],
        },
        {
          // The panel lives on the Subscribers list now; the book id stays here (lib/sendpulse.server)
          name: 'newsletter',
          label: 'Розсилка (SendPulse)',
          admin: { condition: () => false },
          description:
            'Підписники з сайту автоматично потрапляють в адресну книгу SendPulse — там пишете й надсилаєте розсилки.',
          fields: [
            {
              name: 'status',
              type: 'ui',
              admin: {
                components: { Field: '@/components/admin/NewsletterStatus#NewsletterStatus' },
              },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'bookName',
                  type: 'text',
                  label: 'Назва адресної книги',
                  admin: { width: '60%', description: 'Створиться сама при першій синхронізації.' },
                },
                {
                  name: 'bookId',
                  type: 'number',
                  label: 'ID книги в SendPulse',
                  admin: { width: '40%', readOnly: true },
                },
              ],
            },
          ],
        },
        {
          // Moved to the search-panel global (data copied by a migration); hidden, columns kept
          name: 'search',
          label: 'Панель пошуку',
          admin: { condition: () => false },
          description:
            'Що видно в пошуку, поки покупець ще нічого не ввів. Популярні запити (підказки під полем) — у «Шапці».',
          fields: [
            {
              name: 'quickLinks',
              type: 'array',
              label: 'Швидкі посилання',
              labels: { singular: 'Посилання', plural: 'Посилання' },
              maxRows: 8,
              admin: {
                initCollapsed: true,
                components: { RowLabel: '@/components/admin/MarketingRows#LinkRow' },
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'label', type: 'text', label: 'Назва', required: true },
                    { name: 'url', type: 'text', label: 'Адреса', required: true },
                  ],
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'productsHeading',
                  type: 'text',
                  label: 'Заголовок товарів',
                  defaultValue: 'Часто купують',
                },
                {
                  name: 'productsLimit',
                  type: 'number',
                  label: 'Скільки товарів',
                  min: 1,
                  max: 12,
                  defaultValue: 6,
                },
              ],
            },
            {
              name: 'productsCategory',
              type: 'relationship',
              label: 'Категорія товарів',
              relationTo: 'categories',
            },
            {
              name: 'categoriesHeading',
              type: 'text',
              label: 'Заголовок категорій',
              defaultValue: 'Категорії',
            },
            {
              name: 'categories',
              type: 'relationship',
              label: 'Категорії',
              relationTo: 'categories',
              hasMany: true,
              maxRows: 10,
            },
          ],
        },
      ],
    },
  ],
  hooks: {
    afterChange: [revalidateGlobal],
  },
}
