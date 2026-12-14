// CheckoutSettings global («Оформлення замовлення»): what the shop owner sets for the checkout and the thank-you
// page — the free-delivery threshold (read by the whole storefront), the note above the form (e.g. «демо-магазин»), the public offer link, the quick city buttons, which
// carriers and payment types are offered, the Telegram alerts and the managers e-mail list (notify, ./notifyEndpoints, lib/managerEmails.server; keepNotifyLists guards them), the bank details shown after a «Переказ на рахунок» order,
// the dispatch schedule for «Отримаєте завтра» (delivery), «Оплата частинами» (installments), the «Новинка» badge and
// «Рекомендації» (the cart's «Вам також сподобається» list, «Додати до замовлення» on the checkout; lib/recommendations.server). Read by
// the checkout page (app/(app)/checkout) and the thank-you page through getCachedGlobal; admin-only edits, cache
// dropped on save (revalidateGlobal).
// Tabs (admin pass 2026-12-14, unnamed except «Підписки», so no schema change): Доставка · Оплата · Знижки й бонуси ·
// Підписки · Вітрина · Покупцям (SMS, reorder, reviewAsk) · Менеджерам (notify).
import type { GlobalBeforeChangeHook, GlobalConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { volumeTiers } from '@/collections/Products/extraFields'
import { CARRIERS, PAYMENTS, QUICK_CITIES } from '@/lib/checkout/options'

import { notifyEndpoints } from './notifyEndpoints'
import { revalidateGlobal } from './revalidateGlobal'

// The Telegram chats and the managers' e-mails change only through their own buttons (lib/notify.server,
// lib/managerEmails.server pass context.notifyLists): a settings form opened before them would otherwise write the
// old lists back on «Зберегти».
const keepNotifyLists: GlobalBeforeChangeHook = ({ data, originalDoc, context }) => {
  if (context?.notifyLists || !data?.notify) return data
  const before = (originalDoc?.notify ?? {}) as Record<string, unknown>
  data.notify = {
    ...data.notify,
    telegram: before.telegram,
    emails: before.emails,
    emailPending: before.emailPending,
  }
  return data
}

export const CheckoutSettings: GlobalConfig = {
  slug: 'checkout-settings',
  label: 'Оформлення замовлення',
  access: { read: () => true, update: adminOnly },
  admin: { group: 'Магазин' },
  hooks: { beforeChange: [keepNotifyLists], afterChange: [revalidateGlobal] },
  endpoints: notifyEndpoints,
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Доставка',
          description:
            'Перевізники, безкоштовна доставка, коли й звідки відправляємо, сторінка оформлення.',
          fields: [
            {
              name: 'carriers',
              type: 'select',
              label: 'Перевізники',
              hasMany: true,
              defaultValue: Object.keys(CARRIERS),
              options: Object.entries(CARRIERS).map(([value, c]) => ({ value, label: c.label })),
              admin: { description: 'Які служби доставки бачить покупець на оформленні.' },
            },
            {
              name: 'freeShippingFrom',
              type: 'number',
              label: 'Безкоштовна доставка від, ₴',
              defaultValue: 2500,
              min: 0,
              admin: {
                description:
                  'Відділення й поштомат; кур’єр завжди платний. 0 — без безкоштовної доставки. Діє в кошику, на сторінці товару, в оформленні й нових замовленнях. Написи «Безкоштовна доставка від …» у верхньому рядку й бігучому рядку — це текст у «Шапка».',
              },
            },
            {
              name: 'quickCities',
              type: 'text',
              label: 'Швидкий вибір міст (через кому)',
              defaultValue: QUICK_CITIES.join(', '),
            },
            {
              name: 'delivery',
              type: 'group',
              label: 'Коли відправляємо («Отримаєте завтра»)',
              admin: {
                description:
                  'Дата доставки на сторінці товару й у кошику: замовлення до цієї години в робочий день їде того ж дня.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'cutoff',
                      type: 'text',
                      label: 'Відправляємо замовлення до',
                      defaultValue: '16:00',
                      admin: { width: '33%', placeholder: '16:00' },
                    },
                    {
                      name: 'transitDays',
                      type: 'number',
                      label: 'Днів у дорозі',
                      defaultValue: 1,
                      min: 0,
                      max: 10,
                      admin: { width: '33%' },
                    },
                  ],
                },
                {
                  name: 'workDays',
                  type: 'select',
                  label: 'Робочі дні',
                  hasMany: true,
                  defaultValue: ['1', '2', '3', '4', '5', '6'],
                  options: [
                    { value: '1', label: 'Пн' },
                    { value: '2', label: 'Вт' },
                    { value: '3', label: 'Ср' },
                    { value: '4', label: 'Чт' },
                    { value: '5', label: 'Пт' },
                    { value: '6', label: 'Сб' },
                    { value: '0', label: 'Нд' },
                  ],
                },
                {
                  name: 'holidays',
                  type: 'textarea',
                  label: 'Вихідні дати',
                  admin: { description: 'По одній на рядок: 2026-12-25' },
                },
              ],
            },
            {
              name: 'novaPoshta',
              type: 'group',
              label: 'Нова Пошта: звідки відправляємо',
              admin: {
                description:
                  'Відправник — акаунт ключа API (ім’я й телефон змінюються в кабінеті НП). Тут — відділення, з якого везете посилки.',
              },
              fields: [
                {
                  name: 'picker',
                  type: 'ui',
                  admin: { components: { Field: '@/components/admin/SenderPicker#SenderPicker' } },
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'city',
                      type: 'text',
                      label: 'Місто',
                      admin: { width: '40%', readOnly: true, hidden: true },
                    },
                    {
                      name: 'point',
                      type: 'text',
                      label: 'Відділення',
                      admin: { width: '60%', readOnly: true, hidden: true },
                    },
                  ],
                },
                { name: 'cityRef', type: 'text', admin: { hidden: true } },
                { name: 'pointRef', type: 'text', admin: { hidden: true } },
                {
                  name: 'weight',
                  type: 'number',
                  label: 'Вага посилки за замовчуванням, кг',
                  defaultValue: 0.5,
                  min: 0.1,
                  admin: { step: 0.1 },
                },
              ],
            },
            {
              name: 'notice',
              type: 'text',
              label: 'Примітка над формою',
              defaultValue:
                'Демо-магазин: замовлення тестові, оплата карткою — у тестовому режимі WayForPay.',
              admin: { description: 'Порожньо — не показувати.' },
            },
            {
              name: 'termsLink',
              type: 'text',
              label: 'Сторінка оферти',
              defaultValue: '/terms-and-conditions',
            },
          ],
        },
        {
          label: 'Оплата',
          description:
            'Способи оплати, реквізити для переказу, накладений платіж, оплата частинами, фіскальні чеки.',
          fields: [
            {
              name: 'payments',
              type: 'select',
              label: 'Способи оплати',
              hasMany: true,
              defaultValue: Object.keys(PAYMENTS),
              options: Object.entries(PAYMENTS).map(([value, p]) => ({ value, label: p.label })),
              admin: { description: 'Що бачить покупець на оформленні. Картка — WayForPay.' },
            },
            {
              name: 'bank',
              type: 'group',
              label: 'Реквізити для переказу',
              fields: [
                {
                  name: 'receiver',
                  type: 'text',
                  label: 'Отримувач',
                  defaultValue: 'ФОП Демо Магазин (зразок)',
                },
                {
                  name: 'iban',
                  type: 'text',
                  label: 'IBAN',
                  defaultValue: 'UA00 0000 0000 0000 0000 0000 0000 0 (демо)',
                },
                { name: 'code', type: 'text', label: 'ЄДРПОУ / ІПН', defaultValue: '0000000000' },
                {
                  name: 'note',
                  type: 'textarea',
                  label: 'Примітка',
                  defaultValue: 'Демо-магазин: реквізити показані як зразок, не переказуйте кошти.',
                },
              ],
            },
            // Cash on delivery guardrails (lib/checkout/codGuard): every field empty = off
            {
              name: 'codGuard',
              type: 'group',
              label: 'Накладений платіж: захист від відмов',
              admin: {
                description:
                  'Відмови від посилок коштують доставку в обидва боки. Порожнє поле — правило вимкнене. Відмову рахуємо, коли замовлення скасовано з причиною «Не забрав посилку».',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'prepay',
                      type: 'number',
                      label: 'Передоплата карткою, ₴',
                      min: 0,
                      admin: {
                        width: '25%',
                        placeholder: 'напр. 150',
                        description: 'Решту покупець платить на пошті.',
                      },
                    },
                    {
                      name: 'prepayFor',
                      type: 'select',
                      label: 'Передоплата для кого',
                      options: [
                        { value: 'new', label: 'Нові покупці (ще не отримали жодного замовлення)' },
                        { value: 'all', label: 'Усі' },
                      ],
                      admin: { width: '25%', placeholder: 'Нові покупці' },
                    },
                    {
                      name: 'maxAmount',
                      type: 'number',
                      label: 'Накладений платіж до, ₴',
                      min: 0,
                      admin: {
                        width: '25%',
                        placeholder: 'без ліміту',
                        description: 'Дорожчі замовлення — лише карткою чи переказом.',
                      },
                    },
                    {
                      name: 'refusals',
                      type: 'number',
                      label: 'Не пропонувати після відмов',
                      min: 0,
                      admin: {
                        width: '25%',
                        placeholder: 'напр. 2',
                        description: 'Скільки посилок той самий телефон не забрав.',
                      },
                    },
                  ],
                },
                {
                  name: 'riskFrom',
                  type: 'number',
                  label: 'Позначати для дзвінка замовлення від, ₴',
                  min: 0,
                  admin: {
                    description:
                      'Нові покупці й ті, хто вже відмовлявся, позначаються завжди — менеджер бачить це в замовленні.',
                  },
                },
              ],
            },
            {
              name: 'installments',
              type: 'group',
              label: 'Оплата частинами',
              admin: {
                description:
                  'Бейдж «від N ₴/міс» і калькулятор на сторінці товару. Поки інформаційно; підключення банку — окремо.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'enabled',
                      type: 'checkbox',
                      label: 'Показувати',
                      defaultValue: true,
                      admin: { width: '33%' },
                    },
                    {
                      name: 'maxMonths',
                      type: 'number',
                      label: 'Найбільше місяців',
                      defaultValue: 10,
                      min: 2,
                      max: 24,
                      admin: { width: '33%' },
                    },
                    {
                      name: 'minSum',
                      type: 'number',
                      label: 'Від суми, ₴',
                      defaultValue: 500,
                      min: 0,
                      admin: { width: '34%' },
                    },
                  ],
                },
              ],
            },
            {
              name: 'fiscal',
              type: 'group',
              // Cash register settings: admins only in the API (the server reads them via the Local API)
              access: { read: adminOnlyFieldAccess },
              label: 'Фіскальні чеки (Checkbox)',
              admin: {
                description:
                  'ПРРО Checkbox: ключ ліцензії каси й PIN касира вписує розробник у налаштуваннях сервера (раз, під час підключення). Для тесту — тестова каса з кабінету Checkbox.',
              },
              fields: [
                {
                  name: 'cardAuto',
                  type: 'checkbox',
                  label: 'Видавати чек автоматично при оплаті карткою',
                  defaultValue: true,
                },
                {
                  name: 'codByCarrier',
                  type: 'checkbox',
                  label: 'Накладений платіж: чек видає перевізник (Нова Пошта «Контроль оплати»)',
                  defaultValue: true,
                  admin: {
                    description:
                      'Вимкніть, якщо чеки за накладений платіж видаєте самі — тоді кнопка «Видати чек» у замовленні.',
                  },
                },
              ],
            },
          ],
        },
        {
          label: 'Знижки й бонуси',
          description:
            '«Більше — вигідніше», комплект «Часто купують разом», бонуси, подарункові сертифікати.',
          fields: [
            {
              name: 'volumeDefault',
              type: 'group',
              label: 'Більше — вигідніше (для всіх товарів)',
              admin: {
                description:
                  'Знижка за кількість одного товару. Товар може мати свої сходинки або вимкнути їх.',
              },
              fields: [
                {
                  name: 'enabled',
                  type: 'checkbox',
                  label: 'Увімкнути для всіх товарів',
                  defaultValue: false,
                },
                ...volumeTiers('Напр. від 2 шт. −5%, від 3 шт. −10%.'),
              ],
            },
            {
              name: 'together',
              type: 'group',
              label: 'Комплект «Часто купують разом»',
              fields: [
                {
                  name: 'percent',
                  type: 'number',
                  label: 'Знижка за комплект, %',
                  min: 0,
                  max: 50,
                  admin: {
                    description:
                      'Коли покупець додає товар разом із запропонованими (від 2 товарів). Порожньо або 0 — без знижки, блок лише підбирає комплект. Товари з «Без знижки за комплект» не знижуються.',
                  },
                },
              ],
            },
            {
              name: 'bonuses',
              type: 'group',
              label: 'Бонуси (кешбек)',
              admin: {
                description:
                  '1 бонус = 1 ₴. Нараховуються зареєстрованим покупцям, стають доступними, коли замовлення «Отримане». Скасування повертає списані й скасовує нараховані.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'enabled',
                      type: 'checkbox',
                      label: 'Увімкнути',
                      defaultValue: true,
                      admin: { width: '33%' },
                    },
                    {
                      name: 'percent',
                      type: 'number',
                      label: 'Нараховувати, % від суми',
                      defaultValue: 3,
                      min: 0,
                      max: 50,
                      admin: { width: '33%' },
                    },
                    {
                      name: 'maxShare',
                      type: 'number',
                      label: 'Можна оплатити бонусами до, %',
                      defaultValue: 30,
                      min: 0,
                      max: 100,
                      admin: { width: '34%' },
                    },
                  ],
                },
              ],
            },
            {
              name: 'giftCards',
              type: 'group',
              label: 'Подарункові сертифікати',
              admin: {
                description:
                  'Сторінка /gift-card. Лише передоплата карткою; код надсилається отримувачу одразу після оплати.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'enabled',
                      type: 'checkbox',
                      label: 'Продавати сертифікати',
                      defaultValue: true,
                      admin: { width: '25%' },
                    },
                    {
                      name: 'amounts',
                      type: 'text',
                      label: 'Номінали, ₴',
                      defaultValue: '500, 1000, 2000',
                      admin: { width: '25%' },
                    },
                    {
                      name: 'min',
                      type: 'number',
                      label: 'Своя сума від, ₴',
                      defaultValue: 200,
                      min: 1,
                      admin: { width: '25%' },
                    },
                    {
                      name: 'max',
                      type: 'number',
                      label: 'до, ₴',
                      defaultValue: 10000,
                      min: 1,
                      admin: { width: '25%' },
                    },
                  ],
                },
                {
                  name: 'months',
                  type: 'number',
                  label: 'Діє, місяців',
                  defaultValue: 12,
                  min: 1,
                  max: 60,
                },
              ],
            },
          ],
        },
        {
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
        },
        {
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
        },
        {
          label: 'Покупцям',
          description:
            'SMS і Viber про замовлення, нагадування «курс закінчується», прохання про відгук.',
          fields: [
            {
              // Buyers' SMS (lib/sms.server, lib/smsOrders.server). No schema defaults (SQLite would rebuild the table):
              // empty = off, empty texts = lib/sms SMS_DEFAULTS
              name: 'sms',
              type: 'group',
              access: { read: adminOnlyFieldAccess },
              label: 'SMS покупцям',
              admin: {
                description:
                  'Для покупців без Telegram: «прийнято», «відправлено» з ТТН, «скасовано», нагадування й прохання про відгук. Потрібен сервіс розсилки (SendPulse або TurboSMS) з оплаченим пакетом і зареєстрованим імʼям відправника. Можна спершу надсилати у Viber (з кнопкою-посиланням) — тим самим сервісом.',
              },
              fields: [
                {
                  name: 'panel',
                  type: 'ui',
                  admin: { components: { Field: '@/components/admin/SmsPanel' } },
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'enabled',
                      type: 'checkbox',
                      label: 'Надсилати SMS',
                      admin: { width: '25%' },
                    },
                    {
                      name: 'provider',
                      type: 'select',
                      label: 'Сервіс',
                      options: [
                        { value: 'sendpulse', label: 'SendPulse' },
                        { value: 'turbosms', label: 'TurboSMS' },
                      ],
                      admin: { width: '35%', placeholder: 'SendPulse' },
                    },
                    {
                      name: 'sender',
                      type: 'text',
                      label: 'Імʼя відправника',
                      maxLength: 11,
                      admin: {
                        width: '40%',
                        placeholder: 'BioHarmony',
                        description: 'Латиницею, до 11 знаків; таке, як зареєстроване в сервісі.',
                      },
                    },
                  ],
                },
                // «Спершу Viber» (lib/sms.server viberOn): through the same service; a paid Viber sender registered there
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'viber',
                      type: 'checkbox',
                      label: 'Спершу Viber',
                      admin: {
                        width: '25%',
                        description:
                          'Платно: Viber-відправник має бути зареєстрований у тому ж сервісі. Не доставлено у Viber — сервіс сам надішле SMS.',
                      },
                    },
                    {
                      name: 'viberSender',
                      type: 'text',
                      label: 'Viber-відправник',
                      admin: {
                        width: '40%',
                        placeholder: 'BioHarmony',
                        description: 'Назва точно як у кабінеті сервісу.',
                      },
                    },
                    {
                      name: 'viberOnly',
                      type: 'checkbox',
                      label: 'Лише Viber, без запасного SMS',
                      admin: { width: '35%' },
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'placed',
                      type: 'checkbox',
                      label: 'Замовлення прийнято',
                      admin: { width: '25%' },
                    },
                    {
                      name: 'shipped',
                      type: 'checkbox',
                      label: 'Відправлено (ТТН)',
                      admin: { width: '25%' },
                    },
                    {
                      name: 'cancelled',
                      type: 'checkbox',
                      label: 'Скасовано',
                      admin: { width: '20%' },
                    },
                    {
                      name: 'onlyNoTelegram',
                      type: 'checkbox',
                      label: 'Лише тим, хто не підключив Telegram',
                      admin: {
                        width: '30%',
                        description:
                          'Крім «прийнято»: на сторінці подяки Telegram ще не підключений.',
                      },
                    },
                  ],
                },
                {
                  type: 'collapsible',
                  label: 'Тексти повідомлень',
                  admin: {
                    initCollapsed: true,
                    description:
                      'Порожньо — стандартний текст. Підстановки: {number} — номер, {sum} — сума, {ttn} — ТТН, {link} — сторінка замовлення. Кирилиця: 70 знаків — одна SMS, довше — 67 знаків на кожну.',
                  },
                  fields: [
                    {
                      name: 'placedText',
                      type: 'textarea',
                      label: 'Прийнято',
                      admin: {
                        placeholder: 'Замовлення №{number} прийнято, {sum}. Статус: {link}',
                      },
                    },
                    {
                      name: 'shippedText',
                      type: 'textarea',
                      label: 'Відправлено',
                      admin: {
                        placeholder:
                          'Замовлення №{number} відправлено, ТТН {ttn}. (+ сума при отриманні, якщо накладений платіж)',
                      },
                    },
                    {
                      name: 'cancelledText',
                      type: 'textarea',
                      label: 'Скасовано',
                      admin: {
                        placeholder:
                          'Замовлення №{number} скасовано. Якщо це помилка, зателефонуйте нам.',
                      },
                    },
                  ],
                },
              ],
            },
            // «Курс закінчується» (lib/reorder.server, job reorderDaily): no schema defaults — the code reads empty as
            // 5 days and every channel
            {
              name: 'reorder',
              type: 'group',
              label: 'Нагадування «курс закінчується»',
              admin: {
                description:
                  'Коли товар з «Вистачає на …» має закінчитися, покупець отримує нагадування з посиланням «повторити замовлення» (кошик і дані доставки заповнюються самі). Раз на замовлення; не надсилаємо, якщо покупець уже замовив ці товари знову.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'enabled',
                      type: 'checkbox',
                      label: 'Надсилати нагадування',
                      admin: { width: '25%' },
                    },
                    {
                      name: 'leadDays',
                      type: 'number',
                      label: 'За скільки днів до кінця',
                      min: 1,
                      max: 20,
                      admin: { width: '25%', placeholder: '5' },
                    },
                    {
                      name: 'discountCode',
                      type: 'text',
                      label: 'Знижка на повтор (код знижки)',
                      admin: {
                        width: '25%',
                        placeholder: 'напр. REPEAT',
                        description:
                          'Код зі «Знижки»: кожен покупець отримає свій одноразовий код на її основі. Порожньо — без знижки.',
                      },
                    },
                    {
                      name: 'channels',
                      type: 'select',
                      label: 'Куди надсилати',
                      hasMany: true,
                      options: [
                        { value: 'telegram', label: 'Telegram (якщо підключив)' },
                        { value: 'sms', label: 'SMS / Viber' },
                        { value: 'email', label: 'E-mail' },
                      ],
                      admin: { width: '25%', placeholder: 'Усі по черзі' },
                    },
                  ],
                },
              ],
            },
            // «Відгук після отримання» (lib/reviewAsk.server, job reviewAskDaily): no schema defaults — empty = 12 days and
            // every channel
            {
              name: 'reviewAsk',
              type: 'group',
              label: 'Прохання про відгук після отримання',
              admin: {
                description:
                  'Через кілька днів після «Отримане» покупець отримує посилання на сторінку, де оцінює куплені товари й додає фото. Відгуки з неї — «Підтверджена покупка». За фото — код на знижку, коли ви опублікуєте відгук.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'enabled',
                      type: 'checkbox',
                      label: 'Просити відгук',
                      admin: { width: '25%' },
                    },
                    {
                      name: 'afterDays',
                      type: 'number',
                      label: 'Через скільки днів після отримання',
                      min: 1,
                      max: 40,
                      admin: { width: '25%', placeholder: '12' },
                    },
                    {
                      name: 'photoDiscountCode',
                      type: 'text',
                      label: 'Подяка за фото (код знижки)',
                      admin: {
                        width: '25%',
                        placeholder: 'напр. PHOTO',
                        description:
                          'Код зі «Знижки»: за опублікований відгук із фото покупець отримає свій одноразовий код. Порожньо — без подяки.',
                      },
                    },
                    {
                      name: 'channels',
                      type: 'select',
                      label: 'Куди надсилати',
                      hasMany: true,
                      options: [
                        { value: 'telegram', label: 'Telegram (якщо підключив)' },
                        { value: 'sms', label: 'SMS / Viber' },
                        { value: 'email', label: 'E-mail' },
                      ],
                      admin: { width: '25%', placeholder: 'Усі по черзі' },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Менеджерам',
          description: 'Telegram і пошта менеджерів: про що повідомляти.',
          fields: [
            {
              name: 'notify',
              type: 'group',
              // Managers' Telegram chats and e-mails: not in the public REST/GraphQL answer (the server reads them via the Local API)
              access: { read: adminOnlyFieldAccess },
              label: 'Сповіщення менеджерам (Telegram)',
              admin: {
                description:
                  'Менеджер дізнається одразу: ім’я, телефон, товари, сума й посилання для клієнта.',
              },
              fields: [
                {
                  name: 'connect',
                  type: 'ui',
                  admin: {
                    components: { Field: '@/components/admin/NotifySettings#NotifySettings' },
                  },
                },
                { name: 'telegram', type: 'json', admin: { hidden: true } },
                // The confirmed addresses (comma separated, read by lib/emails.server) and the ones waiting for their
                // letter: edited only through the list below (lib/managerEmails.server), never by the form
                {
                  name: 'emails',
                  type: 'text',
                  label: 'Email менеджерів',
                  admin: { hidden: true },
                },
                { name: 'emailPending', type: 'json', admin: { hidden: true } },
                {
                  name: 'emailList',
                  type: 'ui',
                  admin: {
                    components: { Field: '@/components/admin/NotifySettings#ManagerEmails' },
                  },
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'callback',
                      type: 'checkbox',
                      label: 'Просять передзвонити',
                      defaultValue: true,
                      admin: { width: '25%' },
                    },
                    {
                      name: 'cardDeclined',
                      type: 'checkbox',
                      label: 'Картка не пройшла',
                      defaultValue: true,
                      admin: { width: '25%' },
                    },
                    {
                      name: 'newOrder',
                      type: 'checkbox',
                      label: 'Кожне нове замовлення',
                      defaultValue: false,
                      admin: { width: '25%' },
                    },
                    // No defaultValue on purpose (empty = on): a schema default would rebuild the table on SQLite
                    {
                      name: 'lowStock',
                      type: 'checkbox',
                      label: 'Товар закінчується (≤ 5 шт.)',
                      admin: { width: '25%' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
