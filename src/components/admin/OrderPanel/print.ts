// Printing from the order panel (browser only, no server): «Пакувальний лист» — an A4 page for whoever packs the
// parcel (order number, delivery, the goods with options and quantities as checkboxes, gifts marked, the buyer's
// comment and the «Подарунок» note) — and «Листівка» — the card text of a set made a gift, one A6 card per text,
// set large and centred (no order number: the card goes to the recipient), to put in the box. Both open a print window (an iframe in the page, so popup blockers
// don't stop it). The card texts come from contact.giftNote («листівка: «…»» lines, written by placeOrder).
import { KYIV_TZ } from '@/lib/dates'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)

/** The card texts in a gift note (one per set made a gift with a card). */
export function cardTexts(giftNote: string | null | undefined): string[] {
  return [...(giftNote ?? '').matchAll(/листівка: «([\s\S]*?)»(?=\n|$)/g)]
    .map((m) => m[1].trim())
    .filter(Boolean)
}

const page = (title: string, css: string, body: string) =>
  `<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>${body}</body></html>`

function printHtml(html: string) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText =
    'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  if (!doc) return frame.remove()
  doc.open()
  doc.write(html)
  doc.close()
  const go = () => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
    // Removed after the print dialog closes (print() blocks in most browsers; a delay covers the rest)
    setTimeout(() => frame.remove(), 60_000)
  }
  // Wait for the fonts / images of the page (none external: system fonts)
  if (doc.readyState === 'complete') setTimeout(go, 50)
  else frame.addEventListener('load', go, { once: true })
}

export const printCards = (texts: string[], orderNumber: number | string) =>
  printHtml(cardsPage(texts, orderNumber))

/** The cards as a printable page (one A6 page per text). */
export function cardsPage(texts: string[], orderNumber: number | string) {
  const css = `@page { size: 105mm 148mm; margin: 0 }
* { box-sizing: border-box }
body { margin: 0; font-family: Georgia, 'Times New Roman', serif; color: #1c2a1d }
.card { width: 105mm; height: 148mm; padding: 16mm 12mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; page-break-after: always; break-after: page }
.card:last-child { page-break-after: auto; break-after: auto }
.orn { width: 28mm; height: 0; border-top: 0.4mm solid #4a8a42; margin: 0 0 9mm }
.orn--end { margin: 9mm 0 0 }
p { margin: 0; font-size: 17pt; line-height: 1.45; font-style: italic; white-space: pre-line; overflow-wrap: anywhere }`
  const body = texts
    .map(
      (t) =>
        `<section class="card"><span class="orn"></span><p>${esc(t)}</p><span class="orn orn--end"></span></section>`,
    )
    .join('')
  return page(`Листівка до замовлення №${orderNumber}`, css, body)
}

type PackingOrder = {
  orderNumber: number | string
  createdAt?: string | null
  name: string
  phone: string
  delivery: string
  waybill?: string | null
  comment?: string | null
  giftNote?: string | null
  lines: OrderLine[]
}

export const printPacking = (order: PackingOrder) => printHtml(packingPage(order))

/** The packing list as a printable A4 page. */
export function packingPage(order: PackingOrder) {
  const css = `@page { size: A4; margin: 14mm }
* { box-sizing: border-box }
body { margin: 0; font: 11pt/1.4 system-ui, -apple-system, 'Segoe UI', Arial, sans-serif; color: #111 }
h1 { margin: 0 0 2mm; font-size: 18pt }
.meta { margin: 0 0 6mm; color: #444 }
.meta b { color: #111 }
table { width: 100%; border-collapse: collapse }
th { text-align: left; font-size: 9pt; text-transform: uppercase; letter-spacing: .06em; color: #666; border-bottom: 0.4mm solid #111; padding: 0 2mm 2mm }
td { padding: 3mm 2mm; border-bottom: 0.2mm solid #ccc; vertical-align: top }
td.box { width: 8mm } td.box span { display: inline-block; width: 4.5mm; height: 4.5mm; border: 0.3mm solid #111; border-radius: 0.6mm }
td.qty { width: 18mm; text-align: right; font-weight: 700; font-size: 13pt; white-space: nowrap }
small { display: block; color: #555 }
.tag { display: inline-block; margin-left: 2mm; padding: 0 1.6mm; border: 0.3mm solid #111; border-radius: 1mm; font-size: 8pt; font-weight: 700; text-transform: uppercase }
.note { margin-top: 6mm; padding: 3mm 4mm; border: 0.3mm solid #111; border-radius: 1.5mm; white-space: pre-line }
.note h2 { margin: 0 0 1.5mm; font-size: 10pt; text-transform: uppercase; letter-spacing: .06em }
.sign { margin-top: 12mm; display: flex; gap: 12mm; color: #444; font-size: 10pt }
.sign span { flex: 1; border-top: 0.2mm solid #888; padding-top: 1.5mm }`
  const units = order.lines.reduce((s, l) => s + l.quantity, 0)
  const rows = order.lines
    .map(
      (l) =>
        `<tr><td class="box"><span></span></td><td>${esc(l.title)}${l.gift ? '<span class="tag">подарунок</span>' : ''}${l.options ? `<small>${esc(l.options)}</small>` : ''}</td><td class="qty">${l.quantity} шт.</td></tr>`,
    )
    .join('')
  const when = order.createdAt
    ? new Date(order.createdAt).toLocaleString('uk-UA', {
        timeZone: KYIV_TZ,
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : ''
  const body = `<h1>Пакувальний лист · №${esc(String(order.orderNumber))}</h1>
<p class="meta">${esc(when)}<br><b>${esc(order.name)}</b>, ${esc(order.phone)}<br>${esc(order.delivery)}${order.waybill ? `<br>ТТН <b>${esc(order.waybill)}</b>` : ''}</p>
<table><thead><tr><th></th><th>Товар</th><th style="text-align:right">К-сть</th></tr></thead><tbody>${rows}</tbody></table>
<p class="meta" style="margin-top:3mm">Разом одиниць: <b>${units}</b></p>
${order.giftNote ? `<div class="note"><h2>Подарунок</h2>${esc(order.giftNote)}${cardTexts(order.giftNote).length ? '<br><br>☐ Листівку надруковано й вкладено' : ''}</div>` : ''}
${order.comment ? `<div class="note"><h2>Коментар покупця</h2>${esc(order.comment)}</div>` : ''}
<div class="sign"><span>Зібрав(ла)</span><span>Перевірив(ла)</span></div>`
  return page(`Пакувальний лист №${order.orderNumber}`, css, body)
}
