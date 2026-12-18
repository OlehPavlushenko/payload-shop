// Endpoints of «Штучний інтелект» (globals/AiSettings) under /api/globals/ai-settings: GET /status (why the AI buttons
// are off, lib/ai.server aiBlocked; content / reviews staff), GET /spend (owner, lib/ai.server aiSpend), POST /test (owner, a one-line call with the chosen model); the writers for search for content editors
// (lib/ai/writers.server, components/admin/AiWriters): POST /faq, /intro, /article, /description, and /review-reply
// for whoever answers reviews. Each answers { ok: true, ... } or { ok: false, message }. Uses access/roles.
import type { Endpoint, PayloadRequest } from 'payload'

import { can } from '@/access/roles'

const owner =
  (
    fn: (req: PayloadRequest) => Promise<object>,
    job: 'owner' | 'content' | 'reviews' = 'owner',
  ): Endpoint['handler'] =>
  async (req) => {
    if (!can(req.user, job))
      return Response.json(
        { ok: false, message: job === 'owner' ? 'Лише для власника' : 'Немає доступу' },
        { status: 403 },
      )
    try {
      return Response.json({ ok: true, ...(await fn(req)) })
    } catch (e) {
      return Response.json({ ok: false, message: (e as Error).message }, { status: 400 })
    }
  }

const body = async (req: PayloadRequest) =>
  ((await req.json?.().catch(() => ({}))) ?? {}) as Record<string, unknown>
const idOf = (v: unknown) => {
  const n = Number(v)
  if (!Number.isInteger(n) || n <= 0) throw new Error('Спершу збережіть сторінку')
  return n
}

export const aiSettingsEndpoints: Endpoint[] = [
  // The writers for search (lib/ai/writers.server), for whoever edits content
  {
    path: '/faq',
    method: 'post',
    handler: owner(async (req) => {
      const b = await body(req)
      const collection = b.collection === 'categories' ? 'categories' : 'products'
      return {
        items: await (
          await import('@/lib/ai/writers.server')
        ).suggestFaq(req, collection, idOf(b.id)),
      }
    }, 'content'),
  },
  {
    path: '/intro',
    method: 'post',
    handler: owner(
      async (req) => ({
        text: await (
          await import('@/lib/ai/writers.server')
        ).writeIntro(req, idOf((await body(req)).id)),
      }),
      'content',
    ),
  },
  {
    path: '/article',
    method: 'post',
    handler: owner(async (req) => {
      const b = await body(req)
      const topic = String(b.topic ?? '')
        .trim()
        .slice(0, 300)
      if (topic.length < 5) throw new Error('Напишіть тему або питання читача')
      return (await import('@/lib/ai/writers.server')).writeArticle(req, idOf(b.id), topic)
    }, 'content'),
  },
  {
    path: '/description',
    method: 'post',
    handler: owner(async (req) => {
      await (
        await import('@/lib/ai/writers.server')
      ).writeProductDescription(req, idOf((await body(req)).id))
      return {}
    }, 'content'),
  },
  {
    path: '/review-reply',
    method: 'post',
    handler: owner(
      async (req) => ({
        text: await (
          await import('@/lib/ai/writers.server')
        ).writeReviewReply(req, idOf((await body(req)).id)),
      }),
      'reviews',
    ),
  },
  // Whether the writers can work now (the buttons are greyed out with the reason) — for whoever sees them
  {
    path: '/status',
    method: 'get',
    handler: async (req) => {
      if (!can(req.user, 'content') && !can(req.user, 'reviews'))
        return Response.json({ ok: false, message: 'Немає доступу' }, { status: 403 })
      const { aiBlocked } = await import('@/lib/ai.server')
      return Response.json({ ok: true, blocked: await aiBlocked(req.payload) })
    },
  },
  {
    path: '/spend',
    method: 'get',
    handler: owner(async (req) => (await import('@/lib/ai.server')).aiSpend(req.payload)),
  },
  {
    path: '/test',
    method: 'post',
    handler: owner(async (req) => {
      const { askAI } = await import('@/lib/ai.server')
      const r = await askAI(req.payload, {
        task: 'test',
        system:
          'Ти помічник українського інтернет-магазину. Відповідай українською, одним коротким реченням.',
        prompt: 'Привітайся з власником магазину і скажи, що звʼязок працює.',
        maxTokens: 400,
        userId: Number(req.user?.id) || null,
      })
      if (!r.ok) throw new Error(r.reason)
      return { text: r.text, model: r.model, usd: r.usd }
    }),
  },
]
