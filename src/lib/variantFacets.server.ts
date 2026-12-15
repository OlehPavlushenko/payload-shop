// Product variants for the filters (colour swatches, size / volume chips): for the products of a catalogue page,
// which variant option values each product has («kolir:chornyi», type name : option value — only variants in
// stock and published), and the option list with labels and the swatch colour (the option's «Колір для
// фільтра», or a guess from the label: Чорний, Білий, Синій…). Server only; Payload Local API.
import type { Payload } from 'payload'

import { swatchBackground } from './swatch'

export type VariantOpt = {
  type: string
  typeLabel: string
  value: string
  label: string
  swatch?: string
}

export async function variantFacets(payload: Payload, productIds: number[]) {
  const byProduct = new Map<number, string[]>()
  if (!productIds.length) return { byProduct, options: [] as VariantOpt[] }
  const [{ docs: variants }, { docs: opts }] = await Promise.all([
    payload.find({
      collection: 'variants',
      where: {
        and: [
          { product: { in: productIds } },
          { _status: { equals: 'published' } },
          { inventory: { greater_than: 0 } },
        ],
      },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { product: true, options: true },
    }),
    payload.find({
      collection: 'variantOptions',
      pagination: false,
      depth: 1,
      overrideAccess: true,
    }),
  ])
  const optById = new Map<number, VariantOpt>()
  for (const o of opts) {
    const t = typeof o.variantType === 'object' && o.variantType ? o.variantType : null
    if (!t) continue
    const swatch = swatchBackground((o as { swatch?: string | null }).swatch, o.label)
    optById.set(o.id, {
      type: t.name,
      typeLabel: t.label,
      value: o.value,
      label: o.label,
      ...(swatch ? { swatch } : {}),
    })
  }
  const used = new Set<number>()
  for (const v of variants) {
    const pid = typeof v.product === 'object' ? v.product?.id : v.product
    if (!pid) continue
    const list = byProduct.get(pid) ?? []
    for (const ref of v.options ?? []) {
      const id = typeof ref === 'object' ? ref.id : ref
      const o = optById.get(id)
      if (!o) continue
      used.add(id)
      const key = `${o.type}:${o.value}`
      if (!list.includes(key)) list.push(key)
    }
    byProduct.set(pid, list)
  }
  // Only the options some product here has, in the admin's order
  const options = opts
    .filter((o) => used.has(o.id))
    .map((o) => optById.get(o.id)!)
    .filter(Boolean)
  return { byProduct, options }
}

/** Products having the chosen variant values: within a type any value, every chosen type (for the page's where). */
export function productsWithOptions(byProduct: Map<number, string[]>, chosen: string[]) {
  if (!chosen.length) return []
  const types = [...new Set(chosen.map((o) => o.slice(0, o.indexOf(':'))))]
  return [...byProduct.entries()]
    .filter(([, opts]) =>
      types.every((t) => chosen.some((o) => o.startsWith(`${t}:`) && opts.includes(o))),
    )
    .map(([id]) => id)
}

/** The variant types present, for the default filter groups (colours become swatches). */
export function variantTypesOf(options: VariantOpt[]) {
  const out = new Map<string, { name: string; label: string; colour: boolean }>()
  for (const o of options) {
    const t = out.get(o.type) ?? {
      name: o.type,
      label: o.typeLabel,
      colour: /колір|відтін|color|colour/i.test(o.typeLabel),
    }
    out.set(o.type, t)
  }
  return [...out.values()]
}

/** Drop the variant types only one product of the scope has (a lone shaker's colours on a page of supplements
 * looked like a template leftover): a group is worth a filter when at least `min` products differ by it. */
export function optionsWorthFiltering(
  byProduct: Map<number, string[]>,
  options: VariantOpt[],
  min = 2,
) {
  const products = new Map<string, number>()
  for (const keys of byProduct.values())
    for (const t of new Set(keys.map((k) => k.slice(0, k.indexOf(':')))))
      products.set(t, (products.get(t) ?? 0) + 1)
  return options.filter((o) => (products.get(o.type) ?? 0) >= min)
}
