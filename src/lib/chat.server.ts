// The site chat on the server (the window: components/Chat; routes: app/(app)/next/chat; admin: collections/ChatThreads
// + components/admin/ChatPanel). A visitor starts a thread with their name and phone or e-mail; every buyer message
// is posted by the bot to the managers' Telegram chats (lib/notify.server chats) — the first as «💬 Новий чат…»,
// the next ones as replies to it. A manager answers by REPLYING to any of those bot messages: the shared getUpdates
// read (lib/buyerTelegram.server linkBuyers → linkChatReplies here; offsets stay as notify.forgetOldUpdates keeps
// them, so a reply may be read again — each one is added once by its «chat:message» key). Managers can also answer
// in the admin (mirrored to Telegram). Bot protection: honeypot, minimum fill time, rate limits per IP and per
// thread, length limits, no links in the first message, bot user agents refused, Cloudflare Turnstile when
// TURNSTILE_SECRET is set. The AI assistant (lib/chat/ai.server) answers when the chat setting «AI-помічник» is on;
// the buyer rates its answers 👍 / 👎 (rateAnswer: a 👎 calls a manager in). Thread messages keep their Telegram
// copies in tg («chat:message,…»), so a manager's «/kb» reply to one saves it to «База знань» (saveFromTelegram).
// The managers' side (admin answers, status, Telegram replies, /kb) is lib/chat/managers.server, re-exported here;
// shared helpers in lib/chat/kit.
// Payload Local API, node:crypto.
// OUTBOUND_OFF=1 (smoke tests): Telegram is blocked inside notify.server tg, Turnstile is skipped.
import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { Payload } from 'payload'

import type { ChatThread } from '@/payload-types'

import { workingNow } from './chatHours'
import { siteUrl } from './checkout/drafts.server'
import { BOT, logBlocked, outboundOff } from './notify.server'
import { esc } from './html'
import { rateLimit } from './http.server'
import { phone380 } from './phone'
import { cleanText, tgKeys, type TgRef } from './chat/kit'
import { postToManagers } from './chat/managers.server'

export type { TgRef } from './chat/kit'
export { linkChatReplies, managerReply, postToManagers, setStatus } from './chat/managers.server'

export type ChatMessage = {
  id?: string | null
  from: 'buyer' | 'manager' | 'system'
  text: string
  at: string
  by?: string | null
  rating?: 'up' | 'down' | null
}
export type ChatView = { id: string; status: 'open' | 'closed'; messages: ChatMessage[] }

/** Same as lib/chat/ai.server AI_NAME (not imported: that module loads the Claude SDK only when the assistant is on). */
const AI_NAME = 'AI-помічник'
const BOTS = /bot|crawl|spider|slurp|preview|lighthouse|headless/i
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(ru|com|net|xyz|top|io|ua)\b\/?)/i

/** «+380 67 123 45 67», «067…» or an e-mail → the stored form; null when it is neither. */
export function normalizeContact(raw: string): string | null {
  const s = raw.trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return s.toLowerCase().slice(0, 120)
  const phone = phone380(s)
  return phone ? `+${phone}` : null
}

// ── Settings (the Footer global's contact button → chat) ──
export type ChatSettings = {
  enabled: boolean
  greeting: string
  replyTime: string
  from: number
  to: number
  days: string[]
  ai: boolean
}
export async function chatSettings(payload: Payload): Promise<ChatSettings> {
  const f = await payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true })
  const c = f.contactButton?.chat ?? {}
  return {
    enabled: c.enabled !== false && f.contactButton?.enabled !== false,
    greeting:
      c.greeting || 'Вітаємо! Напишіть питання — підкажемо з вибором, доставкою чи оплатою.',
    replyTime: c.replyTime || '15 хвилин',
    from: c.hoursFrom ?? 9,
    to: c.hoursTo ?? 20,
    days: (c.days?.length ? c.days : ['1', '2', '3', '4', '5', '6']) as string[],
    ai: c.ai === true,
  }
}

