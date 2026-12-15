// «Переїзд» (moving a shop to us), step 1: the old shop's export → one plain catalogue. Reads:
//   - YML / XML (yml_catalog: what Prom, Horoshop, Rozetka and most UA platforms export as a product feed) — offers with
//     group_id = variants of one product, <param> = characteristics, <url> = the old address, the category tree;
//   - Prom's XLSX / CSV export («Назва_позиції», «Ідентифікатор_товару», «ID_групи_різновидів», repeated
//     «Назва_Характеристики / Значення_Характеристики», «Продукт_на_сайті»), Ukrainian or Russian headers;
//   - Horoshop's export («Артикул», «Назва (UA)», «Розділ», «Фото», «Батьківський артикул» = variants);
//   - WooCommerce's product CSV («Type» simple / variable / variation, «Parent», «Attribute N name / value(s)»);
//   - any other table with the usual headers (Артикул, Назва, Ціна, Залишок, Фото, Бренд, Категорія…).
// Variants: rows of one group become one product; the characteristics whose values differ inside the group (or the
// WooCommerce attributes) are its options, at most 3. Prices in kopecks. Plain data out; ./plan.server and
// ./apply.server use it. Uses fast-xml-parser, csv-parse, read-excel-file and lib/suppliers/parse.server cells.
import { parse as parseCsv } from 'csv-parse/sync'
import { XMLParser } from 'fast-xml-parser'
import { readSheet } from 'read-excel-file/node'

import { detectFormat, money, stockOf } from '@/lib/suppliers/parse.server'

export type Param = { name: string; value: string; unit?: string }

/** One sellable row of the old shop (a product, or one variant of it). */
export type SourceItem = {
  key: string
  group?: string | null
  title: string
  sku?: string | null
  price: number | null // kopecks
  oldPrice?: number | null
  stock: number | null
  available: boolean | null
  description?: string | null
  pictures: string[]
  vendor?: string | null
  /** The category: its key in `categories`, or a path of names («Догляд > Обличчя») */
  categoryKey?: string | null
  categoryPath?: string[]
  url?: string | null
  params: Param[]
  /** Variant values named by the source (WooCommerce attributes); else found from differing params */
  variantValues?: Param[]
  /** WooCommerce: the parent row of variations (holds the title, text and photos) */
  isParent?: boolean
}

export type SourceCategory = {
  key: string
  title: string
  parentKey?: string | null
  url?: string | null
}

/** A product to make: one item, or a group of variants. */
export type SourceProduct = {
  key: string
  title: string
  sku?: string | null
  description?: string | null
  pictures: string[]
  vendor?: string | null
  categoryKey?: string | null
  categoryPath?: string[]
  urls: string[]
  params: Param[]
  price: number | null
  oldPrice?: number | null
  stock: number
  options: { name: string; values: string[] }[]
  variants: {
    key: string
    values: string[]
    price: number
    oldPrice?: number | null
    stock: number
    sku?: string | null
  }[]
}

export type SourceKind = 'yml' | 'prom' | 'horoshop' | 'woocommerce' | 'table'
export type Catalogue = {
  kind: SourceKind
  shop?: string | null
  currency?: string | null
  categories: SourceCategory[]
  products: SourceProduct[]
  warnings: string[]
}

const KIND_LABEL: Record<SourceKind, string> = {
  yml: 'YML-фід (Prom, Horoshop, Rozetka…)',
  prom: 'Експорт Prom.ua',
  horoshop: 'Експорт Horoshop',
  woocommerce: 'Експорт WooCommerce',
  table: 'Таблиця товарів',
}
export const kindLabel = (k: SourceKind) => KIND_LABEL[k]

const text = (v: unknown): string | null => {
  if (v == null) return null
  if (typeof v === 'object') {
    const t = (v as Record<string, unknown>)['#text']
    return t == null ? null : String(t).trim() || null
  }
  return String(v).trim() || null
}
const kop = (v: unknown) => {
  const n = money(v)
  return n == null || n < 0 ? null : Math.round(n * 100)
}
const urlList = (v: unknown) =>
  String(v ?? '')
    .split(/[\s,;|]+/)
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u))

// ——— YML ———

