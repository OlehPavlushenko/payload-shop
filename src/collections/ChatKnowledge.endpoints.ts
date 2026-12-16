// Endpoint of «База знань» (collections/ChatKnowledge): POST /api/chat-knowledge/try { question, product? } — a test
// answer of the assistant that is not sent to anybody (lib/chat/ai.server tryAssistant). Job «orders». Uses
// access/roles, lib/api.server.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail } from '@/lib/api.server'

export const tryIt: Endpoint = {
  path: '/try',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return fail('Немає доступу', 403)
    const b = ((await req.json?.().catch(() => ({}))) ?? {}) as {
      question?: unknown
      product?: unknown
    }
    const question = String(b.question ?? '')
      .trim()
      .slice(0, 1000)
    if (question.length < 2) return fail('Напишіть питання', 400)
    const { tryAssistant } = await import('@/lib/chat/ai.server')
    const r = await tryAssistant(
      req.payload,
      question,
      Number(b.product) || null,
      Number(req.user?.id) || null,
    )
    return Response.json({ ok: true, ...r })
  },
}
