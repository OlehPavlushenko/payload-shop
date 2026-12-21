// Site chat, the managers' side (lib/chat.server is the buyers' side and re-exports these): the managers' Telegram
// chats (checkout-settings notify.telegram), posting a thread message to them as a reply to its first message,
// answers written in the admin (mirrored to Telegram), closing / reopening a thread, managers' Telegram replies
// read from getUpdates (lib/buyerTelegram.server → linkChatReplies, each added once by its «chat:message» key) and
// «/kb» replies saved to the assistant's «База знань» (collections/ChatKnowledge). Payload Local API, lib/notify.server tg.
import type { Payload } from 'payload'

import type { ChatThread } from '@/payload-types'

import { esc } from '../html'
import { BOT, tg, type Chat } from '../notify.server'
import { cleanText, MAX_TEXT, type TgRef } from './kit'

export async function managers(payload: Payload): Promise<Chat[]> {
  const s = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  return (Array.isArray(s.notify?.telegram) ? s.notify.telegram : []) as Chat[]
}

/** Posts to every manager chat, as a reply to this thread's first message there; returns the new message refs. */
/** Posts to every managers' chat, as a reply to the thread's first message there (lib/chatRemind.server uses it too). */
export async function postToManagers(
  payload: Payload,
  t: ChatThread,
  html: string,
): Promise<TgRef[]> {
  if (!BOT()) return []
  const refs = (Array.isArray(t.tgMessages) ? t.tgMessages : []) as TgRef[]
  const out: TgRef[] = []
  for (const c of await managers(payload)) {
    const head = refs.find((r) => r.c === c.id)
    const r = await tg('sendMessage', {
      chat_id: c.id,
      text: html,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      ...(head
        ? { reply_parameters: { message_id: head.m, allow_sending_without_reply: true } }
        : {}),
    }).catch(() => null)
    if (r?.ok && r.result?.message_id) out.push({ c: c.id, m: r.result.message_id })
  }
  return out
}

// ── Managers ──
async function addManagerMessage(
  payload: Payload,
  t: ChatThread,
  text: string,
  by: string,
  tgKey?: string,
) {
  const now = new Date().toISOString()
  return payload.update({
    collection: 'chat-threads',
    id: t.id,
    overrideAccess: true,
    data: {
      needsReply: false,
      lastMessageAt: now,
      unreadBuyer: (t.unreadBuyer ?? 0) + 1,
      messages: [
        ...(t.messages ?? []),
        { from: 'manager', text, at: now, by, ...(tgKey ? { tg: tgKey } : {}) },
      ],
    },
  })
}

/** An answer written in the admin: added to the thread and mirrored to the managers' Telegram. */
export async function managerReply(
  payload: Payload,
  id: number,
  raw: string,
  by: string,
): Promise<{ ok: boolean; message?: string }> {
  const text = cleanText(raw)
  if (!text) return { ok: false, message: 'Напишіть відповідь.' }
  const t = await payload.findByID({
    collection: 'chat-threads',
    id,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  })
  const next = await addManagerMessage(payload, t, text, by)
  const refs = await postToManagers(
    payload,
    next,
    `↩️ <b>${esc(by)}</b> (з адмінки) → ${esc(t.name)}: ${esc(text)}`,
  )
  if (refs.length)
    await payload.update({
      collection: 'chat-threads',
      id,
      data: {
        tgMessages: [
          ...((Array.isArray(next.tgMessages) ? next.tgMessages : []) as TgRef[]),
          ...refs,
        ],
      },
      overrideAccess: true,
    })
  return { ok: true }
}

export async function setStatus(payload: Payload, id: number, status: 'open' | 'closed') {
  const t = await payload.findByID({
    collection: 'chat-threads',
    id,
    depth: 0,
    overrideAccess: true,
  })
  const now = new Date().toISOString()
  await payload.update({
    collection: 'chat-threads',
    id,
    overrideAccess: true,
    data: {
      status,
      ...(status === 'closed' ? { needsReply: false } : {}),
      messages: [
        ...(t.messages ?? []),
        {
          from: 'system',
          text:
            status === 'closed'
              ? 'Розмову завершено. Якщо будуть питання — пишіть сюди ж.'
              : 'Розмову відновлено.',
          at: now,
        },
      ],
    },
  })
}

export type Update = {
  update_id: number
  message?: {
    message_id: number
    date?: number
    text?: string
    chat?: { id: number }
    from?: { first_name?: string; last_name?: string }
    reply_to_message?: { message_id: number }
  }
}

