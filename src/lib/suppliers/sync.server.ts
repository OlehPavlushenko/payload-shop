// Supplier price and stock updates: get the list (the supplier's URL or an uploaded file), read it
// (./parse.server), match its rows to our products and variants by SKU (and, if the record allows, by name), work out
// the new price (as is, or a markup on the supplier's price, rounded the chosen way) and stock, and either return the
// plan (preview in the admin) or write it. Safety: a price that jumps more than the allowed % is held back as
// «підозріла» until confirmed; goods matched last time but missing from the list now can be set to 0 (by the record).
// With «Створювати нові товари» on, rows that match nothing become draft products (./create.server).
// Each run's summary goes to suppliers.lastRun. Used by collections/Suppliers endpoints and the nightly job
// «supplierSync» (payload.config). Prices are kept in kopecks. Uses the Local API; server only.
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import type { Payload } from 'payload'

import { oneAtATime } from '@/lib/stock.server'

import { categoryIndex, createDraft, MAX_NEW, type NewProduct } from './create.server'
import { parseSupplierFile, type Columns, type Format, type SupplierRow } from './parse.server'

export type SupplierDoc = {
  id: number
  name: string
  sourceUrl?: string | null
  format?: Format | null
  columns?: Columns | null
  matchByName?: boolean | null
  updatePrice?: boolean | null
  priceMode?: 'retail' | 'markup' | null
  markup?: number | null
  rounding?: 'none' | 'uah' | 'nine' | 'ten' | null
  maxJump?: number | null
  updateStock?: boolean | null
  stockWhenAvailable?: number | null
  missing?: 'keep' | 'zero' | null
  createNew?: boolean | null
  linked?: unknown
}

export type Change = {
  key: string
  kind: 'product' | 'variant'
  id: number
  productId: number
  title: string
  sku: string | null
  oldPrice: number | null
  newPrice: number | null
  oldStock: number | null
  newStock: number | null
  /** The price moves more than the allowed % — applied only when confirmed */
  suspicious: boolean
  /** Not in the supplier list any more (stock → 0) */
  missing: boolean
}

export type Plan = {
  format: string
  rows: number
  matched: number
  unchanged: number
  changes: Change[]
  notFound: { sku: string | null; name: string | null; price: number | null }[]
  /** Rows without a usable price (when prices are updated) */
  noPrice: number
  /** Draft products to create (with «Створювати нові товари»), at most MAX_NEW; newMore = how many wait for the next run */
  newProducts: NewProduct[]
  newMore: number
}

export type RunSummary = {
  at: string
  mode: 'preview' | 'manual' | 'auto'
  source: string
  rows: number
  matched: number
  changed: number
  applied: number
  held: number
  notFound: number
  created?: number
  error?: string
}

const MAX_BYTES = 25 * 1024 * 1024
const norm = (s?: string | null) => String(s ?? '').toLowerCase().replace(/[\s ]+/g, ' ').replace(/[«»"'’ʼ]/g, '').trim()
const normSku = (s?: string | null) => String(s ?? '').toLowerCase().replace(/[\s ]/g, '')

/** Private / loopback addresses are refused on a live server (the URL is typed by staff; no reaching the VPS itself). */
export async function assertPublicUrl(raw: string) {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('Посилання має починатися з http:// або https://')
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error('Посилання має починатися з http:// або https://')
  if (process.env.NODE_ENV !== 'production' || process.env.SUPPLIER_ALLOW_PRIVATE === '1') return url
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const addrs = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address)
  const priv = (a: string) =>
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.|::1$|fc|fd|fe80:)/i.test(a) || /^172\.(1[6-9]|2\d|3[01])\./.test(a) || a === '::'
  if (addrs.some(priv)) throw new Error('Це посилання веде у внутрішню мережу сервера — так не можна.')
  return url
}

/** Downloads the supplier's list (25 MB at most, 60 s). */
export async function fetchSource(raw: string): Promise<{ buf: Buffer; name: string }> {
  const url = await assertPublicUrl(raw.trim())
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000), redirect: 'follow', headers: { 'User-Agent': 'ShopPriceSync/1.0' } })
  if (!res.ok) throw new Error(`Постачальник відповів помилкою ${res.status}. Перевірте посилання.`)
  const len = Number(res.headers.get('content-length') || 0)
  if (len > MAX_BYTES) throw new Error('Файл більший за 25 МБ.')
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > MAX_BYTES) throw new Error('Файл більший за 25 МБ.')
  return { buf, name: url.pathname.split('/').pop() || 'feed' }
}

