// Site chat helpers shared by lib/chat.server (buyers) and lib/chat/managers.server (managers, Telegram): the
// Telegram message refs of a thread, the assistant's name, the message length limit and its cleaning. No imports.

/** The assistant's name in the thread (here, so nobody loads the Claude SDK for it). */
export const AI_NAME = 'AI-помічник'

/**
 * A Telegram message of a thread: chat id + message id. k: the conversation's card, a call for a person (ping) or
 * another note; none — a message from before the cards. at — when sent, last — when the buyer's newer lines were
 * added to it, from — the time of the first buyer line it quotes, about — the time of the line it is about (for /kb).
 * k «call» is no message (c and m are 0): the mark that a person is needed, saved before Telegram is asked, so a call
 * that didn't get through still counts (callMark, telegram.server waitsForPerson).
 */
export type TgRef = {
  c: number
  m: number
  k?: 'card' | 'ping' | 'note' | 'call'
  at?: string
  last?: string
  from?: string
  about?: string
}

/** The refs with a fresh «a person is needed» mark (one per thread). */
export const callMark = (refs: TgRef[], at: string): TgRef[] => [
  ...refs.filter((r) => r.k !== 'call'),
  { c: 0, m: 0, k: 'call', at },
]

/** The first `max` characters, never half an emoji (Telegram refuses such a text). */
export const clip = (s: string, max: number) =>
  s.length > max ? s.slice(0, max).replace(/[\uD800-\uDBFF]$/, '') : s

export const MAX_TEXT = 1000
/** A message text: no \r, trimmed, at most MAX_TEXT characters. */
export const cleanText = (v: unknown) =>
  clip(
    String(v ?? '')
      .replace(/\r/g, '')
      .trim(),
    MAX_TEXT,
  )
