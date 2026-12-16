// Small helpers shared by the shop's Payload endpoints (collections/*/endpoints, lib/*/adminEndpoints): one answer
// shape { ok, message } for errors, the JSON body read safely, readers for its values (int / str / ids: null or []
// when missing or wrong, so the endpoint answers 400 itself), and the «:id» route param checked as a whole number
// (null otherwise, so a bad id is a 404 instead of a Local API error). Plain TypeScript (Payload's PayloadRequest).
import type { PayloadRequest } from 'payload'

/** An error answer: { ok: false, message } with the status. */
export const fail = (message: string, status = 400) =>
  Response.json({ ok: false, message }, { status })

/** The request's JSON body as an object ({} when there is none or it isn't JSON). */
export async function jsonBody<T extends object = Record<string, unknown>>(
  req: PayloadRequest,
): Promise<Partial<T>> {
  const b = await req.json?.().catch(() => null)
  return b && typeof b === 'object' && !Array.isArray(b) ? (b as Partial<T>) : {}
}

/** A whole number within [min, max] from a body value, else null. */
export const int = (v: unknown, min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null

/** A trimmed non-empty string up to `max` characters from a body value, else null. */
export const str = (v: unknown, max = 1000) => {
  const s = typeof v === 'string' ? v.trim() : ''
  return s && s.length <= max ? s : null
}

/** Positive whole ids from a body array, unique, at most `limit`. */
export const ids = (v: unknown, limit = 100) =>
  [...new Set((Array.isArray(v) ? v : []).map(Number))]
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, limit)

/** The «:id» route param as a positive whole number, or null. */
export function routeId(req: PayloadRequest): number | null {
  const id = Number(req.routeParams?.id)
  return Number.isInteger(id) && id > 0 ? id : null
}
