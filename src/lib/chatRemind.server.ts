// «Чат без відповіді»: a buyer who wrote in the site chat and still waits (needsReply, the thread open) makes the bot
// remind the managers in Telegram — as a reply to the thread's first message there, so a reply to the reminder answers
// the buyer too (lib/chat.server linkChatReplies reads every message in tgMessages). Only in the chat's working hours
// (Footer → contact button → chat): a message written at night counts from the opening hour, so at 9:00 + 15 min the
// managers hear of it. First reminder after 15 minutes of waiting, then once an hour while nobody answers. A question
// the AI assistant answered itself brings no reminders (its card shows the answer); one it handed over, or answered
// with a 👎, does (waitsForPerson). The Payload job «chatReminders» runs it every
// 15 minutes (src/jobTasks). Pure timing in waitingMinutes / dueReminder (tests/int/chatRemind). Uses the Local
// API and lib/chat.server postToManagers.
import type { Payload } from 'payload'

import type { ChatThread } from '@/payload-types'
import { clip } from '@/lib/chat/kit'
import { changeThread } from '@/lib/chat/write.server'
import { chatSettings, postToManagers, waitsForPerson } from '@/lib/chat.server'
import { workingNow, type ChatHours } from '@/lib/chatHours'
import { siteUrl } from '@/lib/checkout/drafts.server'
import { kyivDay, kyivMidnight } from '@/lib/dates'
import { esc } from '@/lib/html'

const MIN = 60_000
export const FIRST_AFTER_MIN = 15
export const REPEAT_EVERY_MIN = 60

/** Minutes the buyer has waited in working time: from their message, or from today's opening if they wrote before it. */
export function waitingMinutes(hours: ChatHours, buyerAt: Date, now = new Date()): number {
  if (!workingNow(hours, now)) return 0
  const opened = new Date(kyivMidnight(kyivDay(now)).getTime() + hours.from * 60 * MIN)
  const since = buyerAt > opened ? buyerAt : opened
  return Math.max(0, Math.floor((now.getTime() - since.getTime()) / MIN))
}

/** Whether to remind now: waited long enough, and not reminded for this message within the last hour. */
export function dueReminder(
  waited: number,
  buyerAt: Date,
  remindedAt: Date | null,
  now = new Date(),
): boolean {
  if (waited < FIRST_AFTER_MIN) return false
  if (!remindedAt || remindedAt < buyerAt) return true
  return now.getTime() - remindedAt.getTime() >= REPEAT_EVERY_MIN * MIN
}

const minutesText = (m: number) =>
  m < 60 ? `${m} хв` : `${Math.floor(m / 60)} год${m % 60 ? ` ${m % 60} хв` : ''}`

/**
 * Every open thread where a person must answer. Read page by page to the end: needsReply also stays on the ones the
 * assistant answered itself, and a limit would fill up with those and hide a buyer who really waits.
 */
async function waitingThreads(payload: Payload): Promise<ChatThread[]> {
  const waiting: ChatThread[] = []
  for (let page = 1; ; page++) {
    const { docs, hasNextPage } = await payload.find({
      collection: 'chat-threads',
      where: { and: [{ needsReply: { equals: true } }, { status: { equals: 'open' } }] },
      sort: ['lastMessageAt', 'id'],
      limit: 100,
      page,
      depth: 0,
      overrideAccess: true,
    })
    waiting.push(...docs.filter(waitsForPerson))
    if (!hasNextPage) return waiting
  }
}

export async function remindUnansweredChats(payload: Payload): Promise<{ reminded: number }> {
  const s = await chatSettings(payload)
  if (!s.enabled || !workingNow(s)) return { reminded: 0 }
  const now = new Date()
  let reminded = 0
  for (const t of await waitingThreads(payload)) {
    const buyer = (t.messages ?? []).filter((m) => m.from === 'buyer').at(-1)
    if (!buyer) continue
    const buyerAt = new Date(buyer.at)
    const waited = waitingMinutes(s, buyerAt, now)
    if (!dueReminder(waited, buyerAt, t.remindedAt ? new Date(t.remindedAt) : null, now)) continue
    const link = `${siteUrl()}/admin/collections/chat-threads/${t.id}`
    const quote = buyer.text.length > 200 ? `${clip(buyer.text, 200)}…` : buyer.text
    const reached = await postToManagers(
      payload,
      t,
      `⏰ <b>Чат без відповіді ${minutesText(waited)}</b> — ${esc(t.name)}, ${esc(t.contact)}:\n«${esc(quote)}»\n\nВідповідайте реплаєм на це повідомлення або в адмінці: ${esc(link)}`,
      buyer.at,
    )
    // Telegram refused it: the next run tries again, not an hour later
    if (!reached) continue
    await changeThread(payload, t.id, () => ({ remindedAt: now.toISOString() }))
    reminded++
  }
  return { reminded }
}
