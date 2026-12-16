// Endpoints of «Підписники» (collections/Subscribers): GET /api/subscribers/newsletter — the SendPulse state; POST
// /api/subscribers/newsletter/sync — send every subscriber not yet there (components/admin/NewsletterStatus). Admins
// only (isAdmin, also used by the collection's access). Uses access/roles, lib/api.server, lib/sendpulse.server.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail } from '@/lib/api.server'
import { addContacts, newsletterState, sendpulseConfigured } from '@/lib/sendpulse.server'

// Buyers' contacts: the orders job (owner, manager)
export const isAdmin = (u: unknown) => can(u, 'orders')

// GET /api/subscribers/newsletter — SendPulse: connected?, the book, how many contacts (admins)
export const state: Endpoint = {
  path: '/newsletter',
  method: 'get',
  handler: async (req) =>
    isAdmin(req.user)
      ? Response.json(await newsletterState(req.payload))
      : Response.json({}, { status: 403 }),
}

// POST /api/subscribers/newsletter/sync — every subscriber not yet in SendPulse is sent there (admins)
export const syncAll: Endpoint = {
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
    if (!sendpulseConfigured()) return fail('Спершу додайте ключі SendPulse', 400)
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
