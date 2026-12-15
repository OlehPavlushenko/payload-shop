// GET / PUT /next/wishlist — the logged-in buyer's «Обране» kept in their account (users.wishlist), so it is
// not lost with the browser storage and follows them to other devices. GET → { ok, items }; PUT { items } saves
// the whole list (cleaned: id, slug, title, image; at most 100). 401 when not logged in. The browser side is
// components/Wishlist/WishlistSync. Payload Local API (overrideAccess: the field is closed to direct updates).
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'

import { cleanWishlist } from '@/lib/wishlist'

const noStore = { 'Cache-Control': 'private, no-store' }

async function buyer() {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() }).catch(() => ({ user: null }))
  return { payload, user: user?.collection === 'users' ? user : null }
}

export async function GET(): Promise<Response> {
  const { user } = await buyer()
  if (!user) return Response.json({ ok: false }, { status: 401, headers: noStore })
  return Response.json(
    { ok: true, items: cleanWishlist((user as { wishlist?: unknown }).wishlist) },
    { headers: noStore },
  )
}

export async function PUT(req: Request): Promise<Response> {
  const { payload, user } = await buyer()
  if (!user) return Response.json({ ok: false }, { status: 401, headers: noStore })
  const body = (await req.json().catch(() => null)) as { items?: unknown } | null
  const items = cleanWishlist(body?.items)
  await payload.update({
    collection: 'users',
    id: user.id,
    data: { wishlist: items },
    overrideAccess: true,
    depth: 0,
  })
  return Response.json({ ok: true, items }, { headers: noStore })
}
