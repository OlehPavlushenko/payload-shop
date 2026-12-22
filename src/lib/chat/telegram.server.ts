// The site chat in the managers' Telegram: ONE card per conversation, edited in place, instead of a message per line.
// - syncCard: the card (who, page, cart, the conversation, whose turn it is). Sent once — that is the «new chat»
//   notification —, then only edited (editMessageText makes no sound). Older lines fold into an expandable quote.
// - pingManagers: a separate message with a sound, as a reply to the card, only when a person is needed (the
//   assistant is off, silent or handed over). More lines from the buyer within PING_JOIN_MS join the same message.
// - postToManagers: any other note under the card (👎, reminders of lib/chatRemind.server).
// The refs of all of them live in chat-threads.tgMessages, so a reply to any of them reaches the thread
// (lib/chat/managers.server linkChatReplies). Edits of one thread run one after another and read the thread afresh, so
// a late one never puts an older text back. Used by lib/chat.server, chat/managers.server. Pure: cardHtml, pingHtml,
// waitsForPerson (tests/int/chatTelegram). Payload Local API, lib/notify.server tg.
import type { Payload } from 'payload'

import type { ChatThread } from '@/payload-types'

import { kyivTime } from '../admin/format'
import { siteUrl } from '../checkout/drafts.server'
import { esc } from '../html'
import { BOT, tg, type Chat } from '../notify.server'
import { AI_NAME, type TgRef } from './kit'

const PING_JOIN_MS = 3 * 60_000
/** The last lines shown open; the ones before them fold. */
const OPEN_LINES = 4
/** Telegram takes 4096 characters; the head and the foot need the rest. */
const LINES_MAX = 2800
const LINE_MAX = 700

type Msg = NonNullable<ChatThread['messages']>[number]
export const refsOf = (t: Pick<ChatThread, 'tgMessages'>) =>
  (Array.isArray(t.tgMessages) ? t.tgMessages : []) as TgRef[]
const msgsOf = (t: Pick<ChatThread, 'messages'>) => (t.messages ?? []) as Msg[]
const talk = (t: Pick<ChatThread, 'messages'>) => msgsOf(t).filter((m) => m.from !== 'system')

/** The card in this chat; a thread from before the cards has its first message there. */
export const cardRef = (refs: TgRef[], chat: number) =>
  refs.find((r) => r.c === chat && r.k === 'card') ?? refs.find((r) => r.c === chat && !r.k)

export async function managers(payload: Payload): Promise<Chat[]> {
  const s = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  return (Array.isArray(s.notify?.telegram) ? s.notify.telegram : []) as Chat[]
}

/** A person must answer: the buyer has the last word, or the managers were called after it (handed over, 👎). */
export function waitsForPerson(t: Pick<ChatThread, 'messages' | 'tgMessages'>): boolean {
  const last = talk(t).at(-1)
  if (!last) return false
  if (last.from === 'buyer') return true
  if (last.by !== AI_NAME) return false
  const asked = talk(t).findLast((m) => m.from === 'buyer')
  return !!asked && refsOf(t).some((r) => r.k === 'ping' && (r.last ?? r.at ?? '') >= asked.at)
}

// The assistant writes links as [Назва](/products/slug)
const body = (s: string) => {
  const cut = s.length > LINE_MAX ? `${s.slice(0, LINE_MAX)}…` : s
  return esc(cut).replace(
    /\[([^\]\n]+)\]\((\/[^)\s]*)\)/g,
    (_, name: string, path: string) => `<a href="${esc(siteUrl())}${path}">${name}</a>`,
  )
}

