// «Переїзд» (moving a shop to us), step 1: the old shop's export → one plain catalogue. Reads:
//   - YML / XML (yml_catalog: what Prom, Horoshop, Rozetka and most UA platforms export as a product feed) — offers with
//     group_id = variants of one product, <param> = characteristics, <url> = the old address, the category tree;
//   - Prom's XLSX / CSV export («Назва_позиції», «Ідентифікатор_товару», «ID_групи_різновидів», repeated
//     «Назва_Характеристики / Значення_Характеристики», «Продукт_на_сайті»), Ukrainian or Russian headers;
//   - Horoshop's export («Артикул», «Назва (UA)», «Розділ», «Фото», «Батьківський артикул» = variants);
//   - WooCommerce's product CSV («Type» simple / variable / variation, «Parent», «Attribute N name / value(s)»);
//   - Weblium's CSV («❌ID», «❌Variant», «Option»: ./readWeblium.server);
//   - any other table with the usual headers (Артикул, Назва, Ціна, Залишок, Фото, Бренд, Категорія…).
// Variants: rows of one group become one product; the characteristics whose values differ inside the group (or the
// WooCommerce attributes) are its options, at most 3. Prices in kopecks. Plain data out; ./plan.server and
// ./apply.server use it. The readers: ./readYml.server, ./readTable.server; shapes and cell helpers: ./source.
// Uses csv-parse, read-excel-file and lib/suppliers/parse.server detectFormat.
import { parse as parseCsv } from 'csv-parse/sync'
import { readSheet } from 'read-excel-file/node'

import { detectFormat } from '@/lib/suppliers/parse.server'

import { fromTable } from './readTable.server'
import { fromYml } from './readYml.server'
import type { Catalogue, SourceCategory, SourceItem, SourceKind, SourceProduct } from './source'

export {
  kindLabel,
  type Catalogue,
  type Param,
  type SourceCategory,
  type SourceItem,
  type SourceKind,
  type SourceProduct,
} from './source'

// ——— Items → products ———

const lc = (s: string) => s.trim().toLowerCase()

