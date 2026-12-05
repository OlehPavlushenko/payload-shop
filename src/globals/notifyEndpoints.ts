// Admin endpoints of the CheckoutSettings global for the Telegram alerts (components/admin/NotifySettings),
// admins only, under /api/globals/checkout-settings/notify…:
//   GET  /notify           → { bot, hasToken, chats, events }
//   POST /notify/link      → { url, code }: the bot link a manager opens and presses Start
//   POST /notify/check     { code } → { chat | null }: connected yet?
//   POST /notify/unlink    { id }
//   POST /notify/test      → a test message to every chat
// and for every staff member's own Telegram (their profile, components/admin/NotifySettings MyTelegram):
//   GET /notify/mine, POST /notify/mine/link | check { code } | unlink { id } (own chat only) | test
// Uses lib/notify.server.
import type { Endpoint, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import { linkTelegram, myTelegram, notify, notifyState, telegramLink, testMyTelegram, unlinkTelegram } from '@/lib/notify.server'

const body = async (req: PayloadRequest) => ((await req.json?.().catch(() => ({}))) ?? {}) as Record<string, unknown>
const guard =
  (fn: (req: PayloadRequest) => Promise<unknown>, job: 'owner' | 'staff' = 'owner'): Endpoint['handler'] =>
  async (req) => {
    if (!can(req.user, job)) return Response.json({ ok: false, message: job === 'owner' ? 'Лише для власника' : 'Лише для працівників магазину' }, { status: 403 })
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
  // A staff member's own Telegram, from their profile
  { path: '/notify/mine', method: 'get', handler: guard(async (req) => myTelegram(req.payload, Number(req.user!.id)), 'staff') },
  { path: '/notify/mine/link', method: 'post', handler: guard(async () => telegramLink(), 'staff') },
  { path: '/notify/mine/check', method: 'post', handler: guard(async (req) => ({ chat: await linkTelegram(req.payload, String((await body(req)).code ?? ''), Number(req.user!.id)) }), 'staff') },
  { path: '/notify/mine/unlink', method: 'post', handler: guard(async (req) => unlinkTelegram(req.payload, Number((await body(req)).id), Number(req.user!.id)), 'staff') },
  { path: '/notify/mine/test', method: 'post', handler: guard(async (req) => testMyTelegram(req.payload, Number(req.user!.id)), 'staff') },
  {
    path: '/notify/test',
    method: 'post',
    handler: guard(async (req) => {
      await notify(req.payload, null, { title: '🔔 Тестове сповіщення магазину', lines: [['Усе працює', 'так']] })
      return {}
    }),
  },
]
