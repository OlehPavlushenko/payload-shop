// Carts of the guest copy (lib/guest), kept in this process's memory: the copy's database is closed for writing, but a
// visitor must be able to fill a cart to see the discounts, sets and gifts work. Answers the four calls of Payload's
// database adapter a cart needs; the numbers are random, so nobody opens a neighbour's cart by counting; the oldest go
// after MAX and a restart empties all. Used by lib/guest.server sealDb. Uses node:crypto.
import { randomInt } from 'node:crypto'

const MAX = 1000
/** A cart holds product numbers and quantities; anything longer isn't a cart. */
const MAX_BYTES = 20_000

type Doc = Record<string, unknown> & { id: number }
type Args = { id?: number | string; data?: Record<string, unknown>; where?: unknown }

/** The value `key` must equal somewhere in a Payload `where` (ids and secrets are always ANDed in). */
function wanted(where: unknown, key: string): unknown {
  if (Array.isArray(where)) {
    for (const w of where) {
      const v = wanted(w, key)
      if (v !== undefined) return v
    }
    return undefined
  }
  if (!where || typeof where !== 'object') return undefined
  const own = (where as Record<string, { equals?: unknown }>)[key]
  if (own && typeof own === 'object' && 'equals' in own) return own.equals
  return wanted((where as { and?: unknown }).and, key)
}

export function guestCarts() {
  const carts = new Map<number, Doc>()
  const copy = (d: Doc) => structuredClone(d)
  const find = (a: Args) => {
    const doc = carts.get(Number(a.id ?? wanted(a.where, 'id')))
    const secret = wanted(a.where, 'secret')
    return doc && (secret === undefined || secret === doc.secret) ? doc : null
  }
  const put = (doc: Doc) => {
    if (JSON.stringify(doc).length > MAX_BYTES) return null
    carts.delete(doc.id)
    carts.set(doc.id, copy(doc))
    if (carts.size > MAX) carts.delete(carts.keys().next().value as number)
    return copy(doc)
  }
  return {
    create: (a: Args) => {
      const at = new Date().toISOString()
      return put({ createdAt: at, updatedAt: at, ...a.data, id: randomInt(1e9, 2 ** 47) })
    },
    findOne: (a: Args) => {
      const doc = find(a)
      return doc && copy(doc)
    },
    updateOne: (a: Args) => {
      const doc = find(a)
      return doc && put({ ...doc, ...a.data, id: doc.id, updatedAt: new Date().toISOString() })
    },
  }
}
