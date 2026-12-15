// Small helpers shared by the shop's Payload endpoints (collections/*/endpoints, lib/*/adminEndpoints): one answer
// shape { ok, message } for errors, the JSON body read safely, and the «:id» route param checked as a whole number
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

/** The «:id» route param as a positive whole number, or null. */
export function routeId(req: PayloadRequest): number | null {
  const id = Number(req.routeParams?.id)
  return Number.isInteger(id) && id > 0 ? id : null
}
