// POST /next/wayforpay/demo: «Тестова оплата» — the demo shop's stand-in for WayForPay's card page (only with
// WAYFORPAY_TEST=1 and no real keys, lib/checkout/wayforpay.server demoPayments; else 404). The card form posts
// here: the page shows what is paid and two buttons, «Оплатити (тест)» / «Відмова». The choice becomes a signed
// WayForPay-like answer (demoAnswer) settled exactly like a real one (lib/checkout/settle.server: paid, letters,
// Telegram, SMS, receipt), then the buyer goes to the thank-you page. No money moves. settle checks the sum and
// the order, so only that order's amount can be marked paid.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { esc } from '@/lib/html'
import { originOf } from '@/lib/checkout/origin'
import { thankYouPath } from '@/lib/checkout/placeOrder.server'
import { settle } from '@/lib/checkout/settle.server'
import { demoAnswer, demoPayments } from '@/lib/checkout/wayforpay.server'

const page = (body: string) =>
  new Response(
    `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Тестова оплата</title>
<style>
body{margin:0;background:#f5f4ef;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c2a1d}
main{max-width:440px;margin:40px auto;padding:0 16px}
.card{background:#fff;border:1px solid #e5e2d8;border-radius:16px;padding:24px}
h1{font-size:22px;margin:0 0 4px}.muted{color:#5c685a;font-size:14px;margin:0 0 16px}
.badge{display:inline-block;background:#fff4d6;color:#7a5a00;border-radius:999px;padding:4px 12px;font-size:13px;margin-bottom:14px}
ul{list-style:none;padding:0;margin:0 0 16px;border-top:1px solid #e5e2d8}
li{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #e5e2d8;font-size:15px}
.total{display:flex;justify-content:space-between;font-weight:700;font-size:18px;margin:0 0 20px}
button{display:block;width:100%;min-height:48px;border-radius:999px;font:600 16px system-ui,sans-serif;cursor:pointer;margin-top:10px}
.pay{background:#4a8a42;color:#fff;border:0}.fail{background:#fff;color:#1c2a1d;border:1px solid #e5e2d8}
</style></head><body><main>${body}</main></body></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } },
  )

export async function POST(req: NextRequest): Promise<Response> {
  if (!demoPayments()) return new Response('Not found', { status: 404 })
  const origin = originOf(req)
  const f: Record<string, string[]> = {}
  try {
    const form = await req.formData()
    form.forEach((v, k) => {
      if (typeof v === 'string') (f[k] ??= []).push(v)
    })
  } catch {
    // not a form
  }
  const one = (k: string) => f[k]?.[0] ?? ''
  const ref = one('orderReference')
  const amount = one('amount')
  if (!/^\d+_\d+$/.test(ref) || !/^\d+(\.\d+)?$/.test(amount)) return Response.redirect(`${origin}/`, 303)

  // The buyer chose: settle it like WayForPay's answer, then the thank-you page
  const decision = one('decision')
  if (decision === 'pay' || decision === 'fail') {
    try {
      const payload = await getPayload({ config: configPromise })
      const { order, status } = await settle(payload, demoAnswer(ref, amount, decision === 'pay'))
      return Response.redirect(order && status !== 'invalid' ? `${origin}${thankYouPath(order)}` : `${origin}/`, 303)
    } catch (e) {
      console.error('demo payment:', (e as Error).message)
      return Response.redirect(`${origin}/`, 303)
    }
  }

  // The page: what is paid and the two buttons
  const names = f['productName[]'] ?? []
  const prices = f['productPrice[]'] ?? []
  const counts = f['productCount[]'] ?? []
  const uah = (n: string) => `${Number(n).toLocaleString('uk-UA', { maximumFractionDigits: 2 })} ₴`
  const rows = names.map((n, i) => `<li><span>${esc(n)} × ${esc(counts[i] ?? '1')}</span><b>${esc(uah(String(Number(prices[i] ?? 0) * Number(counts[i] ?? 1))))}</b></li>`).join('')
  const hidden = `<input type="hidden" name="orderReference" value="${esc(ref)}"><input type="hidden" name="amount" value="${esc(amount)}">`
  return page(`<div class="card">
<span class="badge">Демо-магазин · гроші не списуються</span>
<h1>Тестова оплата</h1>
<p class="muted">Замовлення №${esc(ref.split('_')[0])}. Тут на справжньому сайті буде сторінка WayForPay для картки.</p>
<ul>${rows}</ul>
<p class="total"><span>До сплати</span><span>${esc(uah(amount))}</span></p>
<form method="post">${hidden}<button class="pay" name="decision" value="pay">Оплатити (тест)</button></form>
<form method="post">${hidden}<button class="fail" name="decision" value="fail">Відмова банку (тест)</button></form>
</div>`)
}