export function cardHtml(
  t: Pick<
    ChatThread,
    'name' | 'contact' | 'page' | 'productTitle' | 'cart' | 'messages' | 'tgMessages' | 'status'
  >,
): string {
  const lines: string[] = []
  let size = 0
  const all = talk(t)
  for (const m of [...all].reverse()) {
    const who =
      m.from === 'buyer'
        ? `💬 <b>${esc(t.name)}</b>`
        : `${m.by === AI_NAME ? '🤖' : '↩️'} <b>${esc(m.by || 'Менеджер')}</b>`
    size += Math.min(m.text.length, LINE_MAX) + 40
    if (lines.length && size > LINES_MAX) break
    lines.unshift(`${who} <i>${kyivTime(m.at)}</i>\n${body(m.text)}`)
  }
  const hidden = all.length - lines.length
  const older = lines.slice(0, -OPEN_LINES)
  const last = all.at(-1)
  const state =
    t.status === 'closed'
      ? '✔️ Розмову закрито'
      : waitsForPerson(t)
        ? '🙋 <b>Чекає на вашу відповідь</b>'
        : last?.by === AI_NAME
          ? '🤖 Відповів помічник'
          : `✅ Відповідь дано: ${esc(last?.by || 'менеджер')}`
  return [
    `💬 <b>Чат: ${esc(t.name)}</b>, ${esc(t.contact)}`,
    ...(t.page ? [`Сторінка: ${esc(siteUrl() + t.page)}`] : []),
    ...(t.productTitle ? [`Товар: ${esc(t.productTitle)}`] : []),
    ...(t.cart ? [`Кошик: ${esc(t.cart)}`] : []),
    '',
    ...(hidden ? [`<i>… раніше ще повідомлень: ${hidden} (усі — в адмінці)</i>`] : []),
    ...(older.length ? [`<blockquote expandable>${older.join('\n\n')}</blockquote>`, ''] : []),
    lines.slice(-OPEN_LINES).join('\n\n'),
    '',
    state,
    '<i>Відповідайте реплаєм на це повідомлення — відповідь побачить покупець на сайті.</i>',
  ].join('\n')
}

/** The buyer's lines since `from`, for the message that calls a person. */
export function pingHtml(
  t: Pick<ChatThread, 'name' | 'messages'>,
  from: string,
  handoff: boolean,
): string {
  const texts = msgsOf(t).filter((m) => m.from === 'buyer' && m.at >= from)
  return [
    `🙋 <b>${esc(t.name)}</b>${handoff ? ' — помічник передав вам' : ' чекає на вашу відповідь'}:`,
    ...texts.slice(-5).map((m) => body(m.text)),
  ].join('\n')
}

const send = (chat: number, html: string, replyTo?: number) =>
  tg('sendMessage', {
    chat_id: chat,
    text: html,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(replyTo
      ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } }
      : {}),
  }).catch(() => null)
const edit = (r: TgRef, html: string) =>
  tg('editMessageText', {
    chat_id: r.c,
    message_id: r.m,
    text: html,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
  }).catch(() => null)

const read = (payload: Payload, id: number) =>
  payload.findByID({
    collection: 'chat-threads',
    id,
    depth: 0,
    overrideAccess: true,
    disableErrors: true,
  })

/** Adds the refs (a known message's ref is replaced). */
async function addRefs(payload: Payload, id: number, refs: TgRef[]) {
  if (!refs.length) return
  const t = await read(payload, id)
  if (!t) return
  await payload.update({
    collection: 'chat-threads',
    id,
    overrideAccess: true,
    data: {
      tgMessages: [
        ...refsOf(t).filter((r) => !refs.some((x) => x.c === r.c && x.m === r.m)),
        ...refs,
      ],
    },
  })
}

// One job at a time per thread
const queues = new Map<number, Promise<unknown>>()
function inTurn(id: number, job: () => Promise<void>): Promise<void> {
  const next = (queues.get(id) ?? Promise.resolve()).then(job, job)
  queues.set(id, next)
  const done = () => {
    if (queues.get(id) === next) queues.delete(id)
  }
  next.then(done, done)
  return next
}

/** A manager's own Telegram reply counts as the thread's message too (a reply to it also reaches the thread). */
export const rememberReply = (payload: Payload, id: number, c: number, m: number) =>
  inTurn(id, () => addRefs(payload, id, [{ c, m, k: 'note' }]))

