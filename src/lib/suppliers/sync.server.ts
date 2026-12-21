// Supplier price and stock updates: get the list (the supplier's URL or an uploaded file), read it
// (./parse.server), match its rows to our products and variants by SKU (and, if the record allows, by name), work out
// the new price (as is, or a markup on the supplier's price, rounded the chosen way) and stock, and either return the
// plan (preview in the admin) or write it. Safety: a price that jumps more than the allowed % is held back as
// «підозріла» until confirmed; goods matched last time but missing from the list now can be set to 0 (by the record).
// With «Створювати нові товари» on, rows that match nothing become draft products (./create.server).
// Each run's summary goes to suppliers.lastRun. Used by collections/Suppliers endpoints and the nightly job
// «supplierSync» (payload.config). Prices are kept in kopecks. The matching is ./plan.server, the shared types and
// the price rule ./kit (both re-exported here). Uses the Local API; server only.
import type { Payload } from 'payload'

import { assertPublicUrl, safeFetch } from '@/lib/safeFetch.server'
import { oneAtATime } from '@/lib/stock.server'

import { categoryIndex, createDraft } from './create.server'
import { parseSupplierFile } from './parse.server'
import { buildPlan } from './plan.server'
import type { Plan, RunSummary, SupplierDoc } from './kit'

export { buildPlan } from './plan.server'
export { retailPrice, type Change, type Plan, type RunSummary, type SupplierDoc } from './kit'

const MAX_BYTES = 25 * 1024 * 1024
// The address checks live in lib/safeFetch.server (redirects checked hop by hop, the body capped)
export { assertPublicUrl } from '@/lib/safeFetch.server'

/** Downloads the supplier's list (25 MB at most, 60 s). */
export async function fetchSource(raw: string): Promise<{ buf: Buffer; name: string }> {
  const { buf, url, status } = await safeFetch(raw, {
    maxBytes: MAX_BYTES,
    timeoutMs: 60_000,
    userAgent: 'ShopPriceSync/1.0',
  })
  if (status >= 400)
    throw new Error(`Постачальник відповів помилкою ${status}. Перевірте посилання.`)
  return { buf, name: url.pathname.split('/').pop() || 'feed' }
}

/** Writes the changes (suspicious ones only when confirmed). Returns how many were written and held back. */
export async function applyPlan(
  payload: Payload,
  plan: Plan,
  includeSuspicious: boolean,
): Promise<{ applied: number; held: number; failed: number }> {
  let applied = 0
  let held = 0
  let failed = 0
  for (const c of plan.changes) {
    if (c.suspicious && !includeSuspicious) {
      held++
      continue
    }
    // A held-back price still lets the stock through
    const data: Record<string, number> = {}
    if (c.newPrice != null) data.priceInUAH = c.newPrice
    // A variant shows its own price only with the plugin's «enabled» switch on
    if (c.newPrice != null && c.kind === 'variant')
      (data as Record<string, unknown>).priceInUAHEnabled = true
    if (c.newStock != null) data.inventory = c.newStock
    try {
      // In the stock queue (lib/stock.server), one row at a time: a checkout taking stock never interleaves with it
      await oneAtATime(() =>
        payload.update({
          collection: c.kind === 'product' ? 'products' : 'variants',
          id: c.id,
          data: data as never,
          overrideAccess: true,
          context: { supplierSync: true, disableRevalidate: true },
        }),
      )
      applied++
    } catch (e) {
      failed++
      payload.logger.error(`supplier sync: ${c.key}: ${(e as Error).message}`)
    }
  }
  return { applied, held, failed }
}

/** Creates the plan's new products as drafts. Returns how many were made and the keys to remember them by. */
export async function createNewProducts(
  payload: Payload,
  plan: Plan,
): Promise<{ created: number; failed: number; keys: string[] }> {
  if (!plan.newProducts.length) return { created: 0, failed: 0, keys: [] }
  const cats = await categoryIndex(payload)
  let created = 0
  let failed = 0
  const keys: string[] = []
  for (const p of plan.newProducts) {
    try {
      const id = await createDraft(payload, p, cats, assertPublicUrl)
      keys.push(`p:${id}`)
      created++
    } catch (e) {
      failed++
      payload.logger.error(`supplier sync: new product «${p.name}»: ${(e as Error).message}`)
    }
  }
  return { created, failed, keys }
}

/** Reads the list (file given, or the record's URL), plans and — unless only previewing — applies; records lastRun. */
export async function runSupplier(
  payload: Payload,
  s: SupplierDoc,
  opts: {
    mode: RunSummary['mode']
    file?: { buf: Buffer; name: string }
    includeSuspicious?: boolean
  },
): Promise<{ plan?: Plan; summary: RunSummary }> {
  const source = opts.file ? `файл ${opts.file.name}` : s.sourceUrl || ''
  const summary: RunSummary = {
    at: new Date().toISOString(),
    mode: opts.mode,
    source,
    rows: 0,
    matched: 0,
    changed: 0,
    applied: 0,
    held: 0,
    notFound: 0,
  }
  try {
    if (!opts.file && !s.sourceUrl)
      throw new Error('Вкажіть посилання на прайс постачальника або завантажте файл.')
    const src = opts.file ?? (await fetchSource(s.sourceUrl!))
    const { format, rows } = await parseSupplierFile(
      src.buf,
      src.name,
      s.format ?? 'auto',
      s.columns ?? {},
    )
    if (!rows.length) throw new Error('У файлі не знайдено жодного товару.')
    const { seen, ...plan } = await buildPlan(payload, s, rows, format)
    Object.assign(summary, {
      rows: plan.rows,
      matched: plan.matched,
      changed: plan.changes.length,
      notFound: plan.notFound.length,
    })
    if (opts.mode !== 'preview') {
      const r = await applyPlan(payload, plan, !!opts.includeSuspicious)
      summary.applied = r.applied
      summary.held = r.held
      const n = await createNewProducts(payload, plan)
      summary.created = n.created
      const failed = r.failed + n.failed
      if (failed)
        summary.error = `Не вдалося записати ${failed} змін (подробиці в журналі сервера).`
      // Remember what this supplier covers, for «немає в прайсі → 0» next time
      await payload.update({
        collection: 'suppliers',
        id: s.id,
        data: { linked: [...seen, ...n.keys], lastRun: summary } as never,
        overrideAccess: true,
        context: { supplierSync: true },
      })
    }
    return { plan, summary }
  } catch (e) {
    summary.error = (e as Error).message
    if (opts.mode !== 'preview')
      await payload
        .update({
          collection: 'suppliers',
          id: s.id,
          data: { lastRun: summary } as never,
          overrideAccess: true,
          context: { supplierSync: true },
        })
        .catch(() => {})
    return { summary }
  }
}
