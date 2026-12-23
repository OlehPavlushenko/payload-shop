// Product feed writers (lib/feeds.server loads the offers): Google Merchant RSS 2.0 with the g: namespace (Meta's
// catalogue reads the same file), YML (yml_catalog) for Rozetka and Prom, and Hotline's price list. Pure functions
// over FeedOffer / FeedCategory; prices in kopecks, URLs already absolute.
import { KYIV_TZ } from '@/lib/dates'
import { absUrl, siteName } from '@/lib/seo'
import type { FeedCategory, FeedOffer } from '@/lib/feeds.server'

const x = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!,
  )
const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`
const money = (n: number) => n.toFixed(2)
const isColor = (name: string) => /кол[іi]р|колор|цвет|colou?r/i.test(name)
const isSize = (name: string) => /розм[іi]р|размер|size/i.test(name)

/** Google Merchant Center feed (RSS 2.0 + g:). Meta Commerce Manager accepts the same file. */
export function googleFeed(offers: FeedOffer[]): string {
  const shop = siteName()
  const items = offers.map((o) => {
    const color = o.params.find((p) => isColor(p.name))?.value
    const size = o.params.find((p) => isSize(p.name))?.value
    const tags = [
      `<g:id>${x(o.id)}</g:id>`,
      `<g:title>${x(o.shoppingTitle.slice(0, 150))}</g:title>`,
      `<g:description>${x(o.text)}</g:description>`,
      `<g:link>${x(o.url)}</g:link>`,
      ...(o.images[0] ? [`<g:image_link>${x(o.images[0])}</g:image_link>`] : []),
      ...o.images.slice(1).map((u) => `<g:additional_image_link>${x(u)}</g:additional_image_link>`),
      `<g:availability>${o.quantity > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>`,
      // With an old price: price = the old one, sale_price = what the buyer pays (Google shows it crossed out)
      `<g:price>${money(o.oldPrice ?? o.price)} UAH</g:price>`,
      ...(o.oldPrice ? [`<g:sale_price>${money(o.price)} UAH</g:sale_price>`] : []),
      // The shop is not the brand of what it sells: Google compares with the product page, which names none either
      ...(o.brand ? [`<g:brand>${x(o.brand)}</g:brand>`] : []),
      ...(o.gtin ? [`<g:gtin>${x(o.gtin)}</g:gtin>`] : []),
      ...(o.sku ? [`<g:mpn>${x(o.sku)}</g:mpn>`] : []),
      ...(o.gtin ? [] : ['<g:identifier_exists>no</g:identifier_exists>']),
      '<g:condition>new</g:condition>',
      ...(o.googleCategory
        ? [`<g:google_product_category>${o.googleCategory}</g:google_product_category>`]
        : []),
      ...(o.categoryPath.length
        ? [`<g:product_type>${x(o.categoryPath.join(' > '))}</g:product_type>`]
        : []),
      ...(o.groupId ? [`<g:item_group_id>${x(o.groupId)}</g:item_group_id>`] : []),
      ...(color ? [`<g:color>${x(color)}</g:color>`] : []),
      ...(size ? [`<g:size>${x(size)}</g:size>`] : []),
    ]
    return `<item>\n  ${tags.join('\n  ')}\n</item>`
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '<channel>',
    `<title>${x(shop)}</title>`,
    `<link>${x(absUrl('/'))}</link>`,
    `<description>${x(`Товари магазину ${shop}`)}</description>`,
    ...items,
    '</channel>',
    '</rss>',
    '',
  ].join('\n')
}

/** YML (yml_catalog) for Rozetka and Prom: the same offers; they differ in the old-price and stock tag names. */
export function ymlFeed(
  offers: FeedOffer[],
  categories: FeedCategory[],
  market: 'rozetka' | 'prom',
): string {
  const shop = siteName()
  // Only the categories offers use, plus their parents (marketplaces reject offers pointing at unknown ids)
  const used = new Set<number>()
  const byId = new Map(categories.map((c) => [c.id, c]))
  for (const o of offers)
    for (
      let id = o.categoryId, g = 0;
      id != null && g < 8;
      id = byId.get(id)?.parentId ?? null, g++
    )
      used.add(id)
  const cats = categories.filter((c) => used.has(c.id))
  const date = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const offerXml = offers
    .filter((o) => o.categoryId != null && used.has(o.categoryId))
    .map((o) => {
      const attrs = `id="${x(o.id)}" available="${o.quantity > 0 ? 'true' : 'false'}"${o.groupId ? ` group_id="${x(o.groupId)}"` : ''}`
      const tags = [
        `<url>${x(o.url)}</url>`,
        `<price>${money(o.price)}</price>`,
        ...(o.oldPrice
          ? [
              market === 'rozetka'
                ? `<price_old>${money(o.oldPrice)}</price_old>`
                : `<oldprice>${money(o.oldPrice)}</oldprice>`,
            ]
          : []),
        '<currencyId>UAH</currencyId>',
        `<categoryId>${o.categoryId}</categoryId>`,
        ...(market === 'prom' && o.promCategory
          ? [`<portal_category_id>${x(o.promCategory)}</portal_category_id>`]
          : []),
        ...o.images.map((u) => `<picture>${x(u)}</picture>`),
        `<vendor>${x(o.brand ?? shop)}</vendor>`,
        ...(o.sku ? [`<vendorCode>${x(o.sku)}</vendorCode>`] : []),
        ...(o.gtin ? [`<barcode>${x(o.gtin)}</barcode>`] : []),
        market === 'rozetka'
          ? `<stock_quantity>${o.quantity}</stock_quantity>`
          : `<quantity_in_stock>${o.quantity}</quantity_in_stock>`,
        `<name>${x(o.title)}</name>`,
        `<name_ua>${x(o.title)}</name_ua>`,
        `<description>${cdata(o.html)}</description>`,
        `<description_ua>${cdata(o.html)}</description_ua>`,
        ...o.params.map((p) => `<param name="${x(p.name)}">${x(p.value)}</param>`),
      ]
      return `<offer ${attrs}>\n  ${tags.join('\n  ')}\n</offer>`
    })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<yml_catalog date="${date}">`,
    '<shop>',
    `<name>${x(shop)}</name>`,
    `<company>${x(shop)}</company>`,
    `<url>${x(absUrl('/'))}</url>`,
    '<currencies><currency id="UAH" rate="1"/></currencies>',
    '<categories>',
    ...cats.map(
      (c) =>
        `<category id="${c.id}"${c.parentId != null && used.has(c.parentId) ? ` parentId="${c.parentId}"` : ''}${market === 'rozetka' && c.rozetkaId ? ` rz_id="${x(c.rozetkaId)}"` : ''}>${x(c.title)}</category>`,
    ),
    '</categories>',
    '<offers>',
    ...offerXml,
    '</offers>',
    '</shop>',
    '</yml_catalog>',
    '',
  ].join('\n')
}

