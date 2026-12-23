// POST /next/guest — «Увійти як гість» on the admin login page of the guest copy (lib/guest): sets the guest cookie and
// opens the admin. 404 on a normal shop. Uses lib/guest only.
import { guestCookie, guestMode } from '@/lib/guest'

export const dynamic = 'force-dynamic'

export async function POST(): Promise<Response> {
  if (!guestMode()) return new Response(null, { status: 404 })
  return new Response(null, {
    status: 303,
    headers: { Location: '/admin', 'Set-Cookie': guestCookie() },
  })
}
