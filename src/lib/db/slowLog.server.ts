// Slow SQL log for diagnosis (scale test 2026-12-09): with SQL_SLOW_MS=<ms> in the server's environment every
// SQLite statement slower than that is logged with its time and the start of its text («[slow sql] 180 ms select …»).
// Off by default; switched on from payload.config onInit. Wraps the libsql client of the Payload SQLite adapter.
import type { Payload } from 'payload'

type Client = { execute: (...a: unknown[]) => Promise<unknown>; __slowLog?: boolean }

export function slowSqlLog(payload: Payload): void {
  const limit = Number(process.env.SQL_SLOW_MS)
  if (!limit || (payload.db as { name?: string }).name !== 'sqlite') return
  const client = (payload.db as unknown as { client?: Client }).client
  if (!client || client.__slowLog) return
  client.__slowLog = true
  const execute = client.execute.bind(client)
  client.execute = async (...a: unknown[]) => {
    const t = performance.now()
    try {
      return await execute(...a)
    } finally {
      const ms = performance.now() - t
      if (ms >= limit) {
        const q = a[0] as { sql?: string } | string
        const text = (typeof q === 'string' ? q : (q?.sql ?? '')).replace(/\s+/g, ' ')
        console.log(
          `[slow sql] ${Math.round(ms)} ms ${text.length > 600 ? `${text.slice(0, 300)} … ${text.slice(-280)}` : text}`,
        )
      }
    }
  }
}
