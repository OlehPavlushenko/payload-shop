// «Переїзд»: a table export (Prom, Horoshop, WooCommerce or any with the usual headers, Ukrainian or Russian) → items:
// columns found by their header aliases, the kind told by its headers, Prom's repeated characteristic pairs,
// WooCommerce attributes, variant groups by group id / parent SKU. Weblium's export: ./readWeblium.server. lib/suppliers/parse.server stockOf.
import { stockOf } from '@/lib/suppliers/parse.server'

import { fromWeblium, isWeblium } from './readWeblium.server'
import { kop, text, urlList, type Param, type SourceItem, type SourceKind } from './source'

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

export function fromTable(rows: unknown[][]): {
  items: SourceItem[]
  kind: SourceKind
  currency: string | null
  warnings?: string[]
} {
  const headAt = rows.findIndex((r) => r.filter((c) => c != null && String(c).trim()).length >= 2)
  if (headAt < 0) throw new Error('У файлі немає рядка заголовків.')
  const head = rows[headAt].map((c) => String(c ?? '').trim())
  if (isWeblium(head))
    return { ...fromWeblium(rows.slice(headAt)), kind: 'weblium', currency: null }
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