/** The longest start the titles share, cut at a word («Крем 50 мл» + «Крем 100 мл» → «Крем»). */
function commonTitle(titles: string[]) {
  if (new Set(titles).size < 2) return titles[0] ?? ''
  let p = titles[0]
  for (const t of titles) while (!t.startsWith(p)) p = p.slice(0, -1)
  const cut = p.replace(/[\s,(–—-]+\S*$/, '').trim()
  return cut.length >= 3 ? cut.replace(/[\s,(–—-]+$/, '') : titles[0]
}

function toProducts(items: SourceItem[]): { products: SourceProduct[]; warnings: string[] } {
  const warnings: string[] = []
  const groups = new Map<string, SourceItem[]>()
  for (const i of items) {
    const g = i.group ? `g:${i.group}` : `i:${i.key}`
    groups.set(g, [...(groups.get(g) ?? []), i])
  }
  const products: SourceProduct[] = []
  for (const [g, all] of groups) {
    const parent = all.find((i) => i.isParent)
    const rows = all.filter((i) => !i.isParent)
    if (!rows.length && parent) rows.push(parent)
    const first = parent ?? rows[0]
    const stockOf1 = (i: SourceItem) =>
      i.stock != null ? i.stock : i.available === false ? 0 : i.available ? 100 : 0
    const base = {
      key: g,
      description: first.description ?? rows.find((r) => r.description)?.description,
      vendor: first.vendor ?? rows.find((r) => r.vendor)?.vendor,
      categoryKey: first.categoryKey ?? rows.find((r) => r.categoryKey)?.categoryKey,
      categoryPath: first.categoryPath?.length
        ? first.categoryPath
        : rows.find((r) => r.categoryPath?.length)?.categoryPath,
      urls: [...new Set(all.map((r) => r.url).filter((u): u is string => !!u))],
      pictures: [...new Set(all.flatMap((r) => r.pictures))].slice(0, 10),
      ...(first.slug && {
        slug: first.slug,
        seo: first.seo,
        hidden: rows.every((r) => r.hidden),
      }),
    }
    if (rows.length === 1) {
      const r = rows[0]
      products.push({
        ...base,
        title: parent?.title || r.title,
        sku: r.sku,
        params: r.params,
        price: r.price,
        oldPrice: r.oldPrice,
        stock: stockOf1(r),
        options: [],
        variants: [],
      })
      continue
    }
    // Options: the source's variant attributes, else the params whose values differ inside the group
    let names: string[] = []
    if (rows.every((r) => r.variantValues?.length))
      names = [...new Set(rows.flatMap((r) => r.variantValues!.map((v) => v.name)))]
    else {
      const all = [...new Set(rows.flatMap((r) => r.params.map((p) => p.name)))]
      names = all.filter(
        (n) =>
          new Set(rows.map((r) => lc(r.params.find((p) => p.name === n)?.value ?? ''))).size > 1,
      )
    }
    names = names.slice(0, 3)
    const valueOf = (r: SourceItem, n: string) => {
      const p = (r.variantValues ?? r.params).find((x) => x.name === n)
      return p ? [p.value, p.unit].filter(Boolean).join(' ') : ''
    }
    let variants = rows.map((r) => ({
      key: r.key,
      values: names.map((n) => valueOf(r, n)),
      price: r.price ?? 0,
      oldPrice: r.oldPrice,
      stock: stockOf1(r),
      sku: r.sku,
    }))
    // No differing characteristic: the title tells them apart («Крем 50 мл» / «Крем 100 мл»)
    const title = parent?.title || commonTitle(rows.map((r) => r.title))
    if (!names.length || variants.some((v) => v.values.some((x) => !x))) {
      names = ['Варіант']
      variants = rows.map((r) => ({
        key: r.key,
        values: [
          r.title.startsWith(title) && r.title.length > title.length
            ? r.title.slice(title.length).replace(/^[\s,–—-]+/, '')
            : r.title,
        ],
        price: r.price ?? 0,
        oldPrice: r.oldPrice,
        stock: stockOf1(r),
        sku: r.sku,
      }))
    }
    // Two rows with the same values: keep the first
    const seen = new Set<string>()
    const unique = variants.filter((v) => {
      const k = v.values.map(lc).join('|')
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    if (unique.length < variants.length)
      warnings.push(`«${title}»: ${variants.length - unique.length} однакових варіантів пропущено.`)
    const options = names.map((name, i) => ({
      name,
      values: [...new Set(unique.map((v) => v.values[i]))],
    }))
    // Shared characteristics (same in every variant) stay as the product's specs
    const shared = rows[0].params.filter(
      (p) =>
        !names.includes(p.name) &&
        rows.every((r) => r.params.some((x) => x.name === p.name && lc(x.value) === lc(p.value))),
    )
    // One SKU on every variant is the product's own: two variants may not share one (lib/variantSku)
    const sameSku = unique.every((v) => v.sku && v.sku === unique[0].sku) ? unique[0].sku : null
    if (sameSku) unique.forEach((v) => (v.sku = null))
    const prices = unique.map((v) => v.price).filter((p) => p > 0)
    products.push({
      ...base,
      title,
      sku: parent?.sku ?? sameSku ?? null,
      params: shared,
      price: prices.length ? Math.min(...prices) : null,
      oldPrice: null,
      stock: unique.reduce((s, v) => s + v.stock, 0),
      options,
      variants: unique.slice(0, 200),
    })
  }
  return { products, warnings }
}

/** The old shop's file → the catalogue. Throws a message for the owner when the file can't be read. */
export async function readCatalogue(buf: Buffer, fileName: string): Promise<Catalogue> {
  const f = detectFormat(buf, fileName)
  let kind: SourceKind
  let items: SourceItem[]
  let categories: SourceCategory[] = []
  let shop: string | null = null
  let currency: string | null = null
  let notes: string[] = []
  if (f === 'yml') {
    const y = fromYml(buf)
    ;({ items, categories, shop, currency } = y)
    kind = 'yml'
  } else {
    let table: unknown[][]
    if (f === 'xlsx') table = (await readSheet(buf)) as unknown[][]
    else {
      const body = buf.toString('utf8').replace(/^﻿/, '')
      const firstLine = body.split(/\r?\n/, 1)[0] ?? ''
      const delimiter = [';', '\t', ','].sort(
        (a, b) => firstLine.split(b).length - firstLine.split(a).length,
      )[0]
      table = parseCsv(body, {
        delimiter,
        relax_column_count: true,
        relax_quotes: true,
        skip_empty_lines: true,
        bom: true,
      }) as string[][]
    }
    const t = fromTable(table)
    ;({ items, kind, currency } = t)
    notes = t.warnings ?? []
  }
  const { products, warnings } = toProducts(items.filter((i) => i.title))
  warnings.unshift(...notes)
  if (currency && !/^(uah|грн|₴)$/i.test(currency))
    warnings.unshift(
      `Ціни у файлі в ${currency}, а магазин рахує в гривнях — перевірте ціни після переїзду.`,
    )
  return { kind, shop, currency, categories, products, warnings }
}
