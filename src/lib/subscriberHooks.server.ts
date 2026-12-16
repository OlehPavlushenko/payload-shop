// Hooks of «Підписники» (collections/Subscribers):
// - limitPublicSubscribe: a visitor's subscription over REST is limited per IP (5 in 10 minutes) and may only carry a
//   site form's source (else «footer»); admins and server code (Local API) pass as they are;
// - sendNewSubscriber: a new subscriber goes to SendPulse at once without blocking the visitor; syncedAt / syncError
//   record how it went.
// Uses access/roles, lib/http.server, lib/sendpulse.server.
import { APIError, type CollectionAfterChangeHook, type CollectionBeforeChangeHook } from 'payload'

import { can } from '@/access/roles'
import { ipOf, rateLimit } from '@/lib/http.server'
import { addContacts } from '@/lib/sendpulse.server'
import type { Subscriber } from '@/payload-types'

// The sources a site form may send (wheel / checkout come from the server, «admin» from the admin)
const PUBLIC_SOURCES = ['footer', 'popup', 'quiz', 'coming-soon']

export const limitPublicSubscribe: CollectionBeforeChangeHook<Subscriber> = ({
  data,
  operation,
  req,
}) => {
  // Admins: the collection's isAdmin (Subscribers.endpoints)
  if (operation !== 'create' || can(req.user, 'orders') || req.payloadAPI === 'local') return data
  if (!rateLimit(`subscribe:${ipOf(req)}`, 5, 10 * 60_000))
    throw new APIError('Забагато спроб. Спробуйте за кілька хвилин.', 429, null, true)
  return {
    ...data,
    source: PUBLIC_SOURCES.includes(String(data.source)) ? data.source : 'footer',
  }
}

export const sendNewSubscriber: CollectionAfterChangeHook<Subscriber> = ({
  doc,
  operation,
  req,
}) => {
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
}
