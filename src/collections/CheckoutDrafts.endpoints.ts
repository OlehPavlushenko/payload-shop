// Endpoint of «Незавершені оформлення» (collections/CheckoutDrafts): POST /api/checkout-drafts/:id/handle — the
// manager marks a draft handled (with an outcome) or logs a call's result (/admin/recovery). Holds OUTCOMES (the
// outcome options; the collection's «Результат» field and components/admin/Recovery read them through
// collections/CheckoutDrafts). Uses access/roles, lib/api.server, lib/checkout/contactLog.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail, routeId } from '@/lib/api.server'
import { asLog, closes, readContact } from '@/lib/checkout/contactLog'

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
export const handle: Endpoint = {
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
    if (!id) return fail('Чернетку не знайдено', 404)
    const contact = b.contact ? readContact(b.contact) : null
    if (b.contact) {
      if (!contact) return fail('Оберіть результат розмови', 400)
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
