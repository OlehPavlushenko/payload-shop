// Promo global («Попапи, cookie, пошук»): settings of the storefront overlays and the search panel, in tabs:
// - popup: the −10% promo popup with an email sign-up (texts, discount code, «Хіти продажів» products, triggers);
// - wheel: the spin-to-win side panel (texts, triggers, the side gift button, and the wheel segments: label, code,
//   chance, colours, «no prize»);
// - cookies: the cookie banner texts;
// - search: what the search panel shows before typing (quick links, «Часто купують» category, categories).
// Read by components/Promo, components/CookieBanner, components/SearchPanel and the /next/spin route.
// Filled from the Loyalty theme by scripts/lib/theme-overlay.ts. Admin-only edits; cache dropped on save.
import type { Field, GlobalConfig } from 'payload'

import { allow, allowField } from '@/access/roles'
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
  label: 'Попапи, cookie, пошук',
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
              name: 'segments',
              type: 'array',
              label: 'Сектори колеса',
              labels: { singular: 'Сектор', plural: 'Сектори' },
              admin: {
                description:
                  'За годинниковою стрілкою від верху. Шанс = вага / сума ваг. Код — шаблон у «Знижках»: тримайте його ВИМКНЕНИМ, колесо видає кожному персональну копію (одноразову, на його пошту). Для сектора без призу — будь-яке слово.',
              },
              minRows: 2,
              maxRows: 16,
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'label', type: 'text', label: 'Напис', required: true },
                    // Never public: the wheel hands out personal copies (/next/spin); the template itself stays off in «Знижки»
                    { name: 'code', type: 'text', label: 'Код', required: true, access: { read: allowField('content') } },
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
                    },
                    {
                      name: 'textColor',
                      type: 'text',
                      label: 'Колір напису',
                      defaultValue: '#ffffff',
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
          description: 'Лише справжні цифри із замовлень за 7 днів (без скасованих). Поки замовлень мало — нічого не показується.',
          fields: [
            { name: 'enabled', type: 'checkbox', label: 'Показувати «Купили N разів за тиждень»', defaultValue: true },
            {
              type: 'row',
              fields: [
                { name: 'minWeek', type: 'number', label: 'Показувати від, штук за тиждень', defaultValue: 3, min: 1, admin: { width: '50%' } },
                { name: 'minCity', type: 'number', label: '«Найбільше з міста…» від, замовлень', defaultValue: 2, min: 1, admin: { width: '50%' } },
              ],
            },
          ],
        },
        {
          name: 'cookies',
          label: 'Cookie',
          fields: [
            { name: 'enabled', type: 'checkbox', label: 'Показувати банер', defaultValue: true },
            { name: 'heading', type: 'text', label: 'Заголовок' },
            { name: 'text', type: 'textarea', label: 'Текст' },
          ],
        },
        {
          name: 'newsletter',
          label: 'Розсилка (SendPulse)',
          description: 'Підписники з сайту автоматично потрапляють в адресну книгу SendPulse — там пишете й надсилаєте розсилки.',
          fields: [
            { name: 'status', type: 'ui', admin: { components: { Field: '@/components/admin/NewsletterStatus#NewsletterStatus' } } },
            {
              type: 'row',
              fields: [
                { name: 'bookName', type: 'text', label: 'Назва адресної книги', admin: { width: '60%', description: 'Створиться сама при першій синхронізації.' } },
                { name: 'bookId', type: 'number', label: 'ID книги в SendPulse', admin: { width: '40%', readOnly: true } },
              ],
            },
          ],
        },
        {
          name: 'search',
          label: 'Панель пошуку',
          description:
            'Що видно в пошуку до введення запиту. Популярні запити — у глобалі «Шапка».',
          fields: [
            {
              name: 'quickLinks',
              type: 'array',
              label: 'Швидкі посилання',
              labels: { singular: 'Посилання', plural: 'Посилання' },
              maxRows: 8,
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