/** Brings the thread's card up to date in every managers' chat (sent where there is none yet). */
export function syncCard(payload: Payload, id: number): Promise<void> {
  if (!BOT()) return Promise.resolve()
  return inTurn(id, async () => {
    const [t, chats] = await Promise.all([read(payload, id), managers(payload)])
    if (!t) return
    const html = cardHtml(t)
    const sent: TgRef[] = []
    for (const c of chats) {
      const card = cardRef(refsOf(t), c.id)
      if (card) {
        const r = await edit(card, html)
        // Deleted in Telegram: a new one takes over. Anything else (a rate limit) heals with the next edit.
        const why = r?.ok ? '' : (r?.description ?? 'no answer')
        if (!/message to edit not found/i.test(why)) {
          if (why && !/not modified/i.test(why)) payload.logger.warn(`chat ${id} card: ${why}`)
          continue
        }
      }
      const r = await send(c.id, html)
      if (r?.ok && r.result?.message_id) sent.push({ c: c.id, m: r.result.message_id, k: 'card' })
      else payload.logger.warn(`chat ${id} card: ${r?.description ?? 'no answer'}`)
    }
    // A new card goes first: cardRef takes the first one
    if (sent.length) {
      const fresh = await read(payload, id)
      if (fresh)
        await payload.update({
          collection: 'chat-threads',
          id,
          overrideAccess: true,
          data: { tgMessages: [...sent, ...refsOf(fresh)] },
        })
    }
  })
}

/** Calls a person, with a sound; the buyer's next lines within three minutes join the same message silently. */
export function pingManagers(payload: Payload, id: number, handoff: boolean): Promise<void> {
  if (!BOT()) return Promise.resolve()
  return inTurn(id, async () => {
    const [t, chats] = await Promise.all([read(payload, id), managers(payload)])
    if (!t) return
    const msgs = talk(t)
    const human = msgs.findLast((m) => m.from === 'manager' && m.by !== AI_NAME)?.at ?? ''
    const answered = msgs.findLastIndex((m) => m.from === 'manager')
    const first = handoff
      ? msgs.findLast((m) => m.from === 'buyer')
      : msgs.slice(answered + 1).find((m) => m.from === 'buyer')
    if (!first) return
    const now = new Date()
    const sent: TgRef[] = []
    for (const c of chats) {
      const open = refsOf(t).findLast(
        (r) =>
          r.c === c.id &&
          r.k === 'ping' &&
          r.from &&
          (r.at ?? '') > human &&
          now.getTime() - Date.parse(r.at ?? '') < PING_JOIN_MS,
      )
      if (open) {
        const r = await edit(open, pingHtml(t, open.from!, handoff))
        if (r?.ok) {
          sent.push({ ...open, last: now.toISOString() })
          continue
        }
      }
      const r = await send(c.id, pingHtml(t, first.at, handoff), cardRef(refsOf(t), c.id)?.m)
      if (r?.ok && r.result?.message_id)
        sent.push({
          c: c.id,
          m: r.result.message_id,
          k: 'ping',
          at: now.toISOString(),
          from: first.at,
        })
    }
    await addRefs(payload, id, sent)
  })
}

/** Any other note under the card; `call` = it asks a person to step in. Saves the refs itself. */
export async function postToManagers(
  payload: Payload,
  t: ChatThread,
  html: string,
  call = false,
): Promise<void> {
  if (!BOT()) return
  const at = new Date().toISOString()
  const sent: TgRef[] = []
  for (const c of await managers(payload)) {
    const r = await send(c.id, html, cardRef(refsOf(t), c.id)?.m)
    if (r?.ok && r.result?.message_id)
      sent.push({ c: c.id, m: r.result.message_id, k: call ? 'ping' : 'note', at })
  }
  await inTurn(t.id, () => addRefs(payload, t.id, sent))
}
