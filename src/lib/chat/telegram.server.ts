// The site chat in the managers' Telegram: ONE card per conversation, edited in place, instead of a message per line.
// - syncCard: the card (who, page, cart, the conversation, whose turn it is). Sent once — that is the «new chat»
//   notification —, then only edited (editMessageText makes no sound). Older lines fold into an expandable quote.
// - pingManagers: a separate message with a sound, as a reply to the card, only when a person is needed (the
//   assistant is off, silent or handed over). More lines from the buyer within PING_JOIN_MS join the same message.
// - postToManagers: any other note under the card (👎, reminders of lib/chatRemind.server).
// The refs of all of them live in chat-threads.tgMessages, so a reply to any of them reaches the thread
// (lib/chat/managers.server linkChatReplies). Edits of one thread run one after another and read the thread afresh, so
// a late one never puts an older text back; a «too many messages» answer is tried once more. That a person is needed is
// saved in the thread before anything is sent (kit callMark), so a lost call still brings the reminders. Used by lib/chat.server, chat/managers.server. Pure: cardHtml, pingHtml,
// waitsForPerson (tests/int/chatTelegram). Payload Local API, lib/notify.server tg.
import type { Payload } from 'payload'

import type { ChatThread } from '@/payload-types'

import { kyivTime } from '../admin/format'
import { siteUrl } from '../checkout/drafts.server'
import { esc } from '../html'
import { BOT, tg, type Chat } from '../notify.server'
import { AI_NAME, clip, type TgRef } from './kit'
import { changeThread, oneByOne, readThreadDoc } from './write.server'

const PING_JOIN_MS = 3 * 60_000
/** The last lines shown open; the ones before them fold. */
const OPEN_LINES = 4
/** Telegram takes 4096 characters (tags don't count); a little is left for the line breaks. */
const CARD_MAX = 3900
const LINE_MAX = 700
/** The longest «try again in N seconds» worth waiting for; later than that the reminders take over. */
const RETRY_MAX_S = 40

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
  return (
    !!asked &&
    refsOf(t).some((r) => (r.k === 'call' || r.k === 'ping') && (r.last ?? r.at ?? '') >= asked.at)
  )
}

// The assistant writes links as [Назва](/products/slug)
const body = (s: string) => {
  const cut = s.length > LINE_MAX ? `${clip(s, LINE_MAX)}…` : s
  return esc(cut).replace(
    /\[([^\]\n]+)\]\((\/[^)\s]*)\)/g,
    (_, name: string, path: string) => `<a href="${esc(siteUrl())}${path}">${name}</a>`,
  )
}

const shown = (html: string) => html.replace(/<[^>]+>/g, '').length

