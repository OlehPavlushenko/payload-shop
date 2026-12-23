// The manager's alerts in Telegram (server only; ported from bioharmony/api/services/notify.js): «Передзвоніть
// мені», a declined card and (if switched on) every new order reach the connected chats at once — the buyer, phone,
// city, items, sum and buttons to the admin page and the buyer's resume link. TELEGRAM_BOT_TOKEN is a bot from
// @BotFather; a manager connects themselves: the admin shows t.me/<bot>?start=<code>, they press Start, and
// linkTelegram(code) finds that message (getUpdates; no webhook) and keeps the chat in the CheckoutSettings global
// (notify.telegram). Which events are sent: notify.events. Failures are logged, never thrown at the buyer.
// Buyers subscribe to their own order through the same bot: lib/buyerTelegram.server.
// OUTBOUND_OFF=1 (the smoke tests' server) blocks every outside call of the shop — Telegram here, e-mails, SendPulse,
// Checkbox, Turnstile — and only logs what would have gone; without the flag nothing changes.
import { randomBytes } from 'node:crypto'
import type { Payload } from 'payload'

import { can } from '@/access/roles'
import { guestMode } from './guest'
import { esc } from './html'

/** True when nothing may leave the machine (OUTBOUND_OFF=1: the smoke tests' server; the guest copy, lib/guest). */
export const outboundOff = () => process.env.OUTBOUND_OFF === '1' || guestMode()
/** Logs a blocked outside call, so a test run shows what would have been sent. */
export const logBlocked = (what: string) => console.info(`[OUTBOUND_OFF] blocked: ${what}`)

