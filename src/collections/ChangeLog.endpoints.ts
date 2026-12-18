// Endpoint of «Історія змін» (collections/ChangeLog): POST /api/change-log/:id/revert — «Повернути як було» on a
// product's history row (lib/changeLogRevert.server). Job «content» (who edits products). Uses access/roles, lib/api.server.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail, routeId } from '@/lib/api.server'

export const changeLogEndpoints: Endpoint[] = [
  {
    path: '/:id/revert',
    method: 'post',
    handler: async (req) => {
      if (!can(req.user, 'content')) return fail('Немає доступу', 403)
      const id = routeId(req)
      if (!id) return fail('Немає запису')
      const { revertChange } = await import('@/lib/changeLogRevert.server')
      const r = await revertChange(req, id)
      return r.ok ? Response.json(r) : fail(r.message, r.status)
    },
  },
]