function fromYml(buf: Buffer): {
  items: SourceItem[]
  categories: SourceCategory[]
  shop: string | null
  currency: string | null
} {
  const xml = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    isArray: (name) => ['offer', 'param', 'picture', 'category', 'currency'].includes(name),
  })
  const doc = xml.parse(buf.toString('utf8')) as Record<string, unknown>
  const shop = ((doc.yml_catalog as Record<string, unknown> | undefined)?.shop ?? doc.shop) as
    Record<string, unknown> | undefined
  if (!shop) throw new Error('Це не YML: немає <yml_catalog><shop>…</shop>.')
  const categories: SourceCategory[] = (
    ((shop.categories as Record<string, unknown> | undefined)?.category ?? []) as Record<
      string,
      unknown
    >[]
  )
    .map((c) => ({
      key: String(c['@id'] ?? ''),
      title: text(c) ?? '',
      parentKey: c['@parentId'] != null ? String(c['@parentId']) : null,
      url: text(c['@url']),
    }))
    .filter((c) => c.key && c.title)
  const cur = ((shop.currencies as Record<string, unknown> | undefined)?.currency ?? []) as Record<
    string,
    unknown
  >[]
  const offers = ((shop.offers as Record<string, unknown> | undefined)?.offer ?? []) as Record<
    string,
    unknown
  >[]
  const items = offers.map((o, i): SourceItem => {
    const qty = text(o.quantity_in_stock ?? o.stock_quantity ?? o.quantity ?? o.count)
    const st = stockOf(qty)
    const avail = o['@available']
    const params: Param[] = ((o.param ?? []) as unknown[])
      .map((p) => ({
        name: String((p as Record<string, unknown>)?.['@name'] ?? '').trim(),
        value: text(p) ?? '',
        unit: text((p as Record<string, unknown>)?.['@unit']) ?? undefined,
      }))
      .filter((p) => p.name && p.value)
    return {
      key: String(o['@id'] ?? `offer-${i}`),
      group: o['@group_id'] != null ? String(o['@group_id']) : null,
      title:
        text(o.name_ua) ??
        text(o.name) ??
        [text(o.typePrefix), text(o.vendor), text(o.model)].filter(Boolean).join(' '),
      sku: text(o.vendorCode) ?? text(o.article) ?? text(o.sku),
      price: kop(text(o.price)),
      oldPrice: kop(text(o.oldprice) ?? text(o.price_old) ?? text(o.old_price)),
      stock: st.stock,
      available: avail == null ? st.available : String(avail) !== 'false',
      description: text(o.description_ua) ?? text(o.description),
      pictures: ((o.picture ?? []) as unknown[])
        .map(text)
        .filter((u): u is string => !!u && /^https?:\/\//i.test(u)),
      vendor: text(o.vendor),
      categoryKey: text(o.categoryId),
      url: text(o.url),
      params,
    }
  })
  return {
    items,
    categories,
    shop: text(shop.name) ?? text(shop.company),
    currency: cur.length ? String(cur[0]['@id'] ?? '') || null : text(offers[0]?.currencyId),
  }
}

// ——— Tables (Prom, Horoshop, WooCommerce, any) ———

type Col =
  | 'key'
  | 'group'
  | 'parent'
  | 'type'
  | 'title'
  | 'sku'
  | 'price'
  | 'oldPrice'
  | 'salePrice'
  | 'stock'
  | 'available'
  | 'description'
  | 'pictures'
  | 'vendor'
  | 'category'
  | 'url'
  | 'currency'
  | 'published'

