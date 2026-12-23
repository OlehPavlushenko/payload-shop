// The guest admin's seal (lib/guest): after start nothing in this process can write or send. It refuses to start where it
// doesn't belong: without the made-up owner, or with a real service's key in the environment. Payload's Local API writes
// throw first (an upload would otherwise leave its file on the disk before the database refuses), letters go nowhere;
// the adapter methods that write throw the guest message (403, shown to the visitor), except Payload's own preferences, which pages
// save while they are drawn: those answer as if saved, and carts, which live in memory. Under it SQLite is set to query_only, so raw SQL fails too; a
// client transaction would open a second connection without that setting, so it is refused. Uses the Payload db adapter.
import { sql } from '@payloadcms/db-sqlite'
import { APIError, type Payload } from 'payload'

import { drizzleOf, isSqlite } from '@/lib/db/sqlite.server'
import { GUEST_EMAIL, GUEST_MESSAGE } from '@/lib/guest'
import { guestCarts } from '@/lib/guestCarts.server'

/** Every method of the adapter that writes. */
export const WRITES = [
  'create',
  'createGlobal',
  'createGlobalVersion',
  'createVersion',
  'deleteMany',
  'deleteOne',
  'deleteVersions',
  'updateGlobal',
  'updateGlobalVersion',
  'updateJobs',
  'updateMany',
  'updateOne',
  'updateVersion',
  'upsert',
] as const

/** The Local API's operations that write (or prepare a letter). */
export const LOCAL_WRITES = [
  'create',
  'delete',
  'duplicate',
  'forgotPassword',
  'login',
  'resetPassword',
  'restoreGlobalVersion',
  'restoreVersion',
  'unlock',
  'update',
  'updateGlobal',
  'verifyEmail',
] as const

// A copy for guests has no business with these
const REAL_KEYS = `WAYFORPAY_SECRET_KEY TELEGRAM_BOT_TOKEN CHECKBOX_LICENSE_KEY NOVA_POSHTA_API_KEY
  SENDPULSE_CLIENT_SECRET ANTHROPIC_API_KEY TURBOSMS_TOKEN SMTP_PASS`.split(/\s+/)

const refuse = () => {
  throw new APIError(GUEST_MESSAGE, 403, null, true)
}

type Adapter = (args: WriteArgs) => Promise<unknown>
type WriteArgs = { collection?: string; data?: Record<string, unknown>; id?: number | string }

/** Closes the database for writing until the process ends. Throws when it can't (the guest copy must not start open). */
export async function sealDb(payload: Payload): Promise<void> {
  if (!isSqlite(payload)) throw new Error('GUEST_ADMIN works on SQLite only')
  const keys = REAL_KEYS.filter((k) => process.env[k])
  if (keys.length) throw new Error(`GUEST_ADMIN on a shop with real keys: ${keys.join(', ')}`)
  const { docs } = await payload.find({
    collection: 'users',
    where: { email: { equals: GUEST_EMAIL } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  if (!docs[0]?.roles?.includes('admin'))
    throw new Error(`GUEST_ADMIN: not a demo copy (no owner ${GUEST_EMAIL}, see pnpm demo:shop)`)

  const api = payload as unknown as Record<string, unknown>
  for (const name of LOCAL_WRITES) {
    const own = api[name]
    if (typeof own !== 'function') throw new Error(`GUEST_ADMIN: no Local API method ${name}`)
    // Preferences and carts go on to the adapter below, which answers as if they were saved
    api[name] = async (args: WriteArgs = {}) =>
      args.collection === 'payload-preferences' ||
      (args.collection === 'carts' && (name === 'create' || name === 'update'))
        ? own.call(payload, args)
        : refuse()
  }
  api.sendEmail = async () => undefined

  const db = payload.db as unknown as Record<string, unknown>
  for (const name of WRITES) {
    if (typeof db[name] !== 'function') throw new Error(`GUEST_ADMIN: no adapter method ${name}`)
    db[name] = async (args: WriteArgs = {}) => {
      if (args.collection === 'payload-preferences') return { id: args.id ?? 0, ...args.data }
      return refuse()
    }
  }
  // Carts live in memory (lib/guestCarts.server); the made-up ones are still read from the database
  const carts = guestCarts()
  const closed = { create: db.create, updateOne: db.updateOne } as Record<string, Adapter>
  const read = (db.findOne as Adapter).bind(db)
  db.create = async (a: WriteArgs) =>
    a.collection === 'carts' ? (carts.create(a) ?? refuse()) : closed.create(a)
  db.updateOne = async (a: WriteArgs) =>
    a.collection === 'carts' ? (carts.updateOne(a) ?? refuse()) : closed.updateOne(a)
  db.findOne = async (a: WriteArgs) =>
    (a.collection === 'carts' ? carts.findOne(a) : null) ?? read(a)

  const client = db.client as { transaction: unknown }
  client.transaction = async () => refuse()
  await drizzleOf(payload).run(sql`PRAGMA query_only = ON`)
  const [row] = await drizzleOf(payload).all<{ query_only?: number }>(sql`PRAGMA query_only`)
  if (Number(row?.query_only) !== 1) throw new Error('GUEST_ADMIN: SQLite is still writable')
}
