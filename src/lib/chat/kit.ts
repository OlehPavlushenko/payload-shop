// Site chat helpers shared by lib/chat.server (buyers) and lib/chat/managers.server (managers, Telegram): the
// Telegram message refs of a thread, the message length limit and its cleaning. No imports.

/** A Telegram message: chat id + message id. */
export type TgRef = { c: number; m: number }

export const MAX_TEXT = 1000
/** The Telegram messages of a thread message, «chat:message[,chat:message…]» (lib/chat.server stores them in tg). */
export const tgKeys = (refs: TgRef[]) => refs.map((r) => `${r.c}:${r.m}`).join(',')
/** A message text: no \r, trimmed, at most MAX_TEXT characters. */
export const cleanText = (v: unknown) =>
  String(v ?? '')
    .replace(/\r/g, '')
    .trim()
    .slice(0, MAX_TEXT)
