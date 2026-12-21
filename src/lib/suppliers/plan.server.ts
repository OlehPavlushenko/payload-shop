// Supplier price updates, step 2: the list's rows matched to what we sell (products without variants and variants, by
// SKU and — if the record allows — by name), the new prices and stock worked out, big jumps held as «підозрілі»,
// goods missing from the list, rows without a price, new draft products to create. Writes nothing. Payload Local API.
import type { Payload } from 'payload'

import { categoryIndex, MAX_NEW, type NewProduct } from './create.server'
import type { SupplierRow } from './parse.server'
import { norm, normSku, retailPrice, type Change, type Plan, type SupplierDoc } from './kit'

type Target = {
  key: string
  kind: 'product' | 'variant'
  id: number
  productId: number
  title: string
  sku: string | null
  price: number | null
  stock: number
}

/** Every product (without variants) and variant we sell, with the keys to find them by. */
async function catalogue(payload: Payload): Promise<Target[]> {
  const [products, variants, options] = await Promise.all([
    payload.find({
      collection: 'products',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { title: true, sku: true, priceInUAH: true, inventory: true, enableVariants: true },
    }),
    payload.find({
      collection: 'variants',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: {
        product: true,
        options: true,
        sku: true,
        priceInUAH: true,
        inventory: true,
        title: true,
      },
    }),
    payload.find({
      collection: 'variantOptions',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { label: true },
    }),
  ])
  const label = new Map(options.docs.map((o) => [o.id, o.label]))
  const byId = new Map(products.docs.map((p) => [p.id, p]))
  const out: Target[] = []
  for (const p of products.docs) {
    if (p.enableVariants) continue
    out.push({
      key: `p:${p.id}`,
      kind: 'product',
      id: p.id,
      productId: p.id,
      title: p.title,
      sku: p.sku || null,
      price: p.priceInUAH ?? null,
      stock: p.inventory ?? 0,
    })
  }
  for (const v of variants.docs) {
    const pid = typeof v.product === 'object' ? v.product.id : v.product
    const p = byId.get(pid)
    if (!p?.enableVariants) continue
    const opts = (v.options ?? [])
      .map((o) => label.get(typeof o === 'object' ? o.id : o))
      .filter(Boolean)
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
export async function buildPlan(
  payload: Payload,
  s: SupplierDoc,
  rows: SupplierRow[],
  format: string,
): Promise<Plan & { seen: string[] }> {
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
    const t =
      (r.sku && bySku.get(normSku(r.sku))) ||
      (s.matchByName && r.name ? byName.get(norm(r.name)) : undefined)
    if (!t) {
      if (r.sku || r.name) notFound.push({ sku: r.sku, name: r.name, price: r.price })
      // A new product: needs a name and a price, and no product (or earlier row) with the same name or SKU
      const name = r.name?.trim()
      const k1 = r.sku ? `s:${normSku(r.sku)}` : ''
      const k2 = `n:${norm(name)}`
      if (
        cats &&
        name &&
        r.price != null &&
        r.price > 0 &&
        !byName.has(norm(name)) &&
        !(k1 && freshKeys.has(k1)) &&
        !freshKeys.has(k2)
      ) {
        if (k1) freshKeys.add(k1)
        freshKeys.add(k2)
        const stock =
          r.stock ?? (r.available === false ? 0 : r.available === true ? whenAvailable : 0)
        const categories = [r.category, r.vendor]
          .map((n) => cats.get(norm(n))?.title)
          .filter((x): x is string => !!x)
        fresh.push({
          sku: r.sku,
          name,
          price: retailPrice(s, r.price),
          stock,
          photos: Math.min(5, r.pictures?.length ?? 0),
          categories,
          row: r,
        })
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
      changes.push({
        key,
        kind: t.kind,
        id: t.id,
        productId: t.productId,
        title: t.title,
        sku: t.sku,
        oldPrice: t.price,
        newPrice: null,
        oldStock: t.stock,
        newStock: 0,
        suspicious: false,
        missing: true,
      })
    }
  }
  return {
    format,
    rows: rows.length,
    matched: seen.size,
    unchanged,
    changes,
    notFound,
    noPrice,
    newProducts: fresh.slice(0, MAX_NEW),
    newMore: Math.max(0, fresh.length - MAX_NEW),
    seen: [...seen],
  }
}
