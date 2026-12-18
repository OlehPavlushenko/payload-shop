// What «Повернути як було» writes for one «Історія змін» row (lib/changeLogRevert.server runs it), as a pure function
// so the money and stock rules are tested (tests/int/changeLogRevert.int.spec.ts):
// - only the row's plain fields (`path` set by lib/changeLog.server) not rolled back yet (`revertedAt`);
// - a field changed again after this row is refused (rolling back would silently drop the later change);
// - stock goes back by the change only: current + was − now (lib/stock mergeStock), so later sales stay — for a
//   product through keepSoldStock (inventory = was over inventoryBase = now), for a variant computed here;
// - a product with variants keeps its price from the variants (refused); no empty price or name; an old price must
//   stay above the price (lib/products/quickPrice oldPriceError).
// No imports beyond pure helpers.
import { formatUAH } from '@/lib/currency'
import { OLD_PRICE_MESSAGE, oldPriceError } from '@/lib/products/quickPrice'
import { mergeStock } from '@/lib/stock'

export type RevertItem = {
  label: string
  from: string
  to: string
  path?: string
  was?: unknown
  now?: unknown
  /** set once this field was rolled back from this row */
  revertedAt?: string
}

type Plan =
  | { ok: true; data: Record<string, unknown>; said: string[]; paths: string[] }
  | { ok: false; message: string }

const PRICES = new Set(['priceInUAH', 'compareAtPriceInUAH'])
const NEVER_EMPTY = new Set(['priceInUAH', 'title'])

/** The rows of a change-log entry that can still be put back. */
export const revertible = (changes: unknown): RevertItem[] =>
  (Array.isArray(changes) ? (changes as RevertItem[]) : []).filter(
    (c) => typeof c?.path === 'string' && c.path !== '' && !c.revertedAt,
  )

const get = (doc: Record<string, unknown>, path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>(
      (o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined),
      doc,
    )

/** Sets a dotted path («meta.title») in a plain data object. */
function put(data: Record<string, unknown>, path: string, value: unknown) {
  const keys = path.split('.')
  let o = data
  for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Record<string, unknown>
  o[keys[keys.length - 1]] = value
}

const norm = (x: unknown) => (x === undefined || x === null || x === '' ? null : x)
const same = (a: unknown, b: unknown) => JSON.stringify(norm(a)) === JSON.stringify(norm(b))

export function planRevert(input: {
  collection: 'products' | 'variants'
  changes: unknown
  current: Record<string, unknown>
}): Plan {
  const { collection, current } = input
  const all = Array.isArray(input.changes) ? (input.changes as RevertItem[]) : []
  const items = revertible(all)
  if (!items.length)
    return {
      ok: false,
      message: all.some((c) => c?.revertedAt)
        ? 'Цю зміну вже повернуто.'
        : 'Статус, фото, категорії й опис повертають у самому товарі.',
    }

  const data: Record<string, unknown> = {}
  const said: string[] = []
  for (const c of items) {
    const path = c.path!
    if (path === 'inventory') {
      const was = Number(c.was) || 0
      const now = Number(c.now) || 0
      const back = mergeStock(Number(current.inventory) || 0, was, now)
      if (collection === 'products') {
        data.inventory = was
        data.inventoryBase = now
      } else data.inventory = back
      said.push(`залишок ${back} шт.`)
      continue
    }
    if (collection === 'products' && PRICES.has(path) && current.enableVariants)
      return { ok: false, message: 'У товару з варіантами ціни повертаються у варіантах.' }
    if (!same(get(current, path), c.now))
      return {
        ok: false,
        message: `Після цієї зміни «${c.label}» міняли ще раз — поверніть пізнішу зміну або змініть у товарі.`,
      }
    if (norm(c.was) === null && NEVER_EMPTY.has(path))
      return { ok: false, message: `«${c.label}» порожньою не повертаємо — змініть у товарі.` }
    put(data, path, norm(c.was))
    const label = c.label.toLowerCase()
    said.push(
      norm(c.was) === null
        ? `${label} — порожньо`
        : PRICES.has(path)
          ? `${label} ${formatUAH(Number(c.was))}`
          : `${label} «${c.from}»`,
    )
  }

  // An old price must stay above the price (the shop hides it otherwise)
  if ('priceInUAH' in data || 'compareAtPriceInUAH' in data) {
    const price = Number('priceInUAH' in data ? data.priceInUAH : current.priceInUAH) || 0
    const old =
      'compareAtPriceInUAH' in data ? data.compareAtPriceInUAH : current.compareAtPriceInUAH
    if (oldPriceError(norm(old) === null ? null : Number(old), price))
      return { ok: false, message: OLD_PRICE_MESSAGE }
  }
  return { ok: true, data, said, paths: items.map((c) => c.path!) }
}
