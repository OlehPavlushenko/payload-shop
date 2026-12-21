// «Переїзд»: a YML / XML feed (yml_catalog — Prom, Horoshop, Rozetka and most UA platforms) → items and the category
// tree: offers with group_id are variants of one product, <param> = characteristics, <url> = the old address.
// Uses fast-xml-parser; lib/suppliers/parse.server stockOf.
import { XMLParser } from 'fast-xml-parser'

import { stockOf } from '@/lib/suppliers/parse.server'

import { kop, text, type Param, type SourceCategory, type SourceItem } from './source'

// ——— YML ———

export function fromYml(buf: Buffer): {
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
