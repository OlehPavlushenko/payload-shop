// The manager's calls to a buyer who didn't finish (in «Незавершені»): each attempt's outcome — no answer, call
// later (when: the row hides from «Потрібно опрацювати» till then), agreed, declined (why) — kept as a short log
// on the checkout draft (contactLog) or on the order (recovery.log). agreed / declined close the row. Plain
// TypeScript, shared by the endpoints (collections/CheckoutDrafts, collections/Orders/endpoints) and the admin
// view (components/admin/Recovery).

export type ContactOutcome = 'no_answer' | 'later' | 'agreed' | 'declined'
export type ContactEntry = { at: string; outcome: ContactOutcome; note?: string; until?: string }

export const CONTACT_OUTCOMES: Record<ContactOutcome, string> = {
  no_answer: 'Не відповів',
  later: 'Передзвонити пізніше',
  agreed: 'Домовились',
  declined: 'Відмовився',
}
export const DECLINE_REASONS = ['Дорого', 'Доставка', 'Передумав', 'Купив деінде', 'Інше']

/** A checked entry from a request body, or null. */
export function readContact(b: unknown): ContactEntry | null {
  const c = (b ?? {}) as { outcome?: string; note?: string; until?: string }
  if (!c.outcome || !(c.outcome in CONTACT_OUTCOMES)) return null
  const until =
    c.outcome === 'later' && c.until && !Number.isNaN(Date.parse(c.until))
      ? new Date(c.until).toISOString()
      : undefined
  return {
    at: new Date().toISOString(),
    outcome: c.outcome as ContactOutcome,
    ...(c.note?.trim() ? { note: String(c.note).trim().slice(0, 500) } : {}),
    ...(until ? { until } : {}),
  }
}

export const asLog = (v: unknown): ContactEntry[] =>
  Array.isArray(v) ? (v as ContactEntry[]).slice(-30) : []
/** agreed / declined close the row. */
export const closes = (o: ContactOutcome) => o === 'agreed' || o === 'declined'
