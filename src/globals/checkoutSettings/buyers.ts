// CheckoutSettings tab «Покупцям»: SMS, the reorder reminder, the review ask.
// Part of src/globals/CheckoutSettings.ts (the global assembles its tabs); field names and defaults are the schema.
import type { Tab } from 'payload'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { allowField } from '@/access/roles'

export const buyersTab: Tab = {
  label: 'Покупцям',
  description: 'SMS і Viber про замовлення, нагадування «курс закінчується», прохання про відгук.',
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
                description: 'Крім «прийнято»: на сторінці подяки Telegram ще не підключений.',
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
                placeholder: 'Замовлення №{number} скасовано. Якщо це помилка, зателефонуйте нам.',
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
              // Not in the public REST answer (the server reads it via the Local API)
              access: { read: allowField('staff') },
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
              // Not in the public REST answer (the server reads it via the Local API)
              access: { read: allowField('staff') },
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
}
