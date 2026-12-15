// GET /next/notify/confirm?e=<email>&x=<expiry ms>&s=<hmac> — the link in «Підтвердіть адресу» (lib/managerEmails.server):
// a valid link for an address still waiting moves it into the managers' list; answers with a small Ukrainian page
// (confirmed / expired / not valid). Rate limited per IP. Payload Local API, lib/http.server.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { ipOf, rateLimit } from '@/lib/http.server'
import { esc } from '@/lib/html'
import { confirmManagerEmail } from '@/lib/managerEmails.server'

const page = (title: string, text: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title></head>` +
      `<body style="margin:0;font-family:system-ui,sans-serif;background:#f5f4ef;color:#1c2a1d;display:grid;place-items:center;min-height:100vh">` +
      `<main style="max-width:420px;margin:24px;padding:32px;background:#fff;border:1px solid #e5e2d8;border-radius:16px;text-align:center">` +
      `<h1 style="font-size:22px;margin:0 0 12px">${esc(title)}</h1><p style="margin:0;line-height:1.55;color:#5c685a">${esc(text)}</p></main></body></html>`,
    {
      status,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    },
  )

export async function GET(req: NextRequest): Promise<Response> {
  if (!rateLimit(`notify-confirm:${ipOf(req)}`, 20, 60 * 60 * 1000))
    return page('Забагато спроб', 'Спробуйте трохи пізніше.', 429)
  const sp = req.nextUrl.searchParams
  const payload = await getPayload({ config: configPromise })
  const r = await confirmManagerEmail(
    payload,
    sp.get('e') ?? '',
    sp.get('x') ?? '',
    sp.get('s') ?? '',
  )
  if (r === 'ok')
    return page(
      'Адресу підтверджено',
      'Тепер сюди приходитимуть листи про нові замовлення магазину. Сторінку можна закрити.',
    )
  if (r === 'expired')
    return page(
      'Посилання застаріло',
      'Посилання діє 7 днів. Попросіть власника магазину додати адресу ще раз — прийде новий лист.',
      410,
    )
  return page(
    'Посилання недійсне',
    'Можливо, адресу вже прибрали зі списку. Попросіть власника магазину додати її ще раз.',
    400,
  )
}
