// The product's variants as one table for the admin editor (components/admin/VariantsEditor): GET for any staff (a deleted product's too), POST for `content`:
//   GET  /api/products/:id/variant-matrix → { options: [{ name, values: [label] }], variants: [{ id, values: [label],
//        price, compareAt, inventory, sku, active }] } — prices in kopecks
//   POST /api/products/:id/variant-matrix { options, rows: [{ values, price, compareAt, inventory, sku, active }] }
//        → saves it the ecommerce plugin's way: variant types and options found or made by their names (so «Колір:
//        Білий» is shared between products), the product's variantTypes and enableVariants, one variant per active
//        row (created or updated, published); a row switched off stays as a draft variant (same id), a row gone from
//        the matrix is deleted unless an order has it. At most 200 rows; two rows with one SKU → 400 (lib/variantSku).
//        → { ok, saved, product: { enableVariants, variantTypes, priceInUAH } } — the form takes these over, so a
//        «Опублікувати» right after doesn't write the old values back (components/admin/ProductPublish).
// The product's own changes (enableVariants, variant types, «від …» price): with a draft pending over the published
// product they go into that draft AND into the live row's columns (the variants are live at once; a plain save would
// publish the rest of the draft silently); the staff member is passed on (req), so «Історія» names them.
// Plain names in, the plugin's collections (variantTypes, variantOptions, variants) behind. Uses the Local API.
import type { Endpoint, Payload, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import { cleanGtin, GTIN_WRONG, isGtin } from '@/lib/gtin'
import { fail, routeId } from '@/lib/api.server'
import { mergeStock } from '@/lib/stock'
import { duplicateSkus } from '@/lib/variantSku'
import { pendingDrafts } from '@/lib/products/adminList.server'

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’'ʼ]/g, '')
    .replace(/[^a-z0-9а-яіїєґ]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'option'
const key = (values: string[]) => values.map((v) => v.trim().toLowerCase()).join(' / ')
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

const MAX_ROWS = 200

// trash: a deleted product (opened read-only under /trash/:id) still has its variants — only GET reads it
const exists = (payload: Payload, id: number, trash = false) =>
  payload
    .count({ collection: 'products', where: { id: { equals: id } }, overrideAccess: true, trash })
    .then((r) => r.totalDocs > 0)

export type Option = { name: string; values: string[] }
// inventoryBase: the stock the editor showed for that row (the typed stock counts as a change to it: lib/stock mergeStock)
export type Row = {
  values: string[]
  price: number
  compareAt?: number | null
  inventory: number
  inventoryBase?: number | null
  sku?: string
  /** Left out (an import) → the variant keeps its own */
  gtin?: string
  active: boolean
}

async function read(payload: Payload, productId: number, trash = false) {
  const product = await payload.findByID({
    collection: 'products',
    id: productId,
    depth: 0,
    overrideAccess: true,
    draft: true,
    trash,
  })
  const typeIds = ((product.variantTypes ?? []) as unknown[]).map(idOf)
  const [{ docs: types }, { docs: opts }, { docs: variants }] = await Promise.all([
    payload.find({
      collection: 'variantTypes',
      where: { id: { in: typeIds.length ? typeIds : [-1] } },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'variantOptions',
      where: { variantType: { in: typeIds.length ? typeIds : [-1] } },
      sort: 'id',
      pagination: false,
      depth: 0,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'variants',
      where: { product: { equals: productId } },
      sort: 'id',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      draft: true,
    }),
  ])
  const ordered = typeIds
    .map((id) => types.find((t) => t.id === id))
    .filter((t): t is (typeof types)[number] => !!t)
  const labelOf = new Map(opts.map((o) => [o.id, o.label]))
  const typeOfOpt = new Map(opts.map((o) => [o.id, idOf(o.variantType)]))
  const usedLabels = new Map<number, string[]>()
  const rows = variants.map((v) => {
    const ids = ((v.options ?? []) as unknown[]).map(idOf)
    const values = ordered.map(
      (t) => labelOf.get(ids.find((id) => typeOfOpt.get(id) === t.id) ?? -1) ?? '',
    )
    values.forEach((val, i) => {
      const list = usedLabels.get(ordered[i].id) ?? []
      if (val && !list.includes(val)) list.push(val)
      usedLabels.set(ordered[i].id, list)
    })
    return {
      id: v.id,
      values,
      price: v.priceInUAH ?? 0,
      compareAt: v.compareAtPriceInUAH ?? null,
      inventory: v.inventory ?? 0,
      sku: v.sku ?? '',
      gtin: v.gtin ?? '',
      active: v._status !== 'draft',
    }
  })
  // Each option's values: the ones its variants use (in the type's own order), then the rest of the type's values
  const options: Option[] = ordered.map((t) => {
    const own = opts.filter((o) => idOf(o.variantType) === t.id).map((o) => o.label)
    const used = usedLabels.get(t.id) ?? []
    return {
      name: t.label,
      values: [...own.filter((l) => used.includes(l)), ...used.filter((l) => !own.includes(l))],
    }
  })
  return { product, options, variants: rows }
}

/** Saves a product's variants from plain names (the table above, or lib/migration's import): types and options by
 * name, one variant per active row, gone rows deleted unless an order has them, the product's price = the lowest. */
export async function saveVariantMatrix(
  p: Payload,
  productId: number,
  options: Option[],
  rows: Row[],
  req?: PayloadRequest,
) {
  // Who saves (for «Історія») and, with a draft pending over the published product, into that draft
  const by = req ? { req } : {}
  const pending = (await pendingDrafts(p, [productId])).has(productId)
  // The product's variant fields. The variants themselves go live at once, so the live product must follow too: with a
  // draft pending, the draft gets them (a normal save, «Історія») and the live row the same columns directly — never
  // a publish of the rest of that draft.
  const setProduct = async (data: Record<string, unknown>) => {
    await p.update({
      collection: 'products',
      id: productId,
      overrideAccess: true,
      data,
      ...by,
      ...(pending ? { draft: true } : {}),
    })
    if (!pending) return
    // The adapter rewrites arrays missing from `data` as empty (the gallery would go): write the whole live row back
    const liveRow = await p.db.findOne<{ id: number } & Record<string, unknown>>({
      collection: 'products',
      where: { id: { equals: productId } },
      ...by,
    })
    if (liveRow)
      await p.db.updateOne({
        collection: 'products',
        id: productId,
        data: { ...liveRow, ...data },
        returning: false,
        ...by,
      })
  }
  // Types and their options by name (shared across products)
  const typeIds: number[] = []
  const optionId = new Map<string, number>() // «type index / value» → option id
  for (const [i, o] of options.entries()) {
    const { docs } = await p.find({
      collection: 'variantTypes',
      where: { label: { equals: o.name } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const type =
      docs[0] ??
      (await p.create({
        collection: 'variantTypes',
        data: { label: o.name, name: slug(o.name) },
        overrideAccess: true,
      }))
    typeIds.push(type.id)
    const { docs: existing } = await p.find({
      collection: 'variantOptions',
      where: { variantType: { equals: type.id } },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    for (const v of o.values) {
      const found = existing.find((e) => e.label.trim().toLowerCase() === v.toLowerCase())
      const opt =
        found ??
        (await p.create({
          collection: 'variantOptions',
          data: { label: v, value: slug(v), variantType: type.id },
          overrideAccess: true,
        }))
      optionId.set(`${i}/${v.toLowerCase()}`, opt.id)
    }
  }
  await setProduct({ enableVariants: options.length > 0, variantTypes: typeIds })

  // Variants: active rows published, switched-off rows kept as drafts (same id: orders and carts still point to
  // them, and switching back on brings the same variant back); rows gone from the matrix are deleted unless an
  // order has them (then a draft)
  const current = await read(p, productId)
  const byKey = new Map(current.variants.map((v) => [key(v.values), v]))
  const keep = new Set<number>()
  for (const r of rows) {
    const ids = r.values
      .map((v, i) => optionId.get(`${i}/${String(v).trim().toLowerCase()}`))
      .filter((x): x is number => !!x)
    if (ids.length !== options.length) continue
    const data = {
      product: productId,
      options: ids,
      priceInUAHEnabled: true,
      priceInUAH: Math.max(0, Math.round(Number(r.price) || 0)),
      compareAtPriceInUAH: Number(r.compareAt) > 0 ? Math.round(Number(r.compareAt)) : null,
      inventory: 0,
      sku: String(r.sku ?? '').slice(0, 64),
      ...(r.gtin === undefined ? {} : { gtin: cleanGtin(r.gtin) || null }),
      _status: r.active ? ('published' as const) : ('draft' as const),
    }
    const was = byKey.get(key(r.values))
    if (!was && !r.active) continue
    // An order placed while the table was open is not undone by saving it
    data.inventory = mergeStock(
      was?.inventory ?? 0,
      Number(r.inventory) || 0,
      was ? r.inventoryBase : null,
    )
    const saved = was
      ? await p.update({ collection: 'variants', id: was.id, data, overrideAccess: true, ...by })
      : await p.create({ collection: 'variants', data, overrideAccess: true, ...by })
    keep.add(saved.id)
  }
  for (const v of current.variants) {
    if (keep.has(v.id)) continue
    const { totalDocs } = await p.count({
      collection: 'orders',
      where: { 'items.variant': { equals: v.id } },
      overrideAccess: true,
    })
    if (totalDocs)
      await p.update({
        collection: 'variants',
        id: v.id,
        data: { _status: 'draft' },
        overrideAccess: true,
        ...by,
      })
    else await p.delete({ collection: 'variants', id: v.id, overrideAccess: true, ...by })
  }

  // The product's own price = the lowest variant price («від …» in the catalogue)
  const prices = rows
    .filter((r) => r.active)
    .map((r) => Math.round(Number(r.price) || 0))
    .filter((x) => x > 0)
  if (prices.length) await setProduct({ priceInUAHEnabled: true, priceInUAH: Math.min(...prices) })
}

const getMatrix: Endpoint = {
  path: '/:id/variant-matrix',
  method: 'get',
  handler: async (req) => {
    // reading: any staff member (read-only staff see the variants' prices and stock); saving needs `content`
    if (!can(req.user, 'staff')) return fail('Немає доступу до товарів', 403)
    const id = routeId(req)
    if (!id || !(await exists(req.payload, id, true))) return fail('Товар не знайдено', 404)
    const { options, variants, product } = await read(req.payload, id, true)
    return Response.json({ ok: true, options, variants, basePrice: product.priceInUAH ?? 0 })
  },
}

const saveMatrix: Endpoint = {
  path: '/:id/variant-matrix',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'content')) return fail('Немає доступу до товарів', 403)
    const productId = routeId(req)
    if (!productId || !(await exists(req.payload, productId))) return fail('Товар не знайдено', 404)
    const b = ((await req.json?.().catch(() => ({}))) ?? {}) as { options?: Option[]; rows?: Row[] }
    const options = (b.options ?? [])
      .map((o) => ({
        name: String(o.name ?? '')
          .trim()
          .slice(0, 60),
        values: [
          ...new Set((o.values ?? []).map((v) => String(v).trim().slice(0, 80)).filter(Boolean)),
        ],
      }))
      .filter((o) => o.name && o.values.length)
      .slice(0, 3)
    const rows = (b.rows ?? [])
      .filter((r) => Array.isArray(r.values) && r.values.length === options.length)
      .slice(0, MAX_ROWS)
    // One SKU per variant: the feeds send it to Google / Rozetka / Prom (lib/variantSku)
    const twice = duplicateSkus(rows.map((r) => String(r.sku ?? '')))
    if (twice.size)
      return fail(
        `Однаковий артикул у кількох варіантів: ${[...twice].join(', ')}. Зробіть їх різними.`,
        400,
      )
    const wrong = rows.find((r) => r.gtin && !isGtin(r.gtin))
    if (wrong) return fail(`${wrong.values.join(' / ')}: ${GTIN_WRONG}`, 400)
    try {
      await saveVariantMatrix(req.payload, productId, options, rows, req)
      // What the form must take over (the latest version: the draft when one is pending)
      const product = await req.payload.findByID({
        collection: 'products',
        id: productId,
        draft: true,
        depth: 0,
        overrideAccess: true,
        select: { enableVariants: true, variantTypes: true, priceInUAH: true },
      })
      return Response.json({
        ok: true,
        saved: rows.filter((r) => r.active).length,
        product: {
          enableVariants: !!product.enableVariants,
          variantTypes: (product.variantTypes ?? []).map((t) => (typeof t === 'object' ? t.id : t)),
          priceInUAH: product.priceInUAH ?? null,
        },
      })
    } catch (e) {
      return fail((e as Error).message, 500)
    }
  },
}

export const variantEndpoints: Endpoint[] = [getMatrix, saveMatrix]
