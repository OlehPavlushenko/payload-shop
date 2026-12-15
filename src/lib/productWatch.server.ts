// «Повідомити в Telegram» / «Стежити за ціною» (server only): the product page asks for a deep link
// t.me/<bot>?start=w<productId>_<s|p>_<sig> (sig = HMAC with PAYLOAD_SECRET, so links can't be made up); when the
// buyer presses Start, linkWatchers() (called from the shared getUpdates read in lib/buyerTelegram.server, so
// offsets stay as notify.forgetOldUpdates keeps them) saves a ProductWatches row and answers in the chat. The
// products / variants afterChange hooks (productWatchHook, variantWatchHook) then announce: back in stock (the
// stock watches are removed after that) or a lower price (the watch keeps going with the new price). Uses
// notify.server (tg, BOT), lib/currency, the Payload Local API.
// By e-mail too (stock only): watchByEmail saves { product, kind stock, email } from the product page's form; the
// announcement then goes as a letter (lib/emails.server buyerLetter) and the row is removed the same way.
import { createHmac } from 'node:crypto'
import type { CollectionAfterChangeHook, Payload } from 'payload'

import type { Product } from '@/payload-types'

import { siteUrl } from './checkout/drafts.server'
import { formatUAH } from './currency'
import { BOT, tg } from './notify.server'
import { esc } from './html'
import { buyerLetter } from './emails.server'

/** Saves an e-mail stock watch (once per product and address). false: no such product. */
export async function watchByEmail(payload: Payload, productId: number, email: string) {
  const product = await payload
    .findByID({
      collection: 'products',
      id: productId,
      depth: 0,
      overrideAccess: true,
      select: { title: true },
    })
    .catch(() => null)
  if (!product) return false
  const { totalDocs } = await payload.count({
    collection: 'product-watches',
    overrideAccess: true,
    where: {
      and: [
        { product: { equals: productId } },
        { kind: { equals: 'stock' } },
        { email: { equals: email } },
      ],
    },
  })
  if (!totalDocs)
    await payload.create({
      collection: 'product-watches',
      overrideAccess: true,
      data: { product: productId, kind: 'stock', email },
    })
  return true
}

export type WatchKind = 'stock' | 'price'
const K: Record<WatchKind, 's' | 'p'> = { stock: 's', price: 'p' }

const sig = (id: number, kind: WatchKind) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET ?? '')
    .update(`watch:${id}:${kind}`)
    .digest('base64url')
    .slice(0, 12)

let botName: string | null = null
async function bot() {
  if (!BOT()) return null
  if (!botName)
    botName =
      ((await tg('getMe').catch(() => null))?.result?.username as string | undefined) ?? null
  return botName
}

/** The deep link for the product page; null when the shop has no bot. */
export async function watchLink(productId: number, kind: WatchKind) {
  const name = await bot()
  return name ? `https://t.me/${name}?start=w${productId}_${K[kind]}_${sig(productId, kind)}` : null
}

const productUrl = (p: Pick<Product, 'slug'>) => `${siteUrl()}/products/${p.slug}`
const httpsOnly = (url: string) => /^https:\/\//.test(url) && !/localhost|127\.0\.0\.1/.test(url)

async function say(chat: string, lines: string[], url?: string) {
  const button = url && httpsOnly(url)
  await tg('sendMessage', {
    chat_id: chat,
    text: [...lines, ...(url && !button ? ['', esc(url)] : [])].join('\n'),
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(button ? { reply_markup: { inline_keyboard: [[{ text: 'Відкрити товар', url }]] } } : {}),
  }).catch(() => null)
}

type Update = { update_id: number; message?: { text?: string; chat?: { id: number } } }

/** Saves the watches of buyers who pressed Start on a product link in these updates; returns how many. */
export async function linkWatchers(payload: Payload, updates: Update[]) {
  let n = 0
  for (const u of updates) {
    const m = u.message?.text?.match(/^\/start w(\d+)_([sp])_([\w-]{12})$/)
    const chat = u.message?.chat?.id
    if (!m || !chat) continue
    const id = Number(m[1])
    const kind: WatchKind = m[2] === 's' ? 'stock' : 'price'
    if (sig(id, kind) !== m[3]) continue
    const { totalDocs } = await payload.count({
      collection: 'product-watches',
      overrideAccess: true,
      where: {
        and: [
          { product: { equals: id } },
          { kind: { equals: kind } },
          { chat: { equals: String(chat) } },
        ],
      },
    })
    if (totalDocs) continue
    const product = await payload
      .findByID({
        collection: 'products',
        id,
        depth: 0,
        overrideAccess: true,
        select: { title: true, slug: true, priceInUAH: true },
      })
      .catch(() => null)
    if (!product) continue
    await payload.create({
      collection: 'product-watches',
      overrideAccess: true,
      data: { product: id, kind, chat: String(chat), price: product.priceInUAH ?? null },
    })
    await say(
      String(chat),
      kind === 'stock'
        ? [`🔔 <b>${esc(product.title)}</b>`, 'Напишемо сюди, щойно товар зʼявиться в наявності.']
        : [
            `📉 <b>${esc(product.title)}</b>`,
            `Зараз ${esc(formatUAH(product.priceInUAH ?? 0))}. Напишемо, якщо ціна знизиться.`,
          ],
      productUrl(product),
    )
    n++
  }
  return n
}

