// Admin endpoints of the CheckoutSettings global for the Telegram alerts (components/admin/NotifySettings),
// admins only, under /api/globals/checkout-settings/notify…:
//   GET  /notify           → { bot, hasToken, chats, events }
//   POST /notify/link      → { url, code }: the bot link a manager opens and presses Start
//   POST /notify/check     { code } → { chat | null }: connected yet?
//   POST /notify/unlink    { id }
//   POST /notify/test      → a test message to every chat
//   GET  /notify/emails → { list, pending, staff, smtp }; POST /notify/emails/add | remove | test { email }
//        (the managers' e-mail list, lib/managerEmails.server: other addresses confirm by a letter first)
//   GET  /sms, POST /sms/test { phone } → the buyers' SMS provider state, balance, last messages; a test SMS
// and for the own Telegram of those who work with orders (the alerts carry buyers' data) (their profile, components/admin/NotifySettings MyTelegram):
//   GET /notify/mine, POST /notify/mine/link | check { code } | unlink { id } (own chat only) | test
// Uses lib/notify.server, lib/sms.server.
import type { Endpoint, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import {
  addManagerEmail,
  managerEmailsState,
  removeManagerEmail,
  testManagerEmail,
} from '@/lib/managerEmails.server'
import {
  linkTelegram,
  myTelegram,
  notify,
  notifyState,
  telegramLink,
  testMyTelegram,
  unlinkTelegram,
} from '@/lib/notify.server'

const body = async (req: PayloadRequest) =>
  ((await req.json?.().catch(() => ({}))) ?? {}) as Record<string, unknown>
const guard =
  (
    fn: (req: PayloadRequest) => Promise<unknown>,
    job: 'owner' | 'orders' = 'owner',
  ): Endpoint['handler'] =>
  async (req) => {
    if (!can(req.user, job))
      return Response.json(
        {
          ok: false,
          message:
            job === 'owner' ? 'Лише для власника' : 'Лише для тих, хто працює із замовленнями',
        },
        { status: 403 },
      )
    try {
      return Response.json({ ok: true, ...((await fn(req)) as object) })
    } catch (e) {
      return Response.json({ ok: false, message: (e as Error).message }, { status: 400 })
    }
  }

export const notifyEndpoints: Endpoint[] = [
  { path: '/notify', method: 'get', handler: guard(async (req) => notifyState(req.payload)) },
  { path: '/notify/link', method: 'post', handler: guard(async () => telegramLink()) },
  {
    path: '/notify/check',
    method: 'post',
    handler: guard(async (req) => ({
      chat: await linkTelegram(req.payload, String((await body(req)).code ?? '')),
    })),
  },
  {
    path: '/notify/unlink',
    method: 'post',
    handler: guard(async (req) => unlinkTelegram(req.payload, Number((await body(req)).id))),
  },
  // The managers' e-mails for «Нове замовлення» letters
  {
    path: '/notify/emails',
    method: 'get',
    handler: guard(async (req) => managerEmailsState(req.payload)),
  },
  {
    path: '/notify/emails/add',
    method: 'post',
    handler: guard(async (req) => addManagerEmail(req.payload, (await body(req)).email)),
  },
  {
    path: '/notify/emails/remove',
    method: 'post',
    handler: guard(async (req) => removeManagerEmail(req.payload, (await body(req)).email)),
  },
  {
    path: '/notify/emails/test',
    method: 'post',
    handler: guard(async (req) => testManagerEmail(req.payload, (await body(req)).email)),
  },
  // A staff member's own Telegram, from their profile
  {
    path: '/notify/mine',
    method: 'get',
    handler: guard(async (req) => myTelegram(req.payload, Number(req.user!.id)), 'orders'),
  },
  {
    path: '/notify/mine/link',
    method: 'post',
    handler: guard(async () => telegramLink(), 'orders'),
  },
  {
    path: '/notify/mine/check',
    method: 'post',
    handler: guard(
      async (req) => ({
        chat: await linkTelegram(
          req.payload,
          String((await body(req)).code ?? ''),
          Number(req.user!.id),
        ),
      }),
      'orders',
    ),
  },
  {
    path: '/notify/mine/unlink',
    method: 'post',
    handler: guard(
      async (req) =>
        unlinkTelegram(req.payload, Number((await body(req)).id), Number(req.user!.id)),
      'orders',
    ),
  },
  {
    path: '/notify/mine/test',
    method: 'post',
    handler: guard(async (req) => testMyTelegram(req.payload, Number(req.user!.id)), 'orders'),
  },
  {
    path: '/notify/test',
    method: 'post',
    handler: guard(async (req) => {
      await notify(req.payload, null, {
        title: '🔔 Тестове сповіщення магазину',
        lines: [['Усе працює', 'так']],
      })
      return {}
    }),
  },
  // «SMS покупцям» (components/admin/SmsPanel): the provider's state and balance, the last messages, a test SMS
  {
    path: '/sms',
    method: 'get',
    handler: guard(async (req) => {
      const { providerKeySet, providerOf, smsBalance, smsSettings, viberOn } =
        await import('@/lib/sms.server')
      const s = await smsSettings(req.payload)
      const provider = providerOf(s)
      const last = await req.payload.find({
        collection: 'sms-log',
        sort: '-createdAt',
        limit: 8,
        depth: 0,
        overrideAccess: true,
      })
      return {
        provider,
        keySet: providerKeySet(provider),
        balance: await smsBalance(s),
        last: last.docs,
        viber: viberOn(s) ? { sender: s.viberSender!.trim(), only: !!s.viberOnly } : null,
      }
    }),
  },
  {
    path: '/sms/test',
    method: 'post',
    handler: guard(async (req) => {
      const { sendSms } = await import('@/lib/sms.server')
      const b = await body(req)
      const r = await sendSms(req.payload, {
        phone: String(b.phone ?? ''),
        text: 'Тестове SMS від магазину: усе працює.',
        event: 'test',
      })
      if (!r.ok) throw new Error(r.error || 'Не надіслано')
      return { id: r.id }
    }),
  },
]
