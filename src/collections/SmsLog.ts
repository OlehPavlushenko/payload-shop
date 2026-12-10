// «Журнал SMS»: one row per SMS to a buyer — the phone, the text, what for (прийнято / відправлено / скасовано / тест),
// the order number, the provider, how many SMS it took, sent or not and why. Written only by lib/sms.server; read
// on the «SMS покупцям» panel (last messages) and here (Налаштування → Для розробника). Rows go after a year
// (lib/retention.server). Owner only.
import type { CollectionConfig } from 'payload'

import { allow } from '@/access/roles'

export const SmsLog: CollectionConfig = {
  slug: 'sms-log',
  labels: { singular: 'SMS', plural: 'Журнал SMS' },
  admin: {
    useAsTitle: 'phone',
    defaultColumns: ['createdAt', 'phone', 'event', 'orderNumber', 'status', 'parts', 'text'],
  },
  access: {
    read: allow('owner'),
    create: () => false,
    update: () => false,
    delete: allow('owner'),
  },
  fields: [
    { name: 'phone', type: 'text', label: 'Телефон', index: true },
    { name: 'text', type: 'textarea', label: 'Текст' },
    {
      name: 'event',
      type: 'select',
      label: 'Для чого',
      options: [
        { value: 'placed', label: 'Замовлення прийнято' },
        { value: 'shipped', label: 'Відправлено (ТТН)' },
        { value: 'cancelled', label: 'Скасовано' },
        { value: 'subscription', label: 'Підписка: нагадування' },
        { value: 'reorder', label: 'Курс закінчується' },
        { value: 'review', label: 'Прохання про відгук' },
        { value: 'test', label: 'Тестове' },
      ],
    },
    { name: 'orderNumber', type: 'number', label: 'Замовлення №', index: true },
    { name: 'provider', type: 'text', label: 'Сервіс' },
    { name: 'parts', type: 'number', label: 'Кількість SMS' },
    {
      name: 'status',
      type: 'select',
      label: 'Стан',
      options: [
        { value: 'sent', label: 'Надіслано' },
        { value: 'failed', label: 'Не надіслано' },
      ],
    },
    { name: 'messageId', type: 'text', label: 'Номер у сервісі' },
    { name: 'error', type: 'text', label: 'Причина' },
  ],
}
