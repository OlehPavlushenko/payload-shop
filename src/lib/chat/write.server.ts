// The one way to change a chat thread: changeThread reads it afresh and saves, one change of a thread at a time. The
// buyer's lines, managers' answers, the assistant and the Telegram refs (tgMessages) are written from different places
// at once, and an update saves whole lists — from an older copy it would drop what another one had just added. Never
// wait for Telegram or the AI inside `change`. Used by lib/chat.server, chat/managers.server, chat/telegram.server,
// lib/chatRemind.server. Payload Local API.
import type { Payload } from 'payload'

import type { ChatThread } from '@/payload-types'

type Data = Partial<Omit<ChatThread, 'id' | 'createdAt' | 'updatedAt'>>

const queues = new Map<string, Promise<unknown>>()
/** Runs the jobs with the same key one after another. */
export function oneByOne<T>(key: string, job: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) ?? Promise.resolve()).then(job, job)
  queues.set(key, next)
  const done = () => {
    if (queues.get(key) === next) queues.delete(key)
  }
  next.then(done, done)
  return next
}

export const readThreadDoc = (payload: Payload, id: number) =>
  payload.findByID({
    collection: 'chat-threads',
    id,
    depth: 0,
    overrideAccess: true,
    disableErrors: true,
  })

/** Saves what `change` makes of the fresh thread; null — no such thread, or `change` had nothing to save. */
export const changeThread = (
  payload: Payload,
  id: number,
  change: (t: ChatThread) => Data | null,
): Promise<ChatThread | null> =>
  oneByOne(`write:${id}`, async () => {
    const t = await readThreadDoc(payload, id)
    const data = t && change(t)
    if (!data) return null
    return payload.update({ collection: 'chat-threads', id, depth: 0, overrideAccess: true, data })
  })