export function cardHtml(
  t: Pick<
    ChatThread,
    'name' | 'contact' | 'page' | 'productTitle' | 'cart' | 'messages' | 'tgMessages' | 'status'
  >,
): string {
  const all = talk(t)
  const last = all.at(-1)
  const state =
    t.status === 'closed'
      ? '✔️ Розмову закрито'
      : waitsForPerson(t)
        ? '🙋 <b>Чекає на вашу відповідь</b>'
        : last?.by === AI_NAME
          ? '🤖 Відповів помічник'
          : `✅ Відповідь дано: ${esc(last?.by || 'менеджер')}`
  const head = [
    `💬 <b>Чат: ${esc(t.name)}</b>, ${esc(t.contact)}`,
    ...(t.page ? [`Сторінка: ${esc(siteUrl() + t.page)}`] : []),
    ...(t.productTitle ? [`Товар: ${esc(t.productTitle)}`] : []),
    ...(t.cart ? [`Кошик: ${esc(t.cart)}`] : []),
    '',
  ]
  const foot = [
    '',
    state,
    '<i>Відповідайте реплаєм на це повідомлення — відповідь побачить покупець на сайті.</i>',
  ]
  const lines: string[] = []
  let size = shown([...head, ...foot].join('\n'))
  for (const m of [...all].reverse()) {
    const who =
      m.from === 'buyer'
        ? `💬 <b>${esc(t.name)}</b>`
        : `${m.by === AI_NAME ? '🤖' : '↩️'} <b>${esc(m.by || 'Менеджер')}</b>`
    const line = `${who} <i>${kyivTime(m.at)}</i>\n${body(m.text)}`
    size += shown(line) + 2
    if (lines.length && size > CARD_MAX) break
    lines.unshift(line)
  }
  const hidden = all.length - lines.length
  const older = lines.slice(0, -OPEN_LINES)
  return [
    ...head,
    ...(hidden ? [`<i>… раніше ще повідомлень: ${hidden} (усі — в адмінці)</i>`] : []),
    ...(older.length ? [`<blockquote expandable>${older.join('\n\n')}</blockquote>`, ''] : []),
    lines.slice(-OPEN_LINES).join('\n\n'),
    ...foot,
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

/** «Too many messages» is tried once more when Telegram says to; no answer at all → null. */
async function call(method: string, data: object) {
  const once = () => tg(method, data).catch(() => null)
  const r = await once()
  const wait = r?.ok ? 0 : (r?.parameters?.retry_after ?? 0)
  if (!wait || wait > RETRY_MAX_S) return r
  await new Promise((done) => setTimeout(done, wait * 1000))
  return once()
}
const whyNot = (r: Awaited<ReturnType<typeof call>>) => r?.description ?? 'no answer'

/** The new message's id, or null (logged). quiet = without a sound. */
async function send(
  payload: Payload,
  chat: number,
  html: string,
  o: { replyTo?: number; quiet?: boolean } = {},
): Promise<number | null> {
  const r = await call('sendMessage', {
    chat_id: chat,
    text: html,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(o.quiet ? { disable_notification: true } : {}),
    ...(o.replyTo
      ? { reply_parameters: { message_id: o.replyTo, allow_sending_without_reply: true } }
      : {}),
  })
  if (r?.ok && r.result?.message_id) return r.result.message_id
  payload.logger.warn(`chat message to Telegram: ${whyNot(r)}`)
  return null
}

/** done — it shows this text (also when it already did); gone — deleted in Telegram; failed — logged. */
async function edit(
  payload: Payload,
  ref: TgRef,
  html: string,
): Promise<'done' | 'gone' | 'failed'> {
  const r = await call('editMessageText', {
    chat_id: ref.c,
    message_id: ref.m,
    text: html,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
  })
  if (r?.ok || /not modified/i.test(whyNot(r))) return 'done'
  if (/message to edit not found/i.test(whyNot(r))) return 'gone'
  payload.logger.warn(`chat message in Telegram not edited: ${whyNot(r)}`)
  return 'failed'
}

/** Adds the refs (a known message's ref is replaced); first = before the others (cardRef takes the first card). */
const addRefs = async (payload: Payload, id: number, refs: TgRef[], first = false) => {
  if (!refs.length) return
  await changeThread(payload, id, (t) => {
    const rest = refsOf(t).filter((r) => !refs.some((x) => x.c === r.c && x.m === r.m))
    return { tgMessages: first ? [...refs, ...rest] : [...rest, ...refs] }
  })
}

/** The same work in every managers' chat, side by side; the refs it returns. */
const everywhere = async (chats: Chat[], job: (chat: number) => Promise<TgRef | null>) =>
  (await Promise.all(chats.map((c) => job(c.id)))).filter((r) => r !== null)

/** A manager's own Telegram reply counts as the thread's message too (a reply to it also reaches the thread). */
export const rememberReply = (payload: Payload, id: number, c: number, m: number) =>
  addRefs(payload, id, [{ c, m, k: 'note' }])

/**
 * Brings the thread's card up to date in every managers' chat (sent where there is none yet; only a new conversation's
 * card rings). Never throws: callers don't wait for Telegram.
 */
export function syncCard(payload: Payload, id: number, ring = false): Promise<void> {
  if (!BOT()) return Promise.resolve()
  return oneByOne(`telegram:${id}`, async () => {
    const [t, chats] = await Promise.all([readThreadDoc(payload, id), managers(payload)])
    if (!t) return
    const html = cardHtml(t)
    const sent = await everywhere(chats, async (c) => {
      const card = cardRef(refsOf(t), c)
      // Deleted in Telegram: a new one takes over
      if (card && (await edit(payload, card, html)) !== 'gone') return null
      const m = await send(payload, c, html, { quiet: !ring })
      return m ? { c, m, k: 'card' as const } : null
    })
    await addRefs(payload, id, sent, true)
  }).catch((err) => payload.logger.error({ err }, `chat ${id}: the Telegram card failed`))
}

/** Calls a person, with a sound; the buyer's next lines within three minutes join the same message silently. */
export function pingManagers(payload: Payload, id: number, handoff: boolean): Promise<void> {
  if (!BOT()) return Promise.resolve()
  return oneByOne(`telegram:${id}`, async () => {
    const [t, chats] = await Promise.all([readThreadDoc(payload, id), managers(payload)])
    if (!t) return
    const msgs = talk(t)
    const human = msgs.findLast((m) => m.from === 'manager' && m.by !== AI_NAME)?.at ?? ''
    const answered = msgs.findLastIndex((m) => m.from === 'manager')
    const first = handoff
      ? msgs.findLast((m) => m.from === 'buyer')
      : msgs.slice(answered + 1).find((m) => m.from === 'buyer')
    if (!first) return
    const about = msgs.findLast((m) => m.from === 'buyer')!.at
    const now = new Date()
    const sent = await everywhere(chats, async (c) => {
      const open = refsOf(t).findLast(
        (r) =>
          r.c === c &&
          r.k === 'ping' &&
          r.from &&
          (r.at ?? '') > human &&
          now.getTime() - Date.parse(r.at ?? '') < PING_JOIN_MS,
      )
      if (open && (await edit(payload, open, pingHtml(t, open.from!, handoff))) === 'done')
        return { ...open, last: now.toISOString(), about }
      const m = await send(payload, c, pingHtml(t, first.at, handoff), {
        replyTo: cardRef(refsOf(t), c)?.m,
      })
      return m ? { c, m, k: 'ping' as const, at: now.toISOString(), from: first.at, about } : null
    })
    await addRefs(payload, id, sent)
  })
}

/** Any other note under the card, with a sound; about = the time of the line it speaks of. Saves the refs itself;
 * false — it reached nobody. */
export async function postToManagers(
  payload: Payload,
  t: ChatThread,
  html: string,
  about?: string,
): Promise<boolean> {
  if (!BOT()) return false
  const at = new Date().toISOString()
  const sent = await everywhere(await managers(payload), async (c) => {
    const m = await send(payload, c, html, { replyTo: cardRef(refsOf(t), c)?.m })
    return m ? { c, m, k: 'note' as const, at, about } : null
  })
  await addRefs(payload, t.id, sent)
  return sent.length > 0
}
