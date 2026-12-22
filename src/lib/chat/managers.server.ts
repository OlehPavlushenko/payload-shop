// Site chat, the managers' side (lib/chat.server is the buyers' side and re-exports these): answers written in the
// admin, closing / reopening a thread, managers' Telegram replies read from getUpdates (lib/buyerTelegram.server →
// linkChatReplies, each added once by its «chat:message» key) and «/kb» replies saved to the assistant's «База знань»
// (collections/ChatKnowledge). Every change redraws the conversation's card in Telegram (chat/telegram.server
// syncCard). Payload Local API, lib/notify.server tg.
import type { Payload } from 'payload'

import { esc } from '../html'
import { tg } from '../notify.server'
import { AI_NAME, cleanText, clip, MAX_TEXT } from './kit'
import { managers, refsOf, rememberReply, syncCard } from './telegram.server'
import { changeThread } from './write.server'

// ── Managers ──
/** null — not added: the thread is gone, or this Telegram reply is already there. */
const addManagerMessage = (
  payload: Payload,
  id: number,
  text: string,
  by: string,
  tgKey?: string,
) =>
  changeThread(payload, id, (t) => {
    if (tgKey && (t.messages ?? []).some((x) => x.tg === tgKey)) return null
    const now = new Date().toISOString()
    return {
      needsReply: false,
      lastMessageAt: now,
      unreadBuyer: (t.unreadBuyer ?? 0) + 1,
      messages: [
        ...(t.messages ?? []),
        { from: 'manager', text, at: now, by, ...(tgKey ? { tg: tgKey } : {}) },
      ],
    }
  })

/** An answer written in the admin: added to the thread and shown on its Telegram card. */
export async function managerReply(
  payload: Payload,
  id: number,
  raw: string,
  by: string,
): Promise<{ ok: boolean; message?: string }> {
  const text = cleanText(raw)
  if (!text) return { ok: false, message: 'Напишіть відповідь.' }
  if (!(await addManagerMessage(payload, id, text, by)))
    return { ok: false, message: 'Чат не знайдено.' }
  void syncCard(payload, id)
  return { ok: true }
}

export async function setStatus(payload: Payload, id: number, status: 'open' | 'closed') {
  await changeThread(payload, id, (t) => ({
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
        at: new Date().toISOString(),
      },
    ],
  }))
  void syncCard(payload, id)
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
      refsOf(d).some((r) => r.c === chat && r.m === m.reply_to_message!.message_id),
    )
    const tgKey = `${chat}:${m.message_id}`
    if (!t) continue
    const by = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ') || 'Менеджер'
    if (!(await addManagerMessage(payload, t.id, clip(m.text!, MAX_TEXT), by, tgKey))) continue
    await rememberReply(payload, t.id, chat, m.message_id)
    void syncCard(payload, t.id)
    added++
  }
  return added
}

// «/kb» (or «/база») as a reply to a message of a chat thread → «База знань» of the assistant (collections/ChatKnowledge):
// - to the buyer's message: «/kb <відповідь>» — that question with this answer;
// - to a manager's or the assistant's answer: «/kb» — that answer to the buyer's question before it, or
//   «/kb <краща відповідь>» — the corrected one;
// - to the conversation's card: the same for the last line of the conversation;
// - to a call, a 👎 or a reminder: the same for the line it is about (TgRef.about), wherever the talk has gone since —
//   a buyer's line with a bare «/kb» takes the answer a person gave to it.
// Saved once per command message (sourceRef); the bot confirms.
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
    const ref = refsOf(t).find(
      (r) => r.c === chat && r.m === m.reply_to_message!.message_id && r.k !== 'card',
    )
    const onCard = refsOf(t).some(
      (r) => r.c === chat && r.m === m.reply_to_message!.message_id && r.k === 'card',
    )
    // A message of its own (a manager's reply, threads from before the cards), the line the note is about, else the
    // conversation's last line
    const own = onCard ? -1 : msgs.findIndex((x) => (x.tg ?? '').split(',').includes(target))
    const about = ref?.about ?? ref?.from
    const i =
      own !== -1 || !(ref || onCard)
        ? own
        : about
          ? msgs.findIndex((x) => x.from !== 'system' && x.at === about)
          : msgs.findLastIndex((x) => x.from !== 'system')
    if (i === -1) continue
    if (msgs[i].from === 'buyer') {
      question = msgs[i].text
      answer ||= msgs.slice(i + 1).find((x) => x.from === 'manager' && x.by !== AI_NAME)?.text ?? ''
    } else {
      answer ||= msgs[i].text
      question = msgs.slice(0, i).findLast((x) => x.from === 'buyer')?.text ?? ''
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
