// Endpoints of «План блогу» (collections/BlogTopics) under /api/blog-topics, for whoever edits content:
//   POST /propose   → { added } — Claude adds new ideas (lib/blog/plan.server proposeTopics)
//   POST /:id/write → { post } — writes the draft for this topic now, with its cover (writeTopic; up to a minute)
// Uses lib/api.server, access/roles.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail, routeId } from '@/lib/api.server'

export const blogTopicEndpoints: Endpoint[] = [
  {
    path: '/propose',
    method: 'post',
    handler: async (req) => {
      if (!can(req.user, 'content')) return fail('Немає доступу', 403)
      const { proposeTopics } = await import('@/lib/blog/plan.server')
      const r = await proposeTopics(req)
      return r.ok ? Response.json(r) : fail(r.message)
    },
  },
  {
    path: '/:id/write',
    method: 'post',
    handler: async (req) => {
      if (!can(req.user, 'content')) return fail('Немає доступу', 403)
      const id = routeId(req)
      if (!id) return fail('Тему не знайдено', 404)
      const { writeTopic } = await import('@/lib/blog/plan.server')
      const r = await writeTopic(req, id)
      // It works again: the page stops telling about the last failed morning
      if (r.ok)
        await req.payload.updateGlobal({
          slug: 'blog-plan',
          overrideAccess: true,
          data: { lastError: null },
        })
      return r.ok ? Response.json(r) : fail(r.message)
    },
  },
]