const ALIASES: Record<Col, RegExp> = {
  key: /^(ідентифікатор_товару|идентификатор_товара|унікальний_ідентифікатор|уникальный_идентификатор|id|ид|id товару|id товара)$/i,
  group:
    /^(id_групи_різновидів|id_группы_разновидностей|ідентифікатор_групи_різновидів|батьківський артикул|родительский артикул|group_id|group id)$/i,
  parent: /^(parent|батьківський|родитель)$/i,
  type: /^(type|тип)$/i,
  title:
    /^(назва_позиції_укр|назва_позиції|название_позиции|назва \(ua\)|назва \(укр\)|назва|название \(ru\)|название \(ua\)|название|найменування|наименование|товар|name|title|product)$/i,
  sku: /^(код_товару|код_товара|артикул|арт\.?|sku|vendor ?code|article|модель|model)$/i,
  price: /^(ціна|цена|regular price|price|роздрібна ціна|розничная цена|ціна, грн|цена, грн)$/i,
  oldPrice:
    /^(стара ціна|старая цена|ціна до знижки|цена до скидки|old price|compare at price|oldprice)$/i,
  salePrice: /^(sale price|ціна зі знижкою|цена со скидкой|акційна ціна|акционная цена)$/i,
  stock: /^(кількість|количество|залишок|остаток|stock|qty|quantity)$/i,
  available: /^(наявність|наличие|in stock\??|available|статус наявності)$/i,
  description:
    /^(опис_укр|опис|описание|опис товару \(ua\)|опис товару|описание товара|description|повний опис)$/i,
  pictures:
    /^(посилання_зображення|ссылка_изображения|фото|фото товару|зображення|изображения|images|image|picture|pictures|photo)$/i,
  vendor:
    /^(виробник|производитель|бренд|brand|brands|vendor|manufacturer|торгова марка|торговая марка)$/i,
  category:
    /^(назва_групи|название_группы|розділ|раздел|категорія|категория|categories|category|група|группа)$/i,
  url: /^(продукт_на_сайті|продукт_на_сайте|посилання|ссылка|url|permalink|посилання на товар|ссылка на товар)$/i,
  currency: /^(валюта|currency)$/i,
  published: /^(published|опубліковано|опубликовано)$/i,
}
// Woo's «Short description» is a second text, not the main one
const SHORT_DESC = /^(short description|короткий опис|краткое описание)$/i

function tableKind(head: string[]): SourceKind {
  const h = head.map((x) => x.toLowerCase())
  if (h.includes('type') && h.includes('parent') && h.some((x) => /^attribute \d+ name$/.test(x)))
    return 'woocommerce'
  if (h.some((x) => /^(назва_позиції|название_позиции|код_товару|код_товара)$/.test(x)))
    return 'prom'
  if (
    h.some((x) => /^(батьківський артикул|родительский артикул|назва \(ua\)|алиас|аліас)$/.test(x))
  )
    return 'horoshop'
  return 'table'
}

