// Subscriptions' shared pieces (app «subscriptions»): Kyiv days (daysUntil, dayUk, a day stored at noon UTC), the
// shop's subscription rules, the buyer's signed link /subscription/<id>.<sig> (subPath / subLink / subByKey: HMAC with
// PAYLOAD_SECRET, no login needed), a timeline event and a fresh reminder cycle. Uses lib/dates, lib/sign.server.
import { hmac } from '@/lib/sign.server'
import type { Payload } from 'payload'
import type { Subscription } from '@/payload-types'
import { KYIV_TZ, kyivDay } from '@/lib/dates'
import { timingSafeEqualStr } from './http.server'
import { pluralUk } from './plural'
import { siteUrl } from './checkout/drafts.server'
import { subRulesOf, type SubRules } from './subscriptions'

export const idOf = (v: unknown) =>
  v && typeof v === 'object' ? (v as { id: number }).id : ((v as number | null | undefined) ?? null)

// ── Days (Kyiv) ──────────────────────────────────────────────────────────────────────────────────────
export const DAY = 86_400_000
export { kyivDay }
export const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)
/** Whole days from today (Kyiv) to the date: 0 = today, negative = past. */
export const daysUntil = (date: string | null | undefined) =>
  date
    ? Math.round(
        (Date.parse(`${kyivDay(date)}T00:00:00Z`) - Date.parse(`${kyivDay()}T00:00:00Z`)) / DAY,
      )
    : 0
/** A day stored at noon UTC (the same day in Kyiv and anywhere around it). */
export const dateOf = (day: string) => `${day}T12:00:00.000Z`
export const dayUk = (date: string | null | undefined) =>
  date
    ? new Date(date).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        timeZone: KYIV_TZ,
      })
    : ''
export const inDays = (n: number) =>
  n <= 0 ? 'сьогодні' : n === 1 ? 'завтра' : `через ${n} ${pluralUk(n, ['день', 'дні', 'днів'])}`

export async function subRules(payload: Payload): Promise<SubRules> {
  const s = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  return subRulesOf(s.subscriptions)
}

// ── The buyer's link ─────────────────────────────────────────────────────────────────────────────────
export const sig = (id: number) => hmac(`subscription:${id}`, 'base64url').slice(0, 22)
export const subPath = (id: number) => `/subscription/${id}.${sig(id)}`
export const subLink = (id: number) => `${siteUrl()}${subPath(id)}`

/** The subscription a link points at, or null (a wrong signature too). */
export async function subByKey(payload: Payload, key: unknown): Promise<Subscription | null> {
  const m = String(key ?? '').match(/^(\d{1,9})\.([\w-]{22})$/)
  if (!m || !timingSafeEqualStr(m[2], sig(Number(m[1])))) return null
  return (await payload
    .findByID({ collection: 'subscriptions', id: Number(m[1]), depth: 0, overrideAccess: true })
    .catch(() => null)) as Subscription | null
}

export type Event = NonNullable<Subscription['timeline']>[number]
export const event = (
  sub: Pick<Subscription, 'timeline'>,
  kind: string,
  note: string,
  by = 'Покупець',
): Event[] => [...(sub.timeline ?? []), { at: new Date().toISOString(), kind, note, by }].slice(-80)

export const NO_CYCLE = { remindedAt: null, dayRemindedAt: null, needsCall: false }