/** Whether a watch for the product and kind was saved since a moment (the page waits for the buyer's Start). */
export async function watchedSince(
  payload: Payload,
  productId: number,
  kind: WatchKind,
  since: Date,
) {
  const { totalDocs } = await payload.count({
    collection: 'product-watches',
    overrideAccess: true,
    where: {
      and: [
        { product: { equals: productId } },
        { kind: { equals: kind } },
        { createdAt: { greater_than_equal: since.toISOString() } },
      ],
    },
  })
  return totalDocs > 0
}

async function announce(
  payload: Payload,
  product: Pick<Product, 'id' | 'title' | 'slug' | 'priceInUAH'>,
  what: { stock?: boolean; price?: number },
) {
  if (what.stock) {
    const { docs } = await payload.find({
      collection: 'product-watches',
      overrideAccess: true,
      pagination: false,
      depth: 0,
      where: { and: [{ product: { equals: product.id } }, { kind: { equals: 'stock' } }] },
    })
    for (const w of docs) {
      if (w.chat) {
        if (!BOT()) continue
        await say(
          w.chat,
          [
            `✅ <b>${esc(product.title)}</b> знову в наявності!`,
            `Ціна: ${esc(formatUAH(product.priceInUAH ?? 0))}`,
          ],
          productUrl(product),
        )
      } else if (w.email) {
        const sent = await buyerLetter(
          payload,
          w.email,
          `${product.title} знову в наявності`,
          'Товар знову в наявності',
          [
            `<b>${esc(product.title)}</b> — ви просили повідомити, коли він зʼявиться. Ціна: ${esc(formatUAH(product.priceInUAH ?? 0))}.`,
          ],
          { href: productUrl(product), label: 'Відкрити товар' },
        ).catch(() => false)
        if (!sent) continue
      }
      await payload.delete({ collection: 'product-watches', id: w.id, overrideAccess: true })
    }
  }
  if (what.price != null && BOT()) {
    const { docs } = await payload.find({
      collection: 'product-watches',
      overrideAccess: true,
      pagination: false,
      depth: 0,
      where: {
        and: [
          { product: { equals: product.id } },
          { kind: { equals: 'price' } },
          { price: { greater_than: what.price } },
        ],
      },
    })
    for (const w of docs) {
      if (!w.chat) continue
      await say(
        w.chat,
        [
          `📉 <b>${esc(product.title)}</b> подешевшав!`,
          `${esc(formatUAH(w.price ?? 0))} → <b>${esc(formatUAH(what.price))}</b>`,
        ],
        productUrl(product),
      )
      await payload.update({
        collection: 'product-watches',
        id: w.id,
        overrideAccess: true,
        data: { price: what.price },
      })
    }
  }
}

/** Products afterChange: back in stock (a simple product's stock 0 → more) or a lower price. Never throws. */
export const productWatchHook: CollectionAfterChangeHook<Product> = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (operation !== 'update' || !previousDoc) return doc
  const back = !doc.enableVariants && (previousDoc.inventory ?? 0) <= 0 && (doc.inventory ?? 0) > 0
  const cheaper = (doc.priceInUAH ?? 0) > 0 && (previousDoc.priceInUAH ?? 0) > (doc.priceInUAH ?? 0)
  if (back || cheaper) {
    void announce(req.payload, doc, {
      stock: back,
      price: cheaper ? (doc.priceInUAH ?? undefined) : undefined,
    }).catch((e) => req.payload.logger.error(`product watch: ${(e as Error).message}`))
  }
  return doc
}

/** Variants afterChange: a variant back in stock tells the product's stock watchers. Never throws. */
export const variantWatchHook: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (operation !== 'update' || !previousDoc) return doc
  if (!((previousDoc.inventory ?? 0) <= 0 && (doc.inventory ?? 0) > 0)) return doc
  const id = typeof doc.product === 'object' ? doc.product?.id : doc.product
  if (!id) return doc
  void req.payload
    .findByID({
      collection: 'products',
      id,
      depth: 0,
      overrideAccess: true,
      select: { title: true, slug: true, priceInUAH: true },
    })
    .then((p) => announce(req.payload, p, { stock: true }))
    .catch((e) => req.payload.logger.error(`variant watch: ${(e as Error).message}`))
  return doc
}