/** Hotline.ua price list (its own XML: <price> → <categories>, <items>). Only goods in stock (Hotline lists offers to
 * buy now); each variant is its own item with the option in the name. firmId is the shop's number in the Hotline
 * account — set HOTLINE_FIRM_ID on the server once the shop is registered there (the tag is left out until then). */
export function hotlineFeed(offers: FeedOffer[], categories: FeedCategory[]): string {
  const shop = siteName()
  const used = new Set<number>()
  const byId = new Map(categories.map((c) => [c.id, c]))
  const items = offers.filter((o) => o.quantity > 0 && o.categoryId != null)
  for (const o of items)
    for (
      let id = o.categoryId, g = 0;
      id != null && g < 8;
      id = byId.get(id)?.parentId ?? null, g++
    )
      used.add(id)
  const cats = categories.filter((c) => used.has(c.id))
  const firmId = (process.env.HOTLINE_FIRM_ID ?? '').trim()
  const date = new Date().toLocaleString('sv-SE', { timeZone: KYIV_TZ }).slice(0, 16)
  const itemXml = items.map((o) => {
    const tags = [
      `<id>${x(o.id)}</id>`,
      `<categoryId>${o.categoryId}</categoryId>`,
      ...(o.sku ? [`<code>${x(o.sku)}</code>`] : []),
      `<vendor>${x(o.brand ?? shop)}</vendor>`,
      `<name>${x(o.title)}</name>`,
      `<description>${x(o.text.slice(0, 2000))}</description>`,
      `<url>${x(o.url)}</url>`,
      ...o.images.map((u) => `<image>${x(u)}</image>`),
      `<priceRUAH>${money(o.price)}</priceRUAH>`,
      ...(o.oldPrice ? [`<oldprice>${money(o.oldPrice)}</oldprice>`] : []),
      '<stock>В наявності</stock>',
      '<condition>0</condition>',
      ...o.params.map((p) => `<param name="${x(p.name)}">${x(p.value)}</param>`),
    ]
    return `<item>\n  ${tags.join('\n  ')}\n</item>`
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<price>',
    `<date>${date}</date>`,
    `<firmName>${x(shop)}</firmName>`,
    ...(firmId ? [`<firmId>${x(firmId)}</firmId>`] : []),
    '<categories>',
    ...cats.map(
      (c) =>
        `<category><id>${c.id}</id>${c.parentId != null && used.has(c.parentId) ? `<parentId>${c.parentId}</parentId>` : ''}<name>${x(c.title)}</name></category>`,
    ),
    '</categories>',
    '<items>',
    ...itemXml,
    '</items>',
    '</price>',
    '',
  ].join('\n')
}
