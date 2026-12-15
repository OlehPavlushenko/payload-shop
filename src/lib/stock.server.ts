// Stock changes that must not overlap: the shop is one Node process, so a process-wide queue (oneAtATime) runs
// checkouts, cancellations and refunds one after another — a cancel that puts goods back can't overwrite a checkout
// taking them off at the same moment. takeStock / putBackStock (placeOrder, the order edit: already inside the queue) and returnStock
// (cancel, refund; it queues itself) read what is stored now and write the new number. When a product or variant
// drops to LOW_STOCK pieces or fewer, the managers get one Telegram alert (event «lowStock» in «Оформлення й
// доставка → Менеджерам»). Uses the Payload Local API, lib/stock (LOW_STOCK), lib/notify.server.
import type { Payload } from 'payload'

import { notify } from '@/lib/notify.server'
import { getServerSideURL } from '@/utilities/getURL'

import { LOW_STOCK } from './stock'

let queue: Promise<unknown> = Promise.resolve()

/** Runs fn after everything queued before it (an error doesn't stop the next). Don't call it from inside fn. */
export function oneAtATime<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn)
  queue = run.catch(() => {})
  return run
}

export type StockItem = { collection: 'products' | 'variants'; id: number; qty: number }

/** Each product / variant once, its quantities summed. */
function merged(items: StockItem[]): StockItem[] {
  const byDoc = new Map<string, StockItem>()
  for (const s of items) {
    const k = `${s.collection}/${s.id}`
    const cur = byDoc.get(k)
    if (cur) cur.qty += s.qty
    else byDoc.set(k, { ...s })
  }
  return [...byDoc.values()]
}

type StockDoc = {
  inventory?: number | null
  title?: string | null
  product?: number | { id: number; title?: string | null } | null
}

// `note`: what the «Історія змін» shows as the source («Замовлення №1014», «Скасування №1014»: lib/changeLog.server)
async function change(payload: Payload, items: StockItem[], sign: 1 | -1, note?: string) {
  const low: { title: string; left: number; product: number }[] = []
  for (const s of merged(items)) {
    try {
      const doc = (await payload.findByID({
        collection: s.collection,
        id: s.id,
        depth: 1,
        overrideAccess: true,
        draft: false,
      })) as StockDoc
      const before = doc.inventory ?? 0
      const after = Math.max(0, before + sign * s.qty)
      await payload.update({
        collection: s.collection,
        id: s.id,
        data: { inventory: after },
        overrideAccess: true,
        context: note ? { changeSource: { kind: 'order', note } } : undefined,
      })
      if (sign < 0 && before > LOW_STOCK && after <= LOW_STOCK) {
        const product =
          s.collection === 'products'
            ? { id: s.id, title: doc.title }
            : typeof doc.product === 'object' && doc.product
              ? doc.product
              : null
        const title =
          s.collection === 'variants'
            ? `${product?.title ?? 'Товар'} — ${doc.title ?? ''}`.replace(/ — $/, '')
            : (doc.title ?? 'Товар')
        if (product) low.push({ title, left: after, product: product.id })
      }
    } catch (e) {
      payload.logger.error(`stock ${s.collection}/${s.id}: ${(e as Error).message}`)
    }
  }
  for (const l of low) {
    void notify(payload, 'lowStock', {
      title: l.left === 0 ? '⚠️ Товар закінчився' : '⚠️ Товар закінчується',
      lines: [
        ['Товар', l.title],
        ['Залишилось', `${l.left} шт.`],
      ],
      buttons: [
        ['Відкрити товар', `${getServerSideURL()}/admin/collections/products/${l.product}`],
      ],
    })
  }
}

/** Takes the quantities off stock. Call it from inside oneAtATime (placeOrder is). */
export const takeStock = (payload: Payload, items: StockItem[], note?: string) =>
  change(payload, items, -1, note)

/** Puts the quantities back from inside oneAtATime (an edited order that holds fewer pieces now). */
export const putBackStock = (payload: Payload, items: StockItem[], note?: string) =>
  change(payload, items, 1, note)

/** Puts the quantities back (a cancelled or refunded order). Queues itself. */
export const returnStock = (payload: Payload, items: StockItem[], note?: string) =>
  oneAtATime(() => change(payload, items, 1, note))
