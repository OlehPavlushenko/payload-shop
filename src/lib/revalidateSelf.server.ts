// Drops the storefront's caches from a scheduled job. Next's revalidatePath works only inside a request: a job's call
// either throws or lands in a request that ended long ago and does nothing, so an article published by the clock would
// stay invisible. This asks the running shop itself: POST /next/revalidate on the local port (PORT, set by `next
// start` / `next dev`), with the shop's secret. Never throws; a script without a server only logs a warning.
import type { Payload } from 'payload'

export async function revalidateSelf(
  payload: Payload,
  what: { paths?: string[]; tags?: string[] },
): Promise<void> {
  const port = process.env.PORT
  const secret = process.env.PAYLOAD_SECRET
  if (!port || !secret) return
  try {
    const r = await fetch(`http://127.0.0.1:${port}/next/revalidate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': secret },
      body: JSON.stringify(what),
      signal: AbortSignal.timeout(10_000),
    })
    if (!r.ok) payload.logger.warn(`Cache not dropped after a job: ${r.status}`)
  } catch (err) {
    payload.logger.warn({ err }, 'Cache not dropped after a job')
  }
}
