// Hooks of the products collection (collections/Products), Payload work for the config:
// - readyToPublish (beforeValidate): publishing from the admin needs a price (or variants), a category and a photo;
// - prefillSpecs (beforeChange): a product without specs gets the names from its categories' «Типові характеристики»;
// - keepSoldStock (beforeChange): «Залишок» from the form is a change to what the form showed (lib/stock mergeStock,
//   the virtual inventoryBase), so an order placed while the product was open is not undone;
// - refreshOwnPage (afterChange / afterDelete): the product's cached page (and its old address) renders again;
// - dropOwnVariants (beforeDelete): a deleted product's variants go too (one an order has stays, as a draft).
// Uses lib/stock, lib/productPages.server, Payload's ValidationError and Local API.
import type {
  CollectionBeforeDeleteHook,
  CollectionBeforeChangeHook,
  CollectionBeforeValidateHook,
} from 'payload'
import { ValidationError } from 'payload'

import { refreshProductPages } from '@/lib/productPages.server'
import { mergeStock } from '@/lib/stock'

/** The product's cached page (and its old address after a slug change) is rendered again on the next visit. */
type Slugged = { slug?: string | null }
export const refreshOwnPage = ({
  doc,
  previousDoc,
  req,
}: {
  doc: Slugged
  previousDoc?: Slugged
  req: { context: Record<string, unknown> }
}) => {
  if (!req.context.disableRevalidate) refreshProductPages([doc?.slug, previousDoc?.slug])
  return doc
}

export const keepSoldStock: CollectionBeforeChangeHook = ({ data, operation, originalDoc }) => {
  const base = data.inventoryBase
  delete data.inventoryBase
  if (operation !== 'update' || typeof data.inventory !== 'number' || !originalDoc) return data
  data.inventory = mergeStock(originalDoc.inventory ?? 0, data.inventory, base)
  return data
}

type SpecRow = { name: string; value?: string | null; unit?: string | null; group?: string | null }

/** A new product (or one whose categories change while it has no specs) gets the names from its categories' «Типові характеристики». */
export const prefillSpecs: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (data.specs?.length) return data
  if (operation === 'update' && originalDoc?.specs?.length) return data
  const ids = ((data.categories ?? []) as (number | { id: number })[])
    .map((c) => (typeof c === 'object' ? c.id : c))
    .filter(Boolean)
  if (!ids.length) return data
  const { docs } = await req.payload.find({
    collection: 'categories',
    overrideAccess: true,
    where: { id: { in: ids } },
    depth: 0,
    pagination: false,
    select: { specTemplate: true },
    req,
  })
  const rows: SpecRow[] = []
  for (const c of docs)
    for (const t of c.specTemplate ?? [])
      if (!rows.some((r) => r.name === t.name))
        rows.push({ name: t.name, value: null, unit: t.unit ?? null, group: t.group ?? null })
  return rows.length ? { ...data, specs: rows } : data
}

// Publishing from the admin needs a price (or variants), a category and a photo — a product went live at 0 ₴ with
// none of them. Drafts save as they are; scripts (no signed-in user: imports) aren't checked.
export const readyToPublish: CollectionBeforeValidateHook = ({ data, originalDoc, req }) => {
  if (!req.user || !data || data._status !== 'published') return data
  const v = { ...originalDoc, ...data } as Record<string, unknown>
  const errors: { path: string; message: string; label: string }[] = []
  if (!v.enableVariants && !(Number(v.priceInUAH) > 0))
    errors.push({
      path: 'priceInUAH',
      label: 'Ціна',
      message: 'Вкажіть ціну (або додайте варіанти) — без ціни товар не можна опублікувати',
    })
  if (!Array.isArray(v.categories) || !v.categories.length)
    errors.push({
      path: 'categories',
      label: 'Категорії',
      message: 'Оберіть хоча б одну категорію',
    })
  if (!Array.isArray(v.gallery) || !v.gallery.length)
    errors.push({ path: 'gallery', label: 'Фото', message: 'Додайте хоча б одне фото' })
  if (errors.length) throw new ValidationError({ collection: 'products', errors }, req.t)
  return data
}

/** A deleted product's variants are deleted too; one an order points to stays as a draft (the order keeps its line).
 * Before the delete: the database sets a variant's product to null when the product row goes (ON DELETE SET NULL). */
export const dropOwnVariants: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const { docs } = await req.payload.find({
    collection: 'variants',
    where: { product: { equals: id } },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: {},
    req,
  })
  if (!docs.length) return
  const ids = docs.map((v) => v.id)
  const ordered = await req.payload.find({
    collection: 'orders',
    where: { 'items.variant': { in: ids } },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: { items: true },
    req,
  })
  const keep = new Set<number>()
  for (const o of ordered.docs)
    for (const it of (o as { items?: { variant?: unknown }[] }).items ?? []) {
      const v = it.variant
      const vid = typeof v === 'object' && v ? (v as { id?: number }).id : (v as number | undefined)
      if (vid) keep.add(vid)
    }
  for (const vid of ids) {
    if (keep.has(vid))
      await req.payload.update({
        collection: 'variants',
        id: vid,
        data: { _status: 'draft' },
        overrideAccess: true,
        req,
      })
    else await req.payload.delete({ collection: 'variants', id: vid, overrideAccess: true, req })
  }
}