/** The supplier's price (hryvnias) → our price in kopecks by the record's rule. */
export function retailPrice(s: Pick<SupplierDoc, 'priceMode' | 'markup' | 'rounding'>, supplierPrice: number): number {
  let uah = s.priceMode === 'markup' ? supplierPrice * (1 + (s.markup ?? 0) / 100) : supplierPrice
  switch (s.rounding ?? 'uah') {
    case 'uah':
      uah = Math.round(uah)
      break
    case 'ten':
      uah = Math.round(uah / 10) * 10
      break
    case 'nine':
      // Up to the next price ending in 9: 1 312 → 1 319, 1 320 → 1 329
      uah = Math.ceil((Math.round(uah) + 1) / 10) * 10 - 1
      break
    default:
      uah = Math.round(uah * 100) / 100
  }
  return Math.round(uah * 100)
}

type Target = { key: string; kind: 'product' | 'variant'; id: number; productId: number; title: string; sku: string | null; price: number | null; stock: number }

/** Every product (without variants) and variant we sell, with the keys to find them by. */
async function catalogue(payload: Payload): Promise<Target[]> {
  const [products, variants, options] = await Promise.all([
    payload.find({ collection: 'products', pagination: false, depth: 0, overrideAccess: true, select: { title: true, sku: true, priceInUAH: true, inventory: true, enableVariants: true } }),
    payload.find({ collection: 'variants', pagination: false, depth: 0, overrideAccess: true, select: { product: true, options: true, sku: true, priceInUAH: true, inventory: true, title: true } }),
    payload.find({ collection: 'variantOptions', pagination: false, depth: 0, overrideAccess: true, select: { label: true } }),
  ])
  const label = new Map(options.docs.map((o) => [o.id, o.label]))
  const byId = new Map(products.docs.map((p) => [p.id, p]))
  const out: Target[] = []
  for (const p of products.docs) {
    if (p.enableVariants) continue
    out.push({ key: `p:${p.id}`, kind: 'product', id: p.id, productId: p.id, title: p.title, sku: p.sku || null, price: p.priceInUAH ?? null, stock: p.inventory ?? 0 })
  }
  for (const v of variants.docs) {
    const pid = typeof v.product === 'object' ? v.product.id : v.product
    const p = byId.get(pid)
    if (!p?.enableVariants) continue
    const opts = (v.options ?? []).map((o) => label.get(typeof o === 'object' ? o.id : o)).filter(Boolean)
    out.push({
      key: `v:${v.id}`,
      kind: 'variant',
      id: v.id,
      productId: pid,
      title: opts.length ? `${p.title} — ${opts.join(', ')}` : v.title || p.title,
      sku: v.sku || null,
      price: v.priceInUAH ?? p.priceInUAH ?? null,
      stock: v.inventory ?? 0,
    })
  }
  return out
}