export const BOT = () => process.env.TELEGRAM_BOT_TOKEN ?? ''
/** What the Bot API methods used here return: getMe (username), sendMessage (message_id), getUpdates (a list). */
export type TgUpdate = {
  update_id: number
  message?: {
    date?: number
    text?: string
    message_id?: number
    chat: { id: number; first_name?: string; last_name?: string; username?: string; title?: string }
    reply_to_message?: { message_id: number }
  }
}
type TgResult = { username?: string; message_id?: number }
type TgAnswer<R> = {
  ok: boolean
  result?: R
  description?: string
  /** Too many messages (429): when to try again, in seconds. */
  parameters?: { retry_after?: number }
}
export const tg = async <R = TgResult>(method: string, body: object = {}): Promise<TgAnswer<R>> => {
  if (outboundOff()) {
    logBlocked(`telegram ${method}`)
    return { ok: false, description: 'OUTBOUND_OFF' }
  }
  const r = await fetch(`https://api.telegram.org/bot${BOT()}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
    // A hung call must not hold what waits for it (the chat's cards go one after another)
    signal: AbortSignal.timeout(10_000),
  })
  return (await r.json()) as TgAnswer<R>
}

/** A connected chat; user = the staff account that connected it from its profile (none: connected by the owner). */
export type Chat = { id: number; name: string; user?: number }
export type NotifyEvent = 'callback' | 'cardDeclined' | 'newOrder' | 'lowStock'
/** The chats that may still get buyers' data: one connected from a profile goes silent once that account is deleted
 * or no longer works with orders (and leaves the list at its next save). */
export async function allowedChats(payload: Payload, list: unknown): Promise<Chat[]> {
  const chats = (Array.isArray(list) ? list : []) as Chat[]
  const ids = [...new Set(chats.flatMap((c) => (c.user ? [c.user] : [])))]
  if (!ids.length) return chats
  const { docs } = await payload.find({
    collection: 'users',
    where: { id: { in: ids } },
    limit: ids.length,
    depth: 0,
    overrideAccess: true,
    select: { roles: true },
  })
  const ok = new Set(docs.filter((u) => can(u, 'orders')).map((u) => u.id))
  return chats.filter((c) => !c.user || ok.has(c.user))
}

async function settings(payload: Payload) {
  const s = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  const n = s.notify ?? {}
  return {
    chats: await allowedChats(payload, n.telegram),
    events: {
      callback: n.callback !== false,
      cardDeclined: n.cardDeclined !== false,
      newOrder: !!n.newOrder,
      lowStock: n.lowStock !== false,
    },
  }
}

async function saveChats(payload: Payload, chats: Chat[]) {
  const s = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  await payload.updateGlobal({
    slug: 'checkout-settings',
    overrideAccess: true,
    data: { notify: { ...s.notify, telegram: chats } },
    context: { disableRevalidate: true, notifyLists: true },
  })
}

/** What the admin shows: the bot's name (null = no token), the connected chats, the events. */
export async function notifyState(payload: Payload) {
  const s = await settings(payload)
  const bot = BOT() ? ((await tg('getMe').catch(() => null))?.result?.username ?? null) : null
  return { bot, hasToken: !!BOT(), chats: s.chats, events: s.events }
}

/** The link a manager opens to connect: t.me/<bot>?start=<code>. */
export async function telegramLink() {
  const bot = BOT() ? (await tg('getMe')).result?.username : null
  if (!bot) throw new Error('Telegram-бот ще не налаштований — передайте токен бота розробнику')
  const code = randomBytes(12).toString('hex')
  return { url: `https://t.me/${bot}?start=${code}`, code }
}

/** After Start: the chat that sent «/start <code>» is kept; null until they press it. */
export async function linkTelegram(
  payload: Payload,
  code: string,
  user?: number,
): Promise<Chat | null> {
  if (!BOT() || !/^[a-z0-9]{8,32}$/i.test(code)) return null
  const r = await tg<TgUpdate[]>('getUpdates', { allowed_updates: ['message'], timeout: 0 })
  // Buyers' «Start» in the same batch are linked first, then the old updates are let go
  await (await import('./buyerTelegram.server')).linkBuyers(payload, r.result ?? []).catch(() => {})
  void forgetOldUpdates(r.result ?? [])
  const u = (r.result ?? []).find((x) => x.message?.text === `/start ${code}`)
  if (!u?.message) return null
  const chat = u.message.chat
  const who: Chat = {
    id: chat.id,
    name:
      [chat.first_name, chat.last_name].filter(Boolean).join(' ') ||
      chat.title ||
      chat.username ||
      String(chat.id),
    ...(user ? { user } : {}),
  }
  const s = await settings(payload)
  // The same chat again (e.g. now from the manager's own profile) replaces the old record
  await saveChats(payload, [...s.chats.filter((c) => c.id !== who.id), who])
  await tg('sendMessage', {
    chat_id: who.id,
    text: '✅ Готово: сюди приходитимуть «Передзвоніть мені», невдалі оплати й замовлення магазину.',
  })
  return who
}

/** Lets Telegram forget the updates older than 10 minutes (a newer «Start» may still wait to be picked up by a
 * manager's or a buyer's link; confirming an offset drops everything before it, so the fresh ones stay). */
export async function forgetOldUpdates(
  updates: { update_id: number; message?: { date?: number } }[],
) {
  const old = updates.filter((u) => (u.message?.date ?? 0) * 1000 < Date.now() - 10 * 60_000)
  if (old.length)
    await tg('getUpdates', { offset: Math.max(...old.map((u) => u.update_id)) + 1, timeout: 0 })
}

/** Removes a chat; with user, only that account's own chat. */
export async function unlinkTelegram(payload: Payload, id: number, user?: number) {
  const s = await settings(payload)
  await saveChats(
    payload,
    s.chats.filter((c) => c.id !== id || (user !== undefined && c.user !== user)),
  )
}

/** A staff member's own chats and the bot (their profile's «Мій Telegram»). */
export async function myTelegram(payload: Payload, user: number) {
  const s = await settings(payload)
  const bot = BOT() ? ((await tg('getMe').catch(() => null))?.result?.username ?? null) : null
  return { bot, hasToken: !!BOT(), chats: s.chats.filter((c) => c.user === user) }
}

/** A test message to one account's own chats. */
export async function testMyTelegram(payload: Payload, user: number) {
  const s = await settings(payload)
  const mine = s.chats.filter((c) => c.user === user)
  if (!mine.length) throw new Error('Telegram ще не підключено')
  await Promise.all(
    mine.map((c) =>
      tg('sendMessage', { chat_id: c.id, text: '🔔 Тест: сповіщення магазину приходять сюди.' }),
    ),
  )
}

export type Alert = {
  title: string
  lines: [string, string | number | null | undefined][]
  buttons?: [string, string][]
  copy?: [string, string]
}

/** Sends an alert for an event to every connected chat (if that event is on). Never throws. */
export async function notify(payload: Payload, event: NotifyEvent | null, a: Alert) {
  try {
    if (!BOT()) return
    const s = await settings(payload)
    if (event && !s.events[event]) return
    const text = [
      `<b>${esc(a.title)}</b>`,
      '',
      ...a.lines
        .filter(([, v]) => v != null && v !== '')
        .map(([k, v]) => `${esc(k)}: <b>${esc(v)}</b>`),
      ...(a.copy ? ['', `${esc(a.copy[0])}:`, `<code>${esc(a.copy[1])}</code>`] : []),
    ].join('\n')
    // Telegram refuses buttons with localhost links
    const buttons = (a.buttons ?? []).filter(
      ([, url]) => /^https:\/\//.test(url) && !/localhost|127\.0\.0\.1/.test(url),
    )
    await Promise.all(
      s.chats.map((c) =>
        tg('sendMessage', {
          chat_id: c.id,
          text,
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true },
          ...(buttons.length
            ? { reply_markup: { inline_keyboard: [buttons.map(([t, url]) => ({ text: t, url }))] } }
            : {}),
        }),
      ),
    )
  } catch (e) {
    payload.logger.error(`notify: ${(e as Error).message}`)
  }
}
