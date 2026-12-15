// Reading a supplier's price list into plain rows { sku, name, price, oldPrice, stock, available, and for new
// products: description, pictures, vendor, category }: YML
// (yml_catalog offers — what Prom / Rozetka exports and most UA suppliers send; fast-xml-parser), CSV (any of ; , tab
// delimiters, a header row; csv-parse) and XLSX (the first sheet, a header row; read-excel-file). Column names are
// found by common Ukrainian / Russian / English headers («Артикул», «Ціна», «Залишок»…) unless the supplier record
// names them. Prices in hryvnias as numbers («1 329,00 грн» → 1329); stock as a number, or only «in stock / not» when
// the list says «є» / «немає». Server only.
import { parse as parseCsv } from 'csv-parse/sync'
import { XMLParser } from 'fast-xml-parser'
import { readSheet } from 'read-excel-file/node'

export type SupplierRow = {
  sku: string | null
  name: string | null
  price: number | null
  oldPrice: number | null
  /** Units in stock, or null when the list gives only availability */
  stock: number | null
  available: boolean | null
  /** For creating new products: the text (may be HTML), photo URLs, brand and the supplier's category name */
  description?: string | null
  pictures?: string[]
  vendor?: string | null
  category?: string | null
}

export type Format = 'auto' | 'yml' | 'csv' | 'xlsx'
export type Columns = {
  sku?: string | null
  name?: string | null
  price?: string | null
  stock?: string | null
  description?: string | null
  image?: string | null
  vendor?: string | null
  category?: string | null
}

/** «1 329,00 грн», "1329.5", 1329 → a number of hryvnias, or null. */
export function money(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (v == null) return null
  let s = String(v)
    .replace(/[\s ]/g, '')
    .replace(/[^\d.,-]/g, '')
  if (!s) return null
  // «1.329,50» / «1,329.50»: the last separator is the decimal one
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
  else s = s.replace(/,/g, '')
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** A stock cell: a number of units, or a word for «in stock» / «not in stock». */
export function stockOf(v: unknown): { stock: number | null; available: boolean | null } {
  if (v == null || v === '') return { stock: null, available: null }
  if (typeof v === 'number') return { stock: Math.max(0, Math.floor(v)), available: v > 0 }
  const s = String(v).trim().toLowerCase()
  if (/^[<>]?\s*\d+([.,]\d+)?\s*(шт\.?|pcs)?$/.test(s)) {
    const n = Math.max(0, Math.floor(Number(s.replace(/[^\d.,]/g, '').replace(',', '.'))))
    return { stock: n, available: n > 0 }
  }
  if (
    /^(\+|так|да|є|есть|yes|true|в наявност|в наличи|в налич|наявн|на склад|in stock|available)/.test(
      s,
    )
  )
    return { stock: null, available: true }
  if (/^(-|ні|нет|немає|нема|no|false|0|відсутн|отсутств|під замовлення|под заказ|out)/.test(s))
    return { stock: null, available: false }
  return { stock: null, available: null }
}

const text = (v: unknown): string | null => {
  if (v == null) return null
  if (typeof v === 'object') {
    const t = (v as Record<string, unknown>)['#text']
    return t == null ? null : String(t).trim() || null
  }
  return String(v).trim() || null
}

/** Which format a file is in, from the record's choice, the file name and the first bytes. */
export function detectFormat(
  buf: Buffer,
  fileName: string,
  chosen: Format = 'auto',
): Exclude<Format, 'auto'> {
  if (chosen !== 'auto') return chosen
  if (buf[0] === 0x50 && buf[1] === 0x4b) return 'xlsx' // a zip
  const head = buf.subarray(0, 600).toString('utf8').trimStart()
  if (head.startsWith('<')) return 'yml'
  if (/\.xlsx$/i.test(fileName)) return 'xlsx'
  if (/\.(xml|yml)$/i.test(fileName)) return 'yml'
  return 'csv'
}

function fromYml(buf: Buffer): SupplierRow[] {
  const xml = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    isArray: (name) => name === 'offer' || name === 'param' || name === 'picture',
  })
  const doc = xml.parse(buf.toString('utf8')) as Record<string, unknown>
  const shop = ((doc.yml_catalog as Record<string, unknown> | undefined)?.shop ??
    (doc.shop as unknown)) as Record<string, unknown> | undefined
  const offers = ((shop?.offers as Record<string, unknown> | undefined)?.offer ?? []) as Record<
    string,
    unknown
  >[]
  if (!shop) throw new Error('Це не YML: немає <yml_catalog><shop>…</shop>.')
  const cats = ((shop.categories as Record<string, unknown> | undefined)?.category ?? []) as unknown
  const catName = new Map<string, string>()
  for (const c of (Array.isArray(cats) ? cats : [cats]) as Record<string, unknown>[]) {
    const id = c && typeof c === 'object' ? String(c['@id'] ?? '') : ''
    const name = text(c)
    if (id && name) catName.set(id, name)
  }
  return offers.map((o) => {
    const qty = o.quantity_in_stock ?? o.stock_quantity ?? o.quantity ?? o.count
    const st = stockOf(text(qty))
    const avail = o['@available']
    const available = avail == null ? st.available : String(avail) !== 'false' && st.stock !== 0
    return {
      sku: text(o.vendorCode) ?? text(o.sku) ?? text(o.article) ?? null,
      name: text(o.name_ua) ?? text(o.name) ?? text(o.model) ?? null,
      price: money(text(o.price)),
      oldPrice: money(text(o.oldprice) ?? text(o.price_old) ?? text(o.old_price)),
      stock: st.stock,
      available: st.stock != null ? st.stock > 0 && available !== false : available,
      description: text(o.description_ua) ?? text(o.description) ?? null,
      pictures: ((o.picture ?? []) as unknown[])
        .map((p) => text(p))
        .filter((u): u is string => !!u && /^https?:\/\//i.test(u)),
      vendor: text(o.vendor) ?? null,
      category: catName.get(String(text(o.categoryId) ?? '')) ?? null,
    }
  })
}

