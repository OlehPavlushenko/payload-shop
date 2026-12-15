// «Доступ до магазину» global (Налаштування): closes the storefront behind a «Скоро відкриття» page, like Shopify's
// password page. While closed, src/proxy.ts shows /coming-soon (src/app/(soon)) instead of every shop page; the
// admin, the API and /next/* (payment answers, tracking) keep working. Visitors with the preview password, or a
// signed-in admin, get a signed cookie (lib/storeAccess) and see the shop. The password is never public (field read
// admin-only). Optional: an opening date with a countdown and the «Повідомити про відкриття» form (Subscribers,
// source «coming-soon»). «Режим демо» (hideFromSearch, last): open site, noindex everywhere (src/proxy.ts). Saving drops the cached copy and the sitemap/robots (revalidateGlobal + revalidatePath).
import type { GlobalAfterChangeHook, GlobalConfig } from 'payload'
import { revalidatePath } from '@/lib/revalidate'

import { adminOnly } from '@/access/adminOnly'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'

import { revalidateGlobal } from './revalidateGlobal'

const revalidateSeo: GlobalAfterChangeHook = ({ doc, req: { context } }) => {
  if (!context.disableRevalidate) {
    try {
      revalidatePath('/sitemap.xml')
      revalidatePath('/robots.txt')
    } catch {
      // outside a Next request (scripts): they call /next/revalidate
    }
  }
  return doc
}

export const StoreAccess: GlobalConfig = {
  slug: 'store-access',
  label: 'Доступ до магазину',
  access: { read: () => true, update: adminOnly },
  admin: {
    description:
      'Закрийте магазин до запуску: покупці бачать сторінку «Скоро відкриття», а ви й ті, кому дали пароль, — увесь сайт. Або залиште його відкритим, але сховайте від пошукових систем — «Режим демо» внизу. Адмінка, оплати й доставка працюють як завжди. Зміна діє до 30 секунд.',
  },
  hooks: { afterChange: [revalidateGlobal, revalidateSeo] },
  fields: [
    {
      name: 'closed',
      type: 'checkbox',
      label: 'Магазин закритий (сторінка «Скоро відкриття»)',
      defaultValue: false,
      admin: { description: 'Пошукові системи теж не індексують сайт, поки він закритий.' },
    },
    {
      name: 'password',
      type: 'text',
      label: 'Пароль для перегляду',
      access: { read: adminOnlyFieldAccess },
      admin: {
        description:
          'Дайте його тим, хто має бачити магазин до відкриття. Змініть пароль — і всі, хто входив зі старим, знову побачать «Скоро відкриття». Адміністратор заходить без пароля: посилання «Я адміністратор» на сторінці.',
      },
    },
    { name: 'heading', type: 'text', label: 'Заголовок', defaultValue: 'Скоро відкриття' },
    {
      name: 'text',
      type: 'textarea',
      label: 'Текст',
      defaultValue:
        'Ми готуємо магазин натуральної косметики та суперфудів. Залиште e-mail — напишемо в день відкриття і дамо знижку на перше замовлення.',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'opensAt',
          type: 'date',
          label: 'Дата відкриття (необовʼязково)',
          admin: {
            width: '50%',
            date: { pickerAppearance: 'dayAndTime' },
            description: 'Якщо вказати — на сторінці зворотний відлік.',
          },
        },
        {
          name: 'notifyForm',
          type: 'checkbox',
          label: 'Форма «Повідомити про відкриття»',
          defaultValue: true,
          admin: {
            width: '50%',
            description: 'E-mail потрапляє в «Підписники» (джерело «Скоро відкриття»).',
          },
        },
      ],
    },
    {
      name: 'hideFromSearch',
      type: 'checkbox',
      label: 'Режим демо: сховати сайт від пошукових систем',
      admin: {
        description:
          'Сайт відкритий усім, хто має посилання, і замовлення працюють (для тестів), але Google та інші пошуковики його не показують: кожна сторінка позначена «noindex», карта сайту порожня, ШІ-боти закриті. Зніміть галочку в день справжнього запуску.',
      },
    },
  ],
}
