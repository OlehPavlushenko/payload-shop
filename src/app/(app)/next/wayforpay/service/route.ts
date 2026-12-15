// POST /next/wayforpay/service: WayForPay's server notification about a payment (JSON, sometimes sent as text).
// Checked and applied like the browser's return (lib/checkout/settle.server); WayForPay gets the signed
// «accept» reply, else it keeps retrying. A bad signature → 403. (Locally WayForPay can't reach this URL; the
// browser's return settles the payment then.)
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { settle } from '@/lib/checkout/settle.server'
import { acceptReply } from '@/lib/checkout/wayforpay.server'
import { logError } from '@/lib/log.server'

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const data = JSON.parse(await req.text()) as Record<string, string>
    const payload = await getPayload({ config: configPromise })
    const { status } = await settle(payload, data)
    if (status === 'invalid') return Response.json({ error: 'invalid' }, { status: 403 })
    return Response.json(acceptReply(String(data.orderReference)))
  } catch (e) {
    logError('wayforpay service', e)
    return Response.json({ error: 'bad request' }, { status: 400 })
  }
}