function fromTable(rows: unknown[][]): {
  items: SourceItem[]
  kind: SourceKind
  currency: string | null
} {
  const headAt = rows.findIndex((r) => r.filter((c) => c != null && String(c).trim()).length >= 2)
  if (headAt < 0) throw new Error('У файлі немає рядка заголовків.')
  const head = rows[headAt].map((c) => String(c ?? '').trim())
  const kind = tableKind(head)
  const at = Object.fromEntries(
    (Object.keys(ALIASES) as Col[]).map((k) => [k, head.findIndex((h) => ALIASES[k].test(h))]),
  ) as Record<Col, number>
  const shortAt = head.findIndex((h) => SHORT_DESC.test(h))
  if (at.title < 0)
    throw new Error(
      `Не знайдено стовпця з назвою товару. Заголовки файлу: ${head.filter(Boolean).slice(0, 30).join(', ')}.`,
    )
  // Prom: «Назва_Характеристики / Одиниця_виміру_Характеристики / Значення_Характеристики» repeat; Woo: «Attribute N …»
  const paramCols: { name: number; value: number; unit: number }[] = []
  head.forEach((h, i) => {
    if (/^(назва_характеристики|название_характеристики)$/i.test(h)) {
      const unit = /^(одиниця_виміру_характеристики|единица_измерения_характеристики)$/i.test(
        head[i + 1] ?? '',
      )
        ? i + 1
        : -1
      const value = head.findIndex(
        (x, j) => j > i && /^(значення_характеристики|значение_характеристики)$/i.test(x),
      )
      if (value > 0) paramCols.push({ name: i, value, unit })
    }
  })
  const wooAttrs: { name: number; value: number }[] = []
  head.forEach((h, i) => {
    const m = h.match(/^attribute (\d+) name$/i)
    if (m) {
      const value = head.findIndex((x) => x.toLowerCase() === `attribute ${m[1]} value(s)`)
      if (value >= 0) wooAttrs.push({ name: i, value })
    }
  })
  const cell = (r: unknown[], i: number) => (i >= 0 ? text(r[i]) : null)
  let currency: string | null = null
  const items: SourceItem[] = []
  rows.slice(headAt + 1).forEach((r, n) => {
    if (!r.some((c) => c != null && String(c).trim())) return
    const type = (cell(r, at.type) ?? '').toLowerCase()
    if (kind === 'woocommerce' && (cell(r, at.published) === '-1' || /grouped|external/.test(type)))
      return
    const title = cell(r, at.title) ?? ''
    const stockCell = cell(r, at.stock)
    const availCell = cell(r, at.available)
    // Prom: «+» in stock, «-» not, «!» on order, «@» awaiting; «&» / digits = days to deliver
    const promAvail =
      availCell && /^[+\-!@&]$/.test(availCell)
        ? { stock: null, available: availCell === '+' || availCell === '!' }
        : null
    const st = stockCell != null ? stockOf(stockCell) : (promAvail ?? stockOf(availCell))
    if (st.available == null && availCell != null && /^(1|yes|так|да)$/i.test(availCell))
      st.available = true
    currency ??= cell(r, at.currency)
    const sale = kop(cell(r, at.salePrice))
    const regular = kop(cell(r, at.price))
    const params: Param[] = paramCols
      .map((c) => ({
        name: cell(r, c.name) ?? '',
        value: cell(r, c.value) ?? '',
        unit: cell(r, c.unit) ?? undefined,
      }))
      .filter((p) => p.name && p.value)
    const woo = wooAttrs
      .map((c) => ({ name: cell(r, c.name) ?? '', value: cell(r, c.value) ?? '' }))
      .filter((p) => p.name && p.value)
    const desc = cell(r, at.description) ?? (shortAt >= 0 ? text(r[shortAt]) : null)
    const rawCat = cell(r, at.category)
    // Woo «A > B, C»: the first path; tables: «A > B» or «A / B»
    const path = rawCat
      ? rawCat
          .split(/,(?![^(]*\))/)[0]
          .split(/\s*(?:>|»|\s\/\s)\s*/)
          .map((s) => s.trim())
          .filter(Boolean)
      : []
    const parentCell = cell(r, at.parent)
    const key = cell(r, at.key) ?? cell(r, at.sku) ?? `row-${n + 1}`
    items.push({
      key: kind === 'woocommerce' && cell(r, at.key) ? `id:${cell(r, at.key)}` : key,
      group:
        kind === 'woocommerce'
          ? type === 'variation' && parentCell
            ? /^id:/.test(parentCell)
              ? parentCell
              : `sku:${parentCell}`
            : type === 'variable'
              ? cell(r, at.key)
                ? `id:${cell(r, at.key)}`
                : null
              : null
          : cell(r, at.group),
      isParent: kind === 'woocommerce' && type === 'variable',
      title,
      sku: cell(r, at.sku),
      price: sale ?? regular,
      oldPrice:
        sale != null && regular != null && regular > sale ? regular : kop(cell(r, at.oldPrice)),
      stock: st.stock,
      available: st.available,
      description: desc,
      pictures: urlList(cell(r, at.pictures)),
      vendor: cell(r, at.vendor),
      categoryPath: path,
      url: cell(r, at.url),
      params: kind === 'woocommerce' ? woo.filter((p) => !p.value.includes(',')) : params,
      variantValues: kind === 'woocommerce' && type === 'variation' ? woo : undefined,
    })
  })
  // Woo variations name their parent by SKU sometimes: make both keys meet
  if (kind === 'woocommerce') {
    const bySku = new Map(
      items.filter((i) => i.isParent && i.sku).map((i) => [`sku:${i.sku}`, i.group!]),
    )
    for (const i of items) if (i.group && bySku.has(i.group)) i.group = bySku.get(i.group)!
  }
  return { items, kind, currency }
}

// ——— Items → products ———

const lc = (s: string) => s.trim().toLowerCase()

/** The longest start the titles share, cut at a word («Крем 50 мл» + «Крем 100 мл» → «Крем»). */
function commonTitle(titles: string[]) {
  if (titles.length < 2) return titles[0] ?? ''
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
    const prices = unique.map((v) => v.price).filter((p) => p > 0)
    products.push({
      ...base,
      title,
      sku: parent?.sku ?? null,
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
  }
  const { products, warnings } = toProducts(items.filter((i) => i.title))
  if (currency && !/^(uah|грн|₴)$/i.test(currency))
    warnings.unshift(
      `Ціни у файлі в ${currency}, а магазин рахує в гривнях — перевірте ціни після переїзду.`,
    )
  return { kind, shop, currency, categories, products, warnings }
}
