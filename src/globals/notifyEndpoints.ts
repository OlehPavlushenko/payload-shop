// Admin endpoints of the CheckoutSettings global for the Telegram alerts (components/admin/NotifySettings),
// admins only, under /api/globals/checkout-settings/notify…:
//   GET  /notify           → { bot, hasToken, chats, events }
//   POST /notify/link      → { url, code }: the bot link a manager opens and presses Start
//   POST /notify/check     { code } → { chat | null }: connected yet?
//   POST /notify/unlink    { id }
//   POST /notify/test      → a test message to every chat
// Uses lib/notify.server.
import type { Endpoint, PayloadRequest } from 'payload'

import { checkRole } from '@/access/utilities'
import { linkTelegram, notify, notifyState, telegramLink, unlinkTelegram } from '@/lib/notify.server'

const isAdmin = (req: PayloadRequest) => !!req.user && checkRole(['admin'], req.user as never)
const body = async (req: PayloadRequest) => ((await req.json?.().catch(() => ({}))) ?? {}) as Record<string, unknown>
const guard =
  (fn: (req: PayloadRequest) => Promise<unknown>): Endpoint['handler'] =>
  async (req) => {
    if (!isAdmin(req)) return Response.json({ ok: false, message: 'Лише для адміністраторів' }, { status: 403 })
    try {
      return Response.json({ ok: true, ...((await fn(req)) as object) })
    } catch (e) {
      return Response.json({ ok: false, message: (e as Error).message }, { status: 400 })
    }
  }

export const notifyEndpoints: Endpoint[] = [
  { path: '/notify', method: 'get', handler: guard(async (req) => notifyState(req.payload)) },
  { path: '/notify/link', method: 'post', handler: guard(async () => telegramLink()) },
  { path: '/notify/check', method: 'post', handler: guard(async (req) => ({ chat: await linkTelegram(req.payload, String((await body(req)).code ?? '')) })) },
  { path: '/notify/unlink', method: 'post', handler: guard(async (req) => unlinkTelegram(req.payload, Number((await body(req)).id))) },
  {
    path: '/notify/test',
    method: 'post',
    handler: guard(async (req) => {
      await notify(req.payload, null, { title: '🔔 Тестове сповіщення магазину', lines: [['Усе працює', 'так']] })
      return {}
    }),
  },
]
