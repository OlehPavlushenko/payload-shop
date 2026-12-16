// Endpoint of «Чати» (collections/ChatThreads): POST /api/chat-threads/:id/manage { action: reply | close | reopen |
// seen, text? } — a manager's reply from the admin panel (components/admin/ChatPanel), closing / reopening the thread
// and marking it read. Job «orders». Uses access/roles, lib/api.server, lib/chat.server.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail, routeId } from '@/lib/api.server'

export const manage: Endpoint = {
  path: '/:id/manage',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return Response.json({ ok: false }, { status: 403 })
    const b = ((await req.json?.().catch(() => ({}))) ?? {}) as { action?: string; text?: string }
    const id = routeId(req)
    if (!id) return fail('Чат не знайдено', 404)
    const { managerReply, setStatus } = await import('@/lib/chat.server')
    if (b.action === 'reply') {
      const name = (req.user as { name?: string | null }).name || 'Менеджер'
      const r = await managerReply(req.payload, id, String(b.text ?? ''), name)
      return Response.json(r, { status: r.ok ? 200 : 400 })
    }
    if (b.action === 'close' || b.action === 'reopen') {
      await setStatus(req.payload, id, b.action === 'close' ? 'closed' : 'open')
      return Response.json({ ok: true })
    }
    if (b.action === 'seen') {
      await req.payload.update({
        collection: 'chat-threads',
        id,
        data: { needsReply: false },
        overrideAccess: true,
        context: { chatSkip: true },
      })
      return Response.json({ ok: true })
    }
    return fail('Невідома дія', 400)
  },
}
