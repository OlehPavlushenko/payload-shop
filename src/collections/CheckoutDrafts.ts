// CheckoutDrafts: unfinished checkouts, so a buyer who typed their contacts isn't lost (like BioHarmony's draft
// orders). The checkout page saves its form here once a phone or email is valid (lib/checkout/drafts.server,
// POST /next/checkout/draft); «Передзвоніть мені» marks one as a callback; the order marks it «ordered». The
// manager works with them in «Незавершені» (/admin/recovery): call, send the resume link (/checkout?resume=…,
// the same cart and form), mark handled with the outcome. key = the page's id for this checkout, token = the
// secret of the resume link. Admins only. Uses lib/attribution channels.
import { routeId } from '@/lib/api.server'
import type { CollectionConfig, Endpoint } from 'payload'

import { allow, can } from '@/access/roles'

import { CHANNELS } from '@/lib/attribution'
import { asLog, closes, readContact } from '@/lib/checkout/contactLog'

export const DRAFT_REASONS = [
  { value: 'callback', label: 'Просить передзвонити' },
  { value: 'not_confirmed', label: 'Не підтвердив замовлення' },
]
export const DRAFT_STATES = [
  { value: 'open', label: 'Потрібно опрацювати' },
  { value: 'handled', label: 'Опрацьовано' },
  { value: 'ordered', label: 'Оформив замовлення' },
]
export const OUTCOMES = [
  { value: 'no_answer', label: 'Не відповідає' },
  { value: 'later', label: 'Оформить пізніше' },
  { value: 'sent_link', label: 'Надіслали посилання' },
  { value: 'refused', label: 'Відмовився' },
  { value: 'by_phone', label: 'Оформили по телефону' },
  { value: 'other', label: 'Інше' },
]

// POST /api/checkout-drafts/:id/handle { outcome, note, reopen? } — «Опрацьовано» in «Незавершені» (admins only);
// { contact: { outcome, note, until } } — a call's result from the call window (lib/checkout/contactLog): logged;
// «Передзвонити пізніше» hides the row till `until`; «Домовились» / «Відмовився» close it.
const handle: Endpoint = {
  path: '/:id/handle',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return Response.json({ ok: false }, { status: 403 })
    const b = ((await req.json?.().catch(() => ({}))) ?? {}) as {
      outcome?: string
      note?: string
      reopen?: boolean
      contact?: unknown
    }
    const id = routeId(req)
    if (!id) return Response.json({ ok: false, message: 'Чернетку не знайдено' }, { status: 404 })
    const contact = b.contact ? readContact(b.contact) : null
    if (b.contact) {
      if (!contact)
        return Response.json({ ok: false, message: 'Оберіть результат розмови' }, { status: 400 })
      const cur = await req.payload.findByID({
        collection: 'checkout-drafts',
        id,
        depth: 0,
        overrideAccess: true,
      })
      const log = [...asLog(cur.contactLog), contact]
      const doc = await req.payload.update({
        collection: 'checkout-drafts',
        id,
        overrideAccess: true,
        data: {
          contactLog: log,
          callAgainAt: contact.until ?? null,
          ...(closes(contact.outcome)
            ? {
                state: 'handled' as const,
                outcome: (contact.outcome === 'agreed' ? 'by_phone' : 'refused') as never,
                handledAt: contact.at,
                ...(contact.note ? { note: contact.note } : {}),
              }
            : {}),
        },
      })
      return Response.json({ ok: true, doc })
    }
    const outcome = OUTCOMES.some((o) => o.value === b.outcome) ? b.outcome : 'other'
    const doc = await req.payload.update({
      collection: 'checkout-drafts',
      id,
      overrideAccess: true,
      data: b.reopen
        ? { state: 'open', handledAt: null }
        : {
            state: 'handled',
            outcome: outcome as never,
            handledAt: new Date().toISOString(),
            ...(b.note ? { note: String(b.note).slice(0, 1000) } : {}),
          },
    })
    return Response.json({ ok: true, doc })
  },
}

export const CheckoutDrafts: CollectionConfig = {
  endpoints: [handle],
  slug: 'checkout-drafts',
  labels: { singular: 'Незавершене оформлення', plural: 'Незавершені оформлення' },
  access: {
    create: allow('orders'),
    read: allow('orders'),
    update: allow('orders'),
    delete: allow('orders'),
  },
  admin: {
    useAsTitle: 'phone',
    defaultColumns: ['phone', 'fullName', 'reason', 'state', 'subtotal', 'updatedAt'],
    description:
      'Працюйте з ними у «Незавершені»: там дзвінок, посилання клієнту й позначка «Опрацьовано».',
  },
  fields: [
    {
      name: 'key',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { readOnly: true },
    },
    { name: 'token', type: 'text', admin: { hidden: true } },
    {
      type: 'row',
      fields: [
        {
          name: 'reason',
          type: 'select',
          label: 'Що сталося',
          defaultValue: 'not_confirmed',
          options: DRAFT_REASONS,
          admin: { width: '50%' },
        },
        {
          name: 'state',
          type: 'select',
          label: 'Стан',
          defaultValue: 'open',
          options: DRAFT_STATES,
          index: true,
          admin: { width: '50%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'fullName', type: 'text', label: 'Ім’я', admin: { width: '34%' } },
        { name: 'phone', type: 'text', label: 'Телефон', index: true, admin: { width: '33%' } },
        { name: 'email', type: 'text', label: 'Email', admin: { width: '33%' } },
      ],
    },
    { name: 'city', type: 'text', label: 'Місто' },
    { name: 'subtotal', type: 'number', label: 'Сума кошика (копійки)' },
    { name: 'items', type: 'json', label: 'Товари', admin: { readOnly: true } },
    { name: 'form', type: 'json', label: 'Форма', admin: { readOnly: true } },
    {
      type: 'row',
      fields: [
        {
          name: 'channel',
          type: 'select',
          label: 'Канал',
          options: Object.entries(CHANNELS).map(([value, label]) => ({ value, label })),
          admin: { width: '50%' },
        },
        { name: 'campaign', type: 'text', label: 'Кампанія', admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'callbackAt',
          type: 'date',
          label: 'Попросив дзвінок',
          admin: { width: '33%', date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'resumedAt',
          type: 'date',
          label: 'Відкрив посилання',
          admin: { width: '33%', date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'handledAt',
          type: 'date',
          label: 'Опрацьовано',
          admin: { width: '34%', date: { pickerAppearance: 'dayAndTime' } },
        },
      ],
    },
    { name: 'outcome', type: 'select', label: 'Результат', options: OUTCOMES },
    { name: 'note', type: 'textarea', label: 'Нотатка менеджера' },
    // Calls from «Незавершені» (lib/checkout/contactLog): the log and «передзвонити» time
    {
      name: 'callAgainAt',
      type: 'date',
      label: 'Передзвонити',
      index: true,
      admin: { date: { pickerAppearance: 'dayAndTime' } },
    },
    { name: 'contactLog', type: 'json', label: 'Дзвінки', admin: { readOnly: true } },
    { name: 'orderNumber', type: 'number', label: 'Замовлення №', admin: { readOnly: true } },
  ],
  timestamps: true,
}
