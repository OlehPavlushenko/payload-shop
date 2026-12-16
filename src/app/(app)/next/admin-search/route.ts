// GET /next/admin-search — the admin's quick search (Ctrl+K, components/admin/CommandPalette), staff only:
//   no `q`  → { links: { sections, actions } } the places and «create» actions this role may open (lib/admin/search
//             searchLinks: the menu by job, without switched-off features);
//   ?q=…    → { orders, products, customers } up to 5 of each this role may see (lib/admin/search.server).
// Same shape as the shop's endpoints: role check, input read once, lib call, Response.json; errors via lib/api.server
// fail. Uses the Payload Local API (auth from the admin's cookie), access/roles, lib/features.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload, type PayloadRequest } from 'payload'

import { JOBS, can, isStaff, type Job } from '@/access/roles'
import { fail } from '@/lib/api.server'
import { searchLinks } from '@/lib/admin/search'
import { adminSearch } from '@/lib/admin/search.server'
import { featureList } from '@/lib/features'

const headers = { 'Cache-Control': 'no-store' }

export async function GET(req: NextRequest): Promise<Response> {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload
    .auth({ req: req as unknown as PayloadRequest, headers: req.headers })
    .catch(() => ({ user: null }))
  if (!user) return fail('Увійдіть в адмінку', 401)
  if (!isStaff(user)) return fail('Немає доступу до адмінки', 403)

  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 80)
  if (!q) {
    const jobs = (Object.keys(JOBS) as Job[]).filter((j) => can(user, j))
    const off = featureList()
      .filter((f) => !f.on)
      .map((f) => f.key)
    return Response.json({ links: searchLinks(jobs, off) }, { headers })
  }
  try {
    return Response.json(await adminSearch(payload, user, q), { headers })
  } catch (err) {
    payload.logger.error({ err, q: q.length }, 'admin search failed')
    return fail('Пошук не вдався — спробуйте ще раз', 500)
  }
}
