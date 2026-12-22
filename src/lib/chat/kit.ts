// Site chat helpers shared by lib/chat.server (buyers) and lib/chat/managers.server (managers, Telegram): the
// Telegram message refs of a thread, the assistant's name, the message length limit and its cleaning. No imports.

/** The assistant's name in the thread (here, so nobody loads the Claude SDK for it). */
export const AI_NAME = 'AI-помічник'

/**
 * A Telegram message of a thread: chat id + message id. k: the conversation's card, a call for a person (ping) or
 * another note; none — a message from before the cards. at — when sent, last — when the buyer's newer lines were
 * added to it, from — the time of the first buyer line it quotes.
 */
export type TgRef = {
  c: number
  m: number
  k?: 'card' | 'ping' | 'note'
  at?: string
  last?: string
  from?: string
}

export const MAX_TEXT = 1000
/** A message text: no \r, trimmed, at most MAX_TEXT characters. */
export const cleanText = (v: unknown) =>
  String(v ?? '')
    .replace(/\r/g, '')
    .trim()
    .slice(0, MAX_TEXT)
