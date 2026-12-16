// Endpoint of «Зауваження» (collections/Remarks): GET /api/remarks/:id/shot — the remark's screenshot as a JPEG
// picture, for the team (the admin card, the layer). Job «remarks». Uses access/roles.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'

export const remarkEndpoints: Endpoint[] = [
  {
    // The screenshot as a picture, for the team (the admin card, the layer)
    path: '/:id/shot',
    method: 'get',
    handler: async (req) => {
      if (!can(req.user, 'remarks'))
        return Response.json({ error: 'Немає доступу' }, { status: 403 })
      const id = Number(req.routeParams?.id)
      const doc = Number.isInteger(id)
        ? await req.payload
            .findByID({
              collection: 'remarks',
              id,
              depth: 0,
              overrideAccess: true,
              select: { shot: true },
            })
            .catch(() => null)
        : null
      const shot = typeof doc?.shot === 'string' ? doc.shot : ''
      if (!shot.startsWith('data:image/jpeg;base64,'))
        return new Response('Немає знімка', { status: 404 })
      return new Response(Buffer.from(shot.slice(shot.indexOf(',') + 1), 'base64'), {
        headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' },
      })
    },
  },
]
