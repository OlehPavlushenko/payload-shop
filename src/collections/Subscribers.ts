// Subscribers collection: the newsletter list — emails from the footer form, the −10% popup, the spin wheel and
// buyers who ticked «Хочу отримувати знижки» at checkout, with name, phone and where they came from. Each new one
// is sent to SendPulse (lib/sendpulse.server; syncedAt / syncError show how it went); admin endpoints give the
// SendPulse state and send everyone not yet there. Anyone can subscribe (create: email, name, phone and a site
// form's source — footer / popup / quiz; at most 5 a 10 minutes per IP over REST); the wheel's result and the
// SendPulse fields are written by the server only (admins in the admin); the owner and managers read, edit or delete (access/roles).
// The email is unique, so subscribing twice is harmless. Uses lib/http.server, lib/sendpulse.server.
import { APIError, type CollectionConfig, type Endpoint, type FieldAccess } from 'payload'

import { allow, can } from '@/access/roles'
import { addContacts, newsletterState, sendpulseConfigured } from '@/lib/sendpulse.server'

import { ipOf, rateLimit } from '@/lib/http.server'

// Buyers' contacts: the orders job (owner, manager)
const isAdmin = (u: unknown) => can(u, 'orders')

// Fields the public may not set: the wheel's prize and code, the SendPulse state (server code uses overrideAccess)
const adminField: FieldAccess = ({ req: { user } }) => isAdmin(user)
const adminOnlyWrite = { create: adminField, update: adminField }
// The sources a site form may send (wheel / checkout come from the server, «admin» from the admin)
const PUBLIC_SOURCES = ['footer', 'popup', 'quiz', 'coming-soon']

// GET /api/subscribers/newsletter — SendPulse: connected?, the book, how many contacts (admins)
const state: Endpoint = {
  path: '/newsletter',
  method: 'get',
  handler: async (req) =>
    isAdmin(req.user)
      ? Response.json(await newsletterState(req.payload))
      : Response.json({}, { status: 403 }),
}

// POST /api/subscribers/newsletter/sync — every subscriber not yet in SendPulse is sent there (admins)
const syncAll: Endpoint = {
  path: '/newsletter/sync',
  method: 'post',
  handler: async (req) => {
    if (!isAdmin(req.user)) return Response.json({}, { status: 403 })
    const { docs } = await req.payload.find({
      collection: 'subscribers',
      where: { syncedAt: { exists: false } },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    if (!sendpulseConfigured())
      return Response.json(
        { ok: false, message: 'Спершу додайте ключі SendPulse' },
        { status: 400 },
      )
    try {
      await addContacts(
        req.payload,
        docs.map((d) => ({ email: d.email, name: d.name, phone: d.phone, source: d.source })),
      )
      const now = new Date().toISOString()
      for (const d of docs)
        await req.payload.update({
          collection: 'subscribers',
          id: d.id,
          data: { syncedAt: now, syncError: '' },
          overrideAccess: true,
        })
      return Response.json({ ok: true, sent: docs.length })
    } catch (e) {
      return Response.json({ ok: false, message: (e as Error).message }, { status: 502 })
    }
  },
}

export const Subscribers: CollectionConfig = {
  slug: 'subscribers',
  labels: {
    singular: 'Підписник',
    plural: 'Підписники',
  },
  access: {
    create: () => true,
    delete: allow('orders'),
    read: allow('orders'),
    update: allow('orders'),
  },
  admin: {
    group: 'Користувачі',
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'source', 'wheel.prize', 'syncedAt', 'createdAt'],
    // SendPulse state and «Надіслати всіх» above the list (moved here from «Попапи, колесо, пошук», admin pass 2026-12-14)
    components: { beforeListTable: ['@/components/admin/NewsletterStatus#NewsletterStatus'] },
  },
  endpoints: [state, syncAll],
  hooks: {
    // A visitor's subscription over REST: limited per IP, and only a site form's source
    beforeChange: [
      ({ data, operation, req }) => {
        if (operation !== 'create' || isAdmin(req.user) || req.payloadAPI === 'local') return data
        if (!rateLimit(`subscribe:${ipOf(req)}`, 5, 10 * 60_000))
          throw new APIError('Забагато спроб. Спробуйте за кілька хвилин.', 429, null, true)
        return {
          ...data,
          source: PUBLIC_SOURCES.includes(String(data.source)) ? data.source : 'footer',
        }
      },
    ],
    // A new subscriber goes to SendPulse at once (never blocks the visitor)
    afterChange: [
      ({ doc, operation, req }) => {
        if (operation !== 'create') return doc
        void addContacts(req.payload, [
          { email: doc.email, name: doc.name, phone: doc.phone, source: doc.source },
        ])
          .then(async (sent) => {
            if (sent)
              await req.payload.update({
                collection: 'subscribers',
                id: doc.id,
                data: { syncedAt: new Date().toISOString(), syncError: '' },
                overrideAccess: true,
              })
          })
          .catch((e) =>
            req.payload
              .update({
                collection: 'subscribers',
                id: doc.id,
                data: { syncError: String(e.message).slice(0, 200) },
                overrideAccess: true,
              })
              .catch(() => {}),
          )
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'email',
      type: 'email',
      label: 'Електронна пошта',
      required: true,
      unique: true,
      index: true,
    },
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', label: 'Ім’я', admin: { width: '50%' } },
        { name: 'phone', type: 'text', label: 'Телефон', admin: { width: '50%' } },
      ],
    },
    {
      name: 'source',
      type: 'select',
      label: 'Звідки',
      defaultValue: 'footer',
      options: [
        { value: 'footer', label: 'Підвал сайту' },
        { value: 'popup', label: 'Попап −10%' },
        { value: 'wheel', label: 'Колесо' },
        { value: 'quiz', label: 'Квіз «Підбір»' },
        { value: 'coming-soon', label: 'Скоро відкриття' },
        { value: 'checkout', label: 'Оформлення замовлення' },
        { value: 'admin', label: 'Додано вручну' },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'syncedAt',
          type: 'date',
          label: 'У SendPulse з',
          access: adminOnlyWrite,
          admin: { width: '50%', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'syncError',
          type: 'text',
          label: 'Помилка SendPulse',
          access: adminOnlyWrite,
          admin: { width: '50%', readOnly: true },
        },
      ],
    },
    // The wheel (POST /next/spin): one spin per address — the result is kept, a second spin returns it
    {
      name: 'wheel',
      type: 'group',
      label: 'Колесо фортуни',
      access: adminOnlyWrite,
      admin: {
        condition: (data) => !!data?.wheel?.spunAt,
        description: 'Крутив один раз; повторна спроба покаже той самий виграш.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'spunAt',
              type: 'date',
              label: 'Крутив',
              admin: { width: '34%', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
            },
            {
              name: 'prize',
              type: 'text',
              label: 'Виграш',
              admin: { width: '33%', readOnly: true },
            },
            {
              name: 'code',
              type: 'text',
              label: 'Особистий код',
              admin: { width: '33%', readOnly: true },
            },
          ],
        },
        { name: 'segment', type: 'number', admin: { hidden: true } },
      ],
    },
  ],
}
