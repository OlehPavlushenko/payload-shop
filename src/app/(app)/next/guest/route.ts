// POST /next/guest — «Увійти як гість» on the admin login page of the guest copy (lib/guest): sets the guest cookie and
// opens the admin; with ?shop («Подивитися магазин») the storefront; ?to= = the page they came for. 404 on a normal shop. Uses lib/guest only.
import { guestCookie, guestMode, guestTarget } from '@/lib/guest'

export const dynamic = 'force-dynamic'

export async function POST(req: Request): Promise<Response> {
  if (!guestMode()) return new Response(null, { status: 404 })
  const q = new URL(req.url).searchParams
  const shop = q.has('shop')
  // The page the visitor came for, when it is on the side they chose
  const to = guestTarget(q.get('to'))
  const asked = to && /^\/admin(\/|$|\?)/.test(to) !== shop ? to : null
  return new Response(null, {
    status: 303,
    headers: { Location: asked ?? (shop ? '/' : '/admin'), 'Set-Cookie': guestCookie() },
  })
}
