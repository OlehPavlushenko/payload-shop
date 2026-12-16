// Endpoints of «Категорії» (collections/Categories): for the «Категорії й бренди» page (components/admin/CategoryTree)
// POST /api/categories/tree/order { parent, ids } — order by drag (lib/categories/tree.server saveOrder) and POST
// /api/categories/tree/sync-menu — the header menu after the tree (syncMenu); for the «Категорії маркетплейсів»
// picker GET /api/categories/google-taxonomy?q= | ?id= (lib/feeds/googleTaxonomy.server). Job «content». Uses
// access/roles, lib/api.server.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail, jsonBody } from '@/lib/api.server'
import { saveOrder, syncMenu } from '@/lib/categories/tree.server'
import { searchTaxonomy, taxonomyPath } from '@/lib/feeds/googleTaxonomy.server'

export const categoryEndpoints: Endpoint[] = [
  {
    path: '/tree/order',
    method: 'post',
    handler: async (req) => {
      if (!can(req.user, 'content')) return fail('Лише для контент-менеджера чи власника', 403)
      const b = await jsonBody<{ parent: number | null; ids: number[] }>(req)
      const ids = Array.isArray(b.ids)
        ? b.ids
            .map(Number)
            .filter((n) => Number.isInteger(n) && n > 0)
            .slice(0, 500)
        : []
      const parent = b.parent == null ? null : Number(b.parent)
      try {
        return Response.json({ ok: true, ...(await saveOrder(req.payload, parent, ids)) })
      } catch (e) {
        return fail((e as Error).message)
      }
    },
  },
  {
    path: '/tree/sync-menu',
    method: 'post',
    handler: async (req) => {
      if (!can(req.user, 'content')) return fail('Лише для контент-менеджера чи власника', 403)
      return Response.json({ ok: true, ...(await syncMenu(req.payload)) })
    },
  },
  {
    // The Google category picker: ?q=words (or an id) → matches; ?id=N → that entry's path
    path: '/google-taxonomy',
    method: 'get',
    handler: async (req) => {
      if (!can(req.user, 'content')) return fail('Лише для контент-менеджера чи власника', 403)
      const url = new URL(req.url ?? '', 'http://x')
      const id = Number(url.searchParams.get('id'))
      if (id) return Response.json({ path: taxonomyPath(id) })
      return Response.json({
        results: searchTaxonomy((url.searchParams.get('q') ?? '').slice(0, 80)),
      })
    },
  },
]
