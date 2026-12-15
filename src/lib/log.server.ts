// Server error log in one format, «<тема>: <повідомлення>», through Payload's logger (levels and time stamps in the
// service journal like every other line). logError(topic, e) for a catch; logTo(topic) as `.catch(logTo('…'))` for
// background promises (instead of a silent `.catch(() => {})`). Falls back to console.error when Payload itself
// can't start. Uses payload getPayload + @payload-config.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

const text = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function logError(topic: string, e: unknown): void {
  const line = `${topic}: ${text(e)}`
  void getPayload({ config: configPromise })
    // pino: an Error under `err` keeps its stack in the journal
    .then((payload) => payload.logger.error(e instanceof Error ? { err: e, msg: line } : line))
    .catch(() => console.error(line))
}

export const logTo =
  (topic: string) =>
  (e: unknown): void =>
    logError(topic, e)
