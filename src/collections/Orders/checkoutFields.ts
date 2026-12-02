// What the storefront checkout (POST /next/checkout, lib/checkout/placeOrder) stores on an order, on top of the
// ecommerce plugin's fields (items, customer, customerEmail, status, amount): the shop's order number, the buyer's
// contacts, delivery (carrier, method, city, branch or courier address, the carrier directory refs for waybills
// later), payment (type, its own status, the WayForPay reference), totals in kopecks (goods, promo code and its
// discount, free delivery) and a snapshot of the lines (title, options, price) so the order reads the same after
// products change. ordersOverride() adds them to the plugin's collection: a tab «Доставка і оплата», sidebar
// fields, Ukrainian labels and list columns. Uses Payload field types and lib/checkout/options.
import type { CollectionConfig, Field, Tab } from 'payload'

import { CARRIERS, METHODS, PAYMENTS } from '@/lib/checkout/options'

const options = (o: Record<string, string | { label: string }>) =>
  Object.entries(o).map(([value, v]) => ({ value, label: typeof v === 'string' ? v : v.label }))

export const PAYMENT_STATUSES = [
  { value: 'pending', label: 'Очікує оплати' },
  { value: 'paid', label: 'Оплачено' },
  { value: 'failed', label: 'Оплата не пройшла' },
  { value: 'cod', label: 'При отриманні' },
  { value: 'refunded', label: 'Повернено' },
]

const sidebar: Field[] = [
  {
    name: 'orderNumber',
    type: 'number',
    label: 'Номер замовлення',
    unique: true,
    index: true,
    admin: { position: 'sidebar', readOnly: true },
  },
  {
    name: 'paymentStatus',
    type: 'select',
    label: 'Оплата',
    defaultValue: 'pending',
    options: PAYMENT_STATUSES,
    admin: { position: 'sidebar' },
  },
]

const deliveryTab: Tab = {
  label: 'Доставка і оплата',
  fields: [
    {
      name: 'contact',
      type: 'group',
      label: 'Покупець',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'fullName', type: 'text', label: 'Ім’я та прізвище', admin: { width: '50%' } },
            { name: 'phone', type: 'text', label: 'Телефон', index: true, admin: { width: '50%' } },
          ],
        },
        { name: 'dontCall', type: 'checkbox', label: 'Не телефонувати для підтвердження' },
        { name: 'comment', type: 'textarea', label: 'Коментар покупця' },
      ],
    },
    {
      name: 'delivery',
      type: 'group',
      label: 'Доставка',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'carrier', type: 'select', label: 'Перевізник', options: options(CARRIERS), admin: { width: '50%' } },
            { name: 'method', type: 'select', label: 'Спосіб', options: options(METHODS), admin: { width: '50%' } },
          ],
        },
        { name: 'summary', type: 'text', label: 'Куди', admin: { description: 'Рядок для накладної та листа.' } },
        {
          type: 'row',
          fields: [
            { name: 'city', type: 'text', label: 'Місто', admin: { width: '50%' } },
            { name: 'point', type: 'text', label: 'Відділення / поштомат', admin: { width: '50%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'street', type: 'text', label: 'Вулиця', admin: { width: '40%' } },
            { name: 'house', type: 'text', label: 'Будинок', admin: { width: '20%' } },
            { name: 'apartment', type: 'text', label: 'Квартира', admin: { width: '20%' } },
            { name: 'zip', type: 'text', label: 'Індекс', admin: { width: '20%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'cityRef', type: 'text', label: 'Код міста в довіднику', admin: { width: '50%', readOnly: true } },
            { name: 'pointRef', type: 'text', label: 'Код відділення в довіднику', admin: { width: '50%', readOnly: true } },
          ],
        },
        { name: 'free', type: 'checkbox', label: 'Безкоштовна доставка (платить магазин)' },
        { name: 'waybill', type: 'text', label: 'ТТН' },
      ],
    },
    {
      name: 'payment',
      type: 'group',
      label: 'Оплата',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'type', type: 'select', label: 'Спосіб оплати', options: options(PAYMENTS), admin: { width: '50%' } },
            { name: 'reference', type: 'text', label: 'Платіж WayForPay', admin: { width: '50%', readOnly: true } },
          ],
        },
        { name: 'log', type: 'textarea', label: 'Відповіді платіжної системи', admin: { readOnly: true } },
      ],
    },
    {
      name: 'totals',
      type: 'group',
      label: 'Суми (копійки)',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'subtotal', type: 'number', label: 'Товари', admin: { width: '33%' } },
            { name: 'discountCode', type: 'text', label: 'Промокод', admin: { width: '33%' } },
            { name: 'discount', type: 'number', label: 'Знижка', admin: { width: '33%' } },
          ],
        },
      ],
    },
    {
      name: 'lines',
      type: 'json',
      label: 'Рядки замовлення (знімок)',
      admin: { readOnly: true, description: 'Назва, варіант, ціна й кількість на момент замовлення.' },
    },
  ],
}

/** The plugin's orders collection with the checkout's fields. */
export function ordersOverride(c: CollectionConfig): CollectionConfig {
  const fields = c.fields.map((f) =>
    f.type === 'tabs' ? { ...f, tabs: [...f.tabs, deliveryTab] } : f,
  )
  return {
    ...c,
    labels: { singular: 'Замовлення', plural: 'Замовлення' },
    admin: {
      ...c.admin,
      group: 'Магазин',
      useAsTitle: 'orderNumber',
      defaultColumns: ['orderNumber', 'contact.fullName', 'amount', 'paymentStatus', 'status', 'createdAt'],
    },
    fields: [...fields, ...sidebar],
  }
}
