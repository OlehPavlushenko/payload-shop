// «Переїзд»: Weblium's catalogue export (CSV, headers «❌ID», «❌Variant», «Name (en)», «Old Price», «Sale Price»…) → items.
// One row per variant; «❌ID» is the product's address and groups its variants, «Option» holds «Колір: синя», «Old Price»
// is the regular price and «Sale Price» the lower one, photos come as «[noname|gallery](http://…/original)». The text's
// styled spans become real paragraphs, headings and lists, and «Назва: значення» lines under «Характеристики» become
// characteristics. Stock isn't exported when the shop doesn't track it. Used by ./readTable.server; shapes: ./source.
import { kop, text, type Param, type SourceItem } from './source'

export const isWeblium = (head: string[]) => {
  const h = head.map((x) => x.replace(/^❌/, '').trim())
  return head.includes('❌ID') && h.includes('Variant') && h.includes('Old Price')
}

const BLOCK =
  /<span style="display:block" class="w-text-block\s*">\s*<span class="w-text-content">([\s\S]*?)<\/span>\s*<\/span>(?=\s*(?:<br|<ul|<ol|<p|<span style="display:block"|$))/g
const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;| /g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Weblium's description → clean HTML and the characteristics listed in it. */
export function webliumText(raw: string | null): { html: string | null; params: Param[] } {
  if (!raw) return { html: null, params: [] }
  const params: Param[] = []
  const src = raw
    .replace(BLOCK, (_, inner: string) => `<p>${inner.trim()}</p>`)
    .replace(/<(p|ul|ol)\s[^>]*>/g, '<$1>')
    .replace(
      /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/g,
      '<p><span style="font-weight:bold">$1</span></p>',
    )
  const chunks = src.split(/(<p>[\s\S]*?<\/p>|<[uo]l>[\s\S]*?<\/[uo]l>)/)
  if (chunks.length < 2) return { html: raw, params }
  // Odd chunks are the known blocks; text left between them is kept as a paragraph of its own
  const parts = chunks.flatMap((c, i) => (i % 2 ? [c] : plain(c) ? [`<p>${c}</p>`] : []))
  const out: string[] = []
  let bullets: string[] = []
  let inSpecs = false
  const flush = () => {
    if (bullets.length) out.push(`<ul>${bullets.map((b) => `<li>${b}</li>`).join('')}</ul>`)
    bullets = []
  }
  for (const part of parts) {
    if (!part.startsWith('<p>')) {
      flush()
      inSpecs = false
      out.push(part.replace(/\n/g, ''))
      continue
    }
    const words = plain(part)
    if (!words) continue
    // A title: a short line that ends with «:», or one all in bold
    const rest = plain(part.replace(/<span style="font-weight:bold">[\s\S]*?<\/span>/g, ''))
    const bold = /font-weight:bold/.test(part) && !/[\p{L}\d]/u.test(rest)
    const specsTitle = /^\P{L}*характеристики\P{L}*$/iu.test(words)
    if (specsTitle || (words.length <= 60 && (bold || /^[^.!?:]+:$/.test(words)))) {
      flush()
      inSpecs = specsTitle
      if (!specsTitle) out.push(`<h3>${words.replace(/^[^\p{L}\d«]+|[^\p{L}\d»?!)]+$/gu, '')}</h3>`)
      continue
    }
    const spec = inSpecs && words.match(/^\P{L}*([^:]{2,40}):\s*(.+?)[.;]?$/u)
    if (spec) {
      params.push({ name: spec[1].trim(), value: spec[2].trim() })
      continue
    }
    inSpecs = false
    const inner = part
      .slice(3, -4)
      .replace(/<span style="font-weight:bold">([\s\S]*?)<\/span>/g, '<strong>$1</strong>')
      .replace(/<\/?span[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    const bullet = inner.match(/^(?:[*•–-]|✔️?|✅)\s+(.+)$/u)
    if (bullet) bullets.push(bullet[1])
    else {
      flush()
      out.push(`<p>${inner}</p>`)
    }
  }
  flush()
  return { html: out.join('') || null, params }
}

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function fromWeblium(rows: unknown[][]): { items: SourceItem[]; warnings: string[] } {
  const head = rows[0].map((c) =>
    String(c ?? '')
      .replace(/^❌/, '')
      .trim(),
  )
  // «Name (en)» or another language of the shop: the first column of that name
  const at = (name: string) =>
    head.findIndex((h) => h === name || h.replace(/ \([a-z]{2}\)$/i, '') === name)
  const col = Object.fromEntries(
    [
      'ID',
      'Variant',
      'Name',
      'Description',
      'SEO Title',
      'SEO Description',
      'Visibility',
      'Availability Status',
      'Track Inventory',
      'Inventory Saldo',
      'SKU',
      'Old Price',
      'Sale Price',
      'Categories',
      'Images',
      'URL',
      'Option',
    ].map((n) => [n, at(n)]),
  )
  const warnings: string[] = []
  const bySku = new Map<string, Map<string, string>>()
  const items: SourceItem[] = []
  for (const r of rows.slice(1)) {
    const cell = (n: string) => (col[n] >= 0 ? text(r[col[n]]) : null)
    const id = cell('ID')
    const title = cell('Name')
    if (!id || !title) continue
    const regular = kop(cell('Old Price'))
    // «0» in the sale column means no sale
    const sale = kop(cell('Sale Price')) || null
    const status = cell('Availability Status') ?? ''
    const tracked = /^(yes|true)$/i.test(cell('Track Inventory') ?? '')
    const body = webliumText(cell('Description'))
    if (status === 'available_for_order')
      body.params.push({ name: 'Наявність', value: 'Під замовлення' })
    const option = cell('Option')
    const cut = option?.indexOf(':') ?? -1
    const sku = cell('SKU')
    if (sku) bySku.set(sku, (bySku.get(sku) ?? new Map()).set(id, title))
    items.push({
      key: `${id}:${cell('Variant') ?? ''}`,
      group: id,
      title,
      sku,
      price: sale ?? regular,
      oldPrice: sale != null && regular != null && regular > sale ? regular : null,
      stock: tracked ? Number(cell('Inventory Saldo') ?? 0) || 0 : null,
      available: /^(in_stock|available_for_order)$/.test(status),
      description: body.html,
      pictures: [...(cell('Images') ?? '').matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) =>
        m[1].replace(/^http:/, 'https:'),
      ),
      // A Weblium category name may hold commas: the cell is one name
      categoryPath: [cell('Categories')].filter((c): c is string => !!c),
      url: cell('URL'),
      params: body.params,
      variantValues:
        option && cut > 0
          ? [{ name: option.slice(0, cut).trim(), value: upper(option.slice(cut + 1).trim()) }]
          : undefined,
      slug: id,
      seo: { title: cell('SEO Title'), description: cell('SEO Description') },
      hidden: /^(no|false)$/i.test(cell('Visibility') ?? ''),
    })
  }
  for (const [sku, products] of bySku)
    if (products.size > 1)
      warnings.push(
        `Артикул ${sku} мають різні товари: ${[...products.values()].map((t) => `«${t}»`).join(', ')}. Дайте кожному свій.`,
      )
  return { items, warnings }
}
