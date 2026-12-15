// «Відгук після отримання» (shared, pure): when to ask a buyer for a review — `afterDays` after the order was received
// («Отримане»: orders.reviewAsk.receivedAt, else the order's last change), not when it is too old to ask. Also the
// signed link's reference format (lib/reviewAsk.server signs). Plain TypeScript.

const DAY = 86_400_000
export const DEFAULT_AFTER_DAYS = 12
/** Past this many days after receiving, nobody is asked any more (the job was off, an old order). */
export const ASK_UNTIL_DAYS = 45

/** 'wait' (too early), 'ask' or 'late' (never ask). */
export function reviewAskState(
  receivedAt: string | null | undefined,
  now: Date,
  afterDays = DEFAULT_AFTER_DAYS,
): 'wait' | 'ask' | 'late' {
  const at = Date.parse(receivedAt ?? '')
  if (!Number.isFinite(at)) return 'wait'
  const days = (now.getTime() - at) / DAY
  if (days > ASK_UNTIL_DAYS) return 'late'
  return days >= Math.max(1, afterDays) ? 'ask' : 'wait'
}

/** The review link's reference: «<order number>.<signature>». */
export const REVIEW_REF = /^(\d{1,9})\.([0-9a-f]{16})$/
