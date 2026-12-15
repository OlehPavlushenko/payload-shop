// GET /next/store-access/admin — «Я адміністратор — увійти» on /coming-soon: a signed-in admin (Payload session
// cookie, lib/http.server requireAdmin) gets the `bh-preview` cookie (lib/storeAccess) and goes to the home page;
// anyone else goes to the admin login, which brings them back here. Uses the Payload Local API.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { requireAdmin } from '@/lib/http.server'
import { previewCookie } from '@/lib/storeAccess'
import { getStoreAccess } from '@/lib/storeAccess.server'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest): Promise<Response> {
  const payload = await getPayload({ config: configPromise })
  const admin = await requireAdmin(payload, req)
  if (!admin) {
    return new Response(null, {
      status: 303,
      headers: {
        Location: `/admin/login?redirect=${encodeURIComponent('/next/store-access/admin')}`,
      },
    })
  }
  const s = await getStoreAccess()
  const headers = new Headers({ Location: '/' })
  headers.append('Set-Cookie', await previewCookie(s.version))
  return new Response(null, { status: 303, headers })
}
