// Endpoints of «Експерименти» (collections/AbTests): GET /api/ab-tests/sections?page=|category= — the page's /
// landing's sections for the picker (components/admin/AbSections, lib/admin/sections.server); POST
// /api/ab-tests/:id/manage — start / pause / finish / apply (lib/ab.server manageEndpoint). Uses access/roles.
import type { Endpoint } from 'payload'

export const abTestEndpoints: Endpoint[] = [
  {
    // The page's / landing's sections for the picker (components/admin/AbSections)
    path: '/sections',
    method: 'get',
    handler: async (req) => {
      const { can } = await import('@/access/roles')
      if (!can(req.user, 'analytics')) return Response.json({ ok: false }, { status: 403 })
      const page = Number(req.searchParams.get('page'))
      const category = Number(req.searchParams.get('category'))
      const owner =
        Number.isInteger(page) && page > 0
          ? { collection: 'pages' as const, id: page }
          : Number.isInteger(category) && category > 0
            ? { collection: 'categories' as const, id: category }
            : null
      if (!owner) return Response.json({ ok: true, sections: [] })
      const { sectionsOf } = await import('@/lib/admin/sections.server')
      const sections = await sectionsOf(req.payload, owner).catch(() => [])
      return Response.json({ ok: true, sections })
    },
  },
  {
    path: '/:id/manage',
    method: 'post',
    handler: async (req) => (await import('@/lib/ab.server')).manageEndpoint(req),
  },
]