/** Managers' replies (to a bot message of a thread) in these updates → the threads. Each reply is added once. */
export async function linkChatReplies(payload: Payload, updates: Update[]) {
  const replies = updates.filter(
    (u) => u.message?.reply_to_message && u.message.text && u.message.chat?.id,
  )
  if (!replies.length) return 0
  const ids = new Set((await managers(payload)).map((c) => c.id))
  let added = 0
  for (const u of replies) {
    const m = u.message!
    const chat = m.chat!.id
    if (!ids.has(chat)) continue
    const kb = KB_COMMAND.exec(m.text!)
    if (kb) {
      await saveFromTelegram(payload, chat, m, (kb[3] ?? '').trim()).catch((e) =>
        payload.logger.warn(`chat /kb failed: ${(e as Error).message}`),
      )
      continue
    }
    if (m.text!.startsWith('/')) continue
    // The threads of the last 30 days (few: a small shop), matched by the bot message replied to
    const { docs } = await payload.find({
      collection: 'chat-threads',
      where: {
        lastMessageAt: { greater_than: new Date(Date.now() - 30 * 86400_000).toISOString() },
      },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      showHiddenFields: true,
    })
    const t = docs.find((d) =>
      ((Array.isArray(d.tgMessages) ? d.tgMessages : []) as TgRef[]).some(
        (r) => r.c === chat && r.m === m.reply_to_message!.message_id,
      ),
    )
    const tgKey = `${chat}:${m.message_id}`
    if (!t || (t.messages ?? []).some((x) => x.tg === tgKey)) continue
    const by = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ') || 'Менеджер'
    await addManagerMessage(payload, t, m.text!.slice(0, MAX_TEXT), by, tgKey)
    // The reply itself counts as this thread's message too (a manager may reply to their own reply)
    await payload.update({
      collection: 'chat-threads',
      id: t.id,
      overrideAccess: true,
      data: {
        tgMessages: [
          ...((Array.isArray(t.tgMessages) ? t.tgMessages : []) as TgRef[]),
          { c: chat, m: m.message_id },
        ],
      },
    })
    added++
  }
  return added
}

// «/kb» (or «/база») as a reply to a message of a chat thread → «База знань» of the assistant (collections/ChatKnowledge):
// - to the buyer's message: «/kb <відповідь>» — that question with this answer;
// - to a manager's or the assistant's answer: «/kb» — that answer to the buyer's question before it, or
//   «/kb <краща відповідь>» — the corrected one. Saved once per command message (sourceRef); the bot confirms.
const KB_COMMAND = /^\/(kb|база)(@\w+)?(?:\s+([\s\S]*))?$/i

async function saveFromTelegram(
  payload: Payload,
  chat: number,
  m: NonNullable<Update['message']>,
  typed: string,
) {
  const ref = `${chat}:${m.message_id}`
  const say = (text: string) =>
    tg('sendMessage', {
      chat_id: chat,
      text,
      parse_mode: 'HTML',
      reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true },
    }).catch(() => null)
  if (
    (
      await payload.count({
        collection: 'chat-knowledge',
        where: { sourceRef: { equals: ref } },
        overrideAccess: true,
      })
    ).totalDocs
  )
    return
  const target = `${chat}:${m.reply_to_message!.message_id}`
  const { docs } = await payload.find({
    collection: 'chat-threads',
    where: { lastMessageAt: { greater_than: new Date(Date.now() - 30 * 86400_000).toISOString() } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  let question = ''
  let answer = typed
  for (const t of docs) {
    const msgs = t.messages ?? []
    const i = msgs.findIndex((x) => (x.tg ?? '').split(',').includes(target))
    if (i === -1) continue
    if (msgs[i].from === 'buyer') question = msgs[i].text
    else {
      answer ||= msgs[i].text
      question = [...msgs.slice(0, i)].reverse().find((x) => x.from === 'buyer')?.text ?? ''
    }
    break
  }
  if (!question || !answer) {
    await say(
      'Не зрозумів, що зберегти. Відповідайте <b>/kb</b> на відповідь у чаті або <b>/kb текст відповіді</b> на питання покупця.',
    )
    return
  }
  await payload.create({
    collection: 'chat-knowledge',
    overrideAccess: true,
    data: {
      question: question.slice(0, 500),
      answer: answer.slice(0, 2000),
      source: 'telegram',
      sourceRef: ref,
      active: true,
      authorName: [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ') || 'Менеджер',
    },
  })
  await say(`✅ Додано в базу знань помічника.
<b>Питання:</b> ${esc(question.slice(0, 200))}
<b>Відповідь:</b> ${esc(answer.slice(0, 300))}`)
}
