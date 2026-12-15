// POST /next/wayforpay: the buyer's browser coming back from WayForPay (a form post with the payment's answer).
// The answer is checked and applied (lib/checkout/settle.server), then the buyer goes to the order's thank-you
// page (303), which shows paid / waiting / declined from the database — a forged post changes nothing.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { originOf } from '@/lib/checkout/origin'
import { thankYouPath } from '@/lib/checkout/placeOrder.server'
import { settle } from '@/lib/checkout/settle.server'
import { logError } from '@/lib/log.server'

export async function POST(req: NextRequest): Promise<Response> {
  const origin = originOf(req)
  const data: Record<string, string> = {}
  try {
    const form = await req.formData()
    form.forEach((v, k) => {
      if (typeof v === 'string') data[k] = v
    })
  } catch {
    // not a form
  }
  try {
    const payload = await getPayload({ config: configPromise })
    const { order, status } = await settle(payload, data)
    // An unsigned answer gets no order link (its token must not leak to whoever knows a number)
    return Response.redirect(
      order && status !== 'invalid' ? `${origin}${thankYouPath(order)}` : `${origin}/`,
      303,
    )
  } catch (e) {
    logError('wayforpay return', e)
    return Response.redirect(`${origin}/`, 303)
  }
}