// ── The thread as the visitor sees it ──
function view(t: ChatThread): ChatView {
  return {
    id: t.key ?? '',
    status: (t.status ?? 'open') as 'open' | 'closed',
    messages: (t.messages ?? []).map((m) => ({
      from: m.from as ChatMessage['from'],
      text: m.text,
      at: m.at,
      by: m.by,
      // The assistant's answers can be rated in the window (👍 / 👎): they carry their id and rating
      ...(m.by === AI_NAME
        ? { id: m.id ?? null, rating: (m.rating ?? null) as ChatMessage['rating'] }
        : {}),
    })),
  }
}

const sameToken = (a: string, b: string) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

async function byKey(payload: Payload, key: string, token: string) {
  if (!/^[a-f0-9]{16,40}$/.test(key) || !token) return null
  const { docs } = await payload.find({
    collection: 'chat-threads',
    where: { key: { equals: key } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  })
  const t = docs[0]
  return t && t.token && sameToken(t.token, token) ? t : null
}

// ── Telegram ──
function headText(
  t: Pick<ChatThread, 'name' | 'contact' | 'page' | 'productTitle' | 'cart'>,
  first: string,
) {
  const page = t.page ? `${siteUrl()}${t.page}` : ''
  return [
    `💬 <b>Новий чат: ${esc(t.name)}</b>, ${esc(t.contact)}`,
    ...(page ? [`Сторінка: ${esc(page)}`] : []),
    ...(t.productTitle ? [`Товар: ${esc(t.productTitle)}`] : []),
    ...(t.cart ? [`Кошик: ${esc(t.cart)}`] : []),
    '',
    esc(first),
    '',
    '<i>Відповідайте реплаєм на це повідомлення — відповідь побачить покупець на сайті.</i>',
  ].join('\n')
}

// ── Starting and writing ──
export type StartInput = {
  name?: unknown
  contact?: unknown
  text?: unknown
  website?: unknown
  elapsed?: unknown
  page?: unknown
  cart?: unknown
  turnstile?: unknown
}
type Result<T> = ({ ok: true } & T) | { ok: false; message: string; status?: number }

async function turnstileOk(token: unknown, ip: string) {
  const secret = process.env.TURNSTILE_SECRET
  if (!secret) return true
  if (outboundOff()) {
    logBlocked('turnstile siteverify')
    return true
  }
  if (typeof token !== 'string' || !token) return false
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
  })
    .then((x) => x.json() as Promise<{ success?: boolean }>)
    .catch(() => ({ success: false }))
  return !!r.success
}

const clean = (v: unknown, max: number) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