const ALIASES: Record<keyof Columns, RegExp> = {
  sku: /^(артикул|арт\.?|sku|код( товару| товара)?|vendor ?code|article|модель|model)$/i,
  name: /^(назва|найменування|наименование|название|товар|name|title|product)$/i,
  price:
    /^(ціна|цена|роздрібна ціна|розничная цена|ціна роздрібна|цена розничная|ціна, грн|цена, грн|price|retail price|ціна \(грн\)|цена \(грн\))$/i,
  stock:
    /^(залишок|остаток|кількість|количество|к-сть|наявність|наличие|склад|stock|qty|quantity|available)$/i,
  description: /^(опис|описание|опис товару|описание товара|description)$/i,
  vendor:
    /^(бренд|виробник|производитель|торгова марка|торговая марка|brand|vendor|manufacturer)$/i,
  category: /^(категорія|категория|розділ|раздел|група|группа|category)$/i,
  image:
    /^(фото|зображення|зображення товару|изображение|изображения|картинка|посилання на фото|ссылка на фото|image|images|picture|photo|image url)$/i,
}

function fromTable(rows: unknown[][], columns: Columns): SupplierRow[] {
  // The header is the first row with at least two non-empty cells
  const headAt = rows.findIndex((r) => r.filter((c) => c != null && String(c).trim()).length >= 2)
  if (headAt < 0) return []
  const head = rows[headAt].map((c) => String(c ?? '').trim())
  const find = (k: keyof Columns) => {
    const named = columns[k]?.trim()
    if (named) return head.findIndex((h) => h.toLowerCase() === named.toLowerCase())
    return head.findIndex((h) => ALIASES[k].test(h))
  }
  const at = {
    sku: find('sku'),
    name: find('name'),
    price: find('price'),
    stock: find('stock'),
    description: find('description'),
    image: find('image'),
    vendor: find('vendor'),
    category: find('category'),
  }
  if (at.sku < 0 && at.name < 0)
    throw new Error(
      `Не знайдено стовпця з артикулом чи назвою. Заголовки файлу: ${head.filter(Boolean).join(', ')}.`,
    )
  if (at.price < 0 && at.stock < 0)
    throw new Error(
      `Не знайдено стовпців ціни чи залишку. Заголовки файлу: ${head.filter(Boolean).join(', ')}.`,
    )
  return rows
    .slice(headAt + 1)
    .filter((r) => r.some((c) => c != null && String(c).trim()))
    .map((r) => {
      const st = at.stock >= 0 ? stockOf(r[at.stock]) : { stock: null, available: null }
      return {
        sku: at.sku >= 0 ? text(r[at.sku]) : null,
        name: at.name >= 0 ? text(r[at.name]) : null,
        price: at.price >= 0 ? money(r[at.price]) : null,
        oldPrice: null,
        ...st,
        description: at.description >= 0 ? text(r[at.description]) : null,
        vendor: at.vendor >= 0 ? text(r[at.vendor]) : null,
        category: at.category >= 0 ? text(r[at.category]) : null,
        // Several photo links in one cell: separated by commas, semicolons or spaces
        pictures:
          at.image >= 0
            ? (text(r[at.image]) ?? '').split(/[\s,;]+/).filter((u) => /^https?:\/\//i.test(u))
            : [],
      }
    })
}

/** The supplier's file → rows. Throws with a message for the manager when the file can't be read. */
export async function parseSupplierFile(
  buf: Buffer,
  fileName: string,
  format: Format,
  columns: Columns,
): Promise<{ format: Exclude<Format, 'auto'>; rows: SupplierRow[] }> {
  const f = detectFormat(buf, fileName, format)
  if (f === 'yml') return { format: f, rows: fromYml(buf) }
  if (f === 'xlsx') {
    const sheet = (await readSheet(buf)) as unknown[][]
    return { format: f, rows: fromTable(sheet, columns) }
  }
  const textBody = buf.toString('utf8').replace(/^﻿/, '')
  const firstLine = textBody.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = [';', '\t', ','].sort(
    (a, b) => firstLine.split(b).length - firstLine.split(a).length,
  )[0]
  const table = parseCsv(textBody, {
    delimiter,
    relax_column_count: true,
    relax_quotes: true,
    skip_empty_lines: true,
    bom: true,
  }) as string[][]
  return { format: f, rows: fromTable(table, columns) }
}