/** Matches the rows and works out what would change. Writes nothing. */
export async function buildPlan(payload: Payload, s: SupplierDoc, rows: SupplierRow[], format: string): Promise<Plan & { seen: string[] }> {
  const targets = await catalogue(payload)
  const bySku = new Map<string, Target>()
  const byName = new Map<string, Target>()
  for (const t of targets) {
    if (t.sku) bySku.set(normSku(t.sku), t)
    if (t.title) byName.set(norm(t.title), t)
  }
  const updatePrice = s.updatePrice !== false
  const updateStock = s.updateStock !== false
  const maxJump = s.maxJump ?? 50
  const whenAvailable = s.stockWhenAvailable ?? 10
  const changes: Change[] = []
  const notFound: Plan['notFound'] = []
  const fresh: NewProduct[] = []
  const freshKeys = new Set<string>()
  const cats = s.createNew ? await categoryIndex(payload) : null
  const seen = new Set<string>()
  let unchanged = 0
  let noPrice = 0
  for (const r of rows) {
    const t = (r.sku && bySku.get(normSku(r.sku))) || (s.matchByName && r.name ? byName.get(norm(r.name)) : undefined)
    if (!t) {
      if (r.sku || r.name) notFound.push({ sku: r.sku, name: r.name, price: r.price })
      // A new product: needs a name and a price, and no product (or earlier row) with the same name or SKU
      const name = r.name?.trim()
      const k1 = r.sku ? `s:${normSku(r.sku)}` : ''
      const k2 = `n:${norm(name)}`
      if (cats && name && r.price != null && r.price > 0 && !byName.has(norm(name)) && !(k1 && freshKeys.has(k1)) && !freshKeys.has(k2)) {
        if (k1) freshKeys.add(k1)
        freshKeys.add(k2)
        const stock = r.stock ?? (r.available === false ? 0 : r.available === true ? whenAvailable : 0)
        const categories = [r.category, r.vendor].map((n) => cats.get(norm(n))?.title).filter((x): x is string => !!x)
        fresh.push({ sku: r.sku, name, price: retailPrice(s, r.price), stock, photos: Math.min(5, r.pictures?.length ?? 0), categories, row: r })
      }
      continue
    }
    if (seen.has(t.key)) continue // the first row for a product wins
    seen.add(t.key)
    let newPrice: number | null = null
    if (updatePrice) {
      if (r.price != null && r.price > 0) newPrice = retailPrice(s, r.price)
      else noPrice++
    }
    let newStock: number | null = null
    if (updateStock) {
      if (r.stock != null) newStock = r.stock
      else if (r.available === false) newStock = 0
      else if (r.available === true) newStock = t.stock > 0 ? t.stock : whenAvailable
    }
    const priceChanges = newPrice != null && newPrice !== t.price
    const stockChanges = newStock != null && newStock !== t.stock
    if (!priceChanges && !stockChanges) {
      unchanged++
      continue
    }
    const jump = priceChanges && t.price ? Math.abs(newPrice! - t.price) / t.price : 0
    changes.push({
      key: t.key,
      kind: t.kind,
      id: t.id,
      productId: t.productId,
      title: t.title,
      sku: t.sku,
      oldPrice: t.price,
      newPrice: priceChanges ? newPrice : null,
      oldStock: t.stock,
      newStock: stockChanges ? newStock : null,
      suspicious: jump * 100 > maxJump,
      missing: false,
    })
  }
  // Goods matched by an earlier run but absent now
  if (updateStock && s.missing === 'zero' && Array.isArray(s.linked)) {
    const byKey = new Map(targets.map((t) => [t.key, t]))
    for (const key of s.linked as string[]) {
      const t = byKey.get(key)
      if (!t || seen.has(key) || t.stock === 0) continue
      changes.push({ key, kind: t.kind, id: t.id, productId: t.productId, title: t.title, sku: t.sku, oldPrice: t.price, newPrice: null, oldStock: t.stock, newStock: 0, suspicious: false, missing: true })
    }
  }
  return { format, rows: rows.length, matched: seen.size, unchanged, changes, notFound, noPrice, newProducts: fresh.slice(0, MAX_NEW), newMore: Math.max(0, fresh.length - MAX_NEW), seen: [...seen] }
}

/** Writes the changes (suspicious ones only when confirmed). Returns how many were written and held back. */
export async function applyPlan(payload: Payload, plan: Plan, includeSuspicious: boolean): Promise<{ applied: number; held: number; failed: number }> {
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
    if (c.newPrice != null && c.kind === 'variant') (data as Record<string, unknown>).priceInUAHEnabled = true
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
export async function createNewProducts(payload: Payload, plan: Plan): Promise<{ created: number; failed: number; keys: string[] }> {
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
  opts: { mode: RunSummary['mode']; file?: { buf: Buffer; name: string }; includeSuspicious?: boolean },
): Promise<{ plan?: Plan; summary: RunSummary }> {
  const source = opts.file ? `файл ${opts.file.name}` : s.sourceUrl || ''
  const summary: RunSummary = { at: new Date().toISOString(), mode: opts.mode, source, rows: 0, matched: 0, changed: 0, applied: 0, held: 0, notFound: 0 }
  try {
    if (!opts.file && !s.sourceUrl) throw new Error('Вкажіть посилання на прайс постачальника або завантажте файл.')
    const src = opts.file ?? (await fetchSource(s.sourceUrl!))
    const { format, rows } = await parseSupplierFile(src.buf, src.name, s.format ?? 'auto', s.columns ?? {})
    if (!rows.length) throw new Error('У файлі не знайдено жодного товару.')
    const { seen, ...plan } = await buildPlan(payload, s, rows, format)
    Object.assign(summary, { rows: plan.rows, matched: plan.matched, changed: plan.changes.length, notFound: plan.notFound.length })
    if (opts.mode !== 'preview') {
      const r = await applyPlan(payload, plan, !!opts.includeSuspicious)
      summary.applied = r.applied
      summary.held = r.held
      const n = await createNewProducts(payload, plan)
      summary.created = n.created
      const failed = r.failed + n.failed
      if (failed) summary.error = `Не вдалося записати ${failed} змін (подробиці в журналі сервера).`
      // Remember what this supplier covers, for «немає в прайсі → 0» next time
      await payload.update({ collection: 'suppliers', id: s.id, data: { linked: [...seen, ...n.keys], lastRun: summary } as never, overrideAccess: true, context: { supplierSync: true } })
    }
    return { plan, summary }
  } catch (e) {
    summary.error = (e as Error).message
    if (opts.mode !== 'preview') await payload.update({ collection: 'suppliers', id: s.id, data: { lastRun: summary } as never, overrideAccess: true, context: { supplierSync: true } }).catch(() => {})
    return { summary }
  }
}
