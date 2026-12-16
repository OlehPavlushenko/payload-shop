// Endpoint of «Пошукові системи й ШІ» (globals/SearchEngines): GET /api/globals/search-engines/status — the status
// panel's data (components/admin/SearchStatus): the site address, IndexNow on / off, whether the store is closed.
// Content editors. Uses access/roles, lib/indexNow.server.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { indexNowLive } from '@/lib/indexNow.server'

export const searchEngineEndpoints: Endpoint[] = [
  {
    path: '/status',
    method: 'get',
    handler: async (req) => {
      if (!can(req.user, 'content')) return Response.json({ ok: false }, { status: 403 })
      const access = (await req.payload
        .findGlobal({ slug: 'store-access', depth: 0, overrideAccess: true })
        .catch(() => null)) as { closed?: boolean } | null
      return Response.json({
        ok: true,
        site: process.env.NEXT_PUBLIC_SERVER_URL ?? '',
        indexNow: indexNowLive(),
        closed: Boolean(access?.closed),
      })
    },
  },
]