export async function startThread(
  payload: Payload,
  b: StartInput,
  ip: string,
  ua: string,
): Promise<Result<{ token: string; thread: ChatView }>> {
  const refuse = (
    message = 'Не вдалося надіслати. Спробуйте ще раз або напишіть нам у Telegram.',
  ) => ({ ok: false as const, message, status: 400 })
  // Bots: a filled hidden field, too fast a form, a bot user agent — a generic refusal
  if (String(b.website ?? '') !== '' || Number(b.elapsed ?? 0) < 2000 || BOTS.test(ua))
    return refuse()
  if (!rateLimit(`chat-start:${ip}`, 3, 3600_000))
    return {
      ok: false,
      message: 'Забагато нових чатів з вашої мережі. Спробуйте пізніше.',
      status: 429,
    }
  if (!(await turnstileOk(b.turnstile, ip))) return refuse('Підтвердіть, що ви не робот.')
  const s = await chatSettings(payload)
  if (!s.enabled) return refuse('Чат зараз вимкнено.')

  const name = clean(b.name, 60)
  const contact = normalizeContact(String(b.contact ?? ''))
  const text = cleanText(b.text)
  if (name.length < 2) return refuse('Вкажіть, як до вас звертатися.')
  if (!contact) return refuse('Вкажіть телефон у форматі +380… або email.')
  if (text.length < 2) return refuse('Напишіть повідомлення.')
  if (LINK.test(text)) return refuse('Перше повідомлення без посилань, будь ласка.')

  const page = clean(b.page, 300).replace(/^https?:\/\/[^/]+/, '')
  const slug = page.match(/^\/products\/([^/?#]+)/)?.[1]
  let productTitle = ''
  if (slug) {
    const { docs } = await payload.find({
      collection: 'products',
      where: { slug: { equals: decodeURIComponent(slug) } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      select: { title: true },
    })
    productTitle = docs[0]?.title ?? ''
  }
  const now = new Date().toISOString()
  const token = randomBytes(18).toString('base64url')
  const messages = [
    { from: 'buyer' as const, text, at: now },
    ...(workingNow(s)
      ? []
      : [
          {
            from: 'system' as const,
            text: `Зараз ми не на звʼязку (працюємо ${s.from}:00–${s.to}:00). Відповімо зранку — тут і на ваш ${contact.includes('@') ? 'email' : 'телефон'}.`,
            at: now,
          },
        ]),
  ]
  let t = await payload.create({
    collection: 'chat-threads',
    overrideAccess: true,
    data: {
      key: randomBytes(12).toString('hex'),
      token,
      name,
      contact,
      status: 'open',
      needsReply: true,
      lastMessageAt: now,
      unreadBuyer: 0,
      page,
      productTitle,
      cart: clean(b.cart, 500),
      messages,
      tgMessages: [],
    },
  })
  const refs = await postToManagers(payload, t, headText(t, text))
  if (refs.length)
    t = await payload.update({
      collection: 'chat-threads',
      id: t.id,
      data: {
        tgMessages: refs,
        messages: (t.messages ?? []).map((m, i) => (i === 0 ? { ...m, tg: tgKeys(refs) } : m)),
      },
      overrideAccess: true,
    })
  void answerWithAIIfOn(payload, t)
  return { ok: true, token, thread: view(t) }
}

export async function buyerSend(
  payload: Payload,
  key: string,
  token: string,
  raw: unknown,
  ip: string,
): Promise<Result<{ thread: ChatView }>> {
  const t = await byKey(payload, key, token)
  if (!t) return { ok: false, message: 'Чат не знайдено. Почніть новий.', status: 404 }
  if (!rateLimit(`chat-send:${key}`, 10, 600_000) || !rateLimit(`chat-sendip:${ip}`, 30, 600_000))
    return {
      ok: false,
      message: 'Забагато повідомлень поспіль. Зачекайте кілька хвилин.',
      status: 429,
    }
  const text = cleanText(raw)
  if (text.length < 1) return { ok: false, message: 'Напишіть повідомлення.', status: 400 }
  const now = new Date().toISOString()
  const refs = await postToManagers(payload, t, `💬 <b>${esc(t.name)}</b>: ${esc(text)}`)
  const next = await payload.update({
    collection: 'chat-threads',
    id: t.id,
    overrideAccess: true,
    data: {
      status: 'open',
      needsReply: true,
      lastMessageAt: now,
      messages: [
        ...(t.messages ?? []),
        { from: 'buyer', text, at: now, ...(refs.length ? { tg: tgKeys(refs) } : {}) },
      ],
      tgMessages: [...((Array.isArray(t.tgMessages) ? t.tgMessages : []) as TgRef[]), ...refs],
    },
  })
  void answerWithAIIfOn(payload, next)
  return { ok: true, thread: view(next) }
}

/** The visitor's thread (and their unread answers are now read). Reads the bot's updates first, at most every 4 s. */
export async function readThread(
  payload: Payload,
  key: string,
  token: string,
): Promise<Result<{ thread: ChatView; unread: number }>> {
  await pullTelegram(payload)
  const t = await byKey(payload, key, token)
  if (!t) return { ok: false, message: 'Чат не знайдено.', status: 404 }
  return { ok: true, thread: view(t), unread: t.unreadBuyer ?? 0 }
}

export async function markRead(payload: Payload, key: string, token: string) {
  const t = await byKey(payload, key, token)
  if (t && (t.unreadBuyer ?? 0) > 0)
    await payload.update({
      collection: 'chat-threads',
      id: t.id,
      data: { unreadBuyer: 0 },
      overrideAccess: true,
    })
}

/** The buyer's 👍 / 👎 on an assistant's answer. A 👎 asks the managers to step in (Telegram, «чекає відповіді»). */
export async function rateAnswer(
  payload: Payload,
  key: string,
  token: string,
  msgId: unknown,
  raw: unknown,
): Promise<Result<{ thread: ChatView }>> {
  const t = await byKey(payload, key, token)
  if (!t) return { ok: false, message: 'Чат не знайдено.', status: 404 }
  const rating = raw === 'up' || raw === 'down' ? raw : null
  const m = (t.messages ?? []).find((x) => x.id === String(msgId ?? '') && x.by === AI_NAME)
  if (!m || !rating) return { ok: false, message: 'Немає такої відповіді.', status: 400 }
  if (m.rating === rating) return { ok: true, thread: view(t) }
  let refs: TgRef[] = []
  if (rating === 'down')
    refs = await postToManagers(
      payload,
      t,
      `👎 <b>${esc(t.name)}</b>: відповідь помічника не допомогла — «${esc(m.text.slice(0, 300))}». Відповідайте реплаєм.`,
    )
  const next = await payload.update({
    collection: 'chat-threads',
    id: t.id,
    overrideAccess: true,
    data: {
      ...(rating === 'down' ? { needsReply: true } : {}),
      messages: (t.messages ?? []).map((x) => (x.id === m.id ? { ...x, rating } : x)),
      ...(refs.length
        ? {
            tgMessages: [
              ...((Array.isArray(t.tgMessages) ? t.tgMessages : []) as TgRef[]),
              ...refs,
            ],
          }
        : {}),
    },
  })
  return { ok: true, thread: view(next) }
}

// The widget polls every few seconds: read Telegram at most every 4 s for everybody
let lastPull = 0
async function pullTelegram(payload: Payload) {
  if (!BOT() || Date.now() - lastPull < 4000) return
  lastPull = Date.now()
  await (await import('./buyerTelegram.server')).linkBuyers(payload).catch(() => [])
}

// The AI assistant (lib/chat/ai.server), when the chat's «AI-помічник» is on: its answer goes into the thread (the
// thread still waits for a manager: needsReply stays) and, marked 🤖, to the managers' Telegram under the thread
async function answerWithAIIfOn(payload: Payload, t: ChatThread) {
  if (!(await chatSettings(payload)).ai) return
  const { answerWithAI } = await import('./chat/ai.server')
  const a = await answerWithAI(payload, t).catch((e) => {
    payload.logger.warn(`chat AI failed: ${(e as Error).message}`)
    return null
  })
  if (!a) return
  const fresh = await payload.findByID({
    collection: 'chat-threads',
    id: t.id,
    depth: 0,
    overrideAccess: true,
  })
  // The buyer wrote again or a manager answered while the assistant was thinking: the newer turn answers
  if ((fresh.messages ?? []).length !== (t.messages ?? []).length) return
  const now = new Date().toISOString()
  const refs = await postToManagers(
    payload,
    fresh,
    `🤖 <b>${AI_NAME}</b>${a.handoff ? ' (передав вам)' : ''}: ${esc(a.text)}`,
  )
  await payload.update({
    collection: 'chat-threads',
    id: t.id,
    overrideAccess: true,
    data: {
      lastMessageAt: now,
      unreadBuyer: (fresh.unreadBuyer ?? 0) + 1,
      messages: [
        ...(fresh.messages ?? []),
        {
          from: 'manager',
          text: a.text,
          at: now,
          by: AI_NAME,
          ...(refs.length ? { tg: tgKeys(refs) } : {}),
        },
      ],
      tgMessages: [
        ...((Array.isArray(fresh.tgMessages) ? fresh.tgMessages : []) as TgRef[]),
        ...refs,
      ],
    },
  })
}
