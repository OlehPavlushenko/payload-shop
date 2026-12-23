// POST /next/guest — «Увійти як гість» on the admin login page of the guest copy (lib/guest): sets the guest cookie and
// opens the admin; with ?shop («Подивитися магазин») the storefront. 404 on a normal shop. Uses lib/guest only.
import { guestCookie, guestMode } from '@/lib/guest'

export const dynamic = 'force-dynamic'

export async function POST(req: Request): Promise<Response> {
  if (!guestMode()) return new Response(null, { status: 404 })
  const shop = new URL(req.url).searchParams.has('shop')
  return new Response(null, {
    status: 303,
    headers: { Location: shop ? '/' : '/admin', 'Set-Cookie': guestCookie() },
  })
}
