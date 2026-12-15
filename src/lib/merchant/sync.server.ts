// Google Merchant Center sync («Додатки → Google Merchant Center», global google-merchant): the published catalogue
// (lib/feeds.server loadFeed — the same offers as the XML feed: variants as items of a group, old price as price +
// sale price, stock, photos, brand, Google category) pushed to the shop's Merchant Center through the Merchant API
// (lib/merchant/api.server), and the products' statuses (approved / pending / rejected with Google's reasons) pulled
// back for the admin. A product saved in the admin, sold or restocked is pushed ~10 s later (merchantHook on products
// and variants); a full push + status check runs nightly (payload.config job merchantSync) and from the admin.
// What was sent is remembered per product (google-merchant.sent) so a removed variant or an unpublished product is
// deleted in Google too. Off unless the app is on, the Merchant ID and data source are set and the key is on the
// server. Server only.
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, Payload } from 'payload'

import type { FeedOffer } from '@/lib/feeds.server'
import { featureOn } from '@/lib/features'

import { accountPath, merchantApi, MerchantError, serviceKey } from './api.server'

export const LANG = 'uk'
export const LABEL = 'UA'

export type MerchantIssue = {
  offerId: string
  title: string
  problems: { text: string; severity: string; attribute?: string }[]
}
export type MerchantStatus = {
  checkedAt: string
  total: number
  approved: number
  pending: number
  disapproved: number
  issues: MerchantIssue[]
}
export type MerchantDoc = {
  merchantId?: string | null
  dataSource?: string | null
  sent?: Record<string, string[]> | null
  status?: MerchantStatus | null
  lastPush?: {
    at: string
    sent: number
    deleted: number
    failed: number
    error?: string | null
  } | null
}

const settings = async (payload: Payload) =>
  (await payload.findGlobal({
    slug: 'google-merchant',
    overrideAccess: true,
    depth: 0,
  })) as MerchantDoc

/** Ready to send: the app on, a Merchant ID with its data source, the key on the server. */
export const merchantReady = (s: MerchantDoc) =>
  featureOn('merchant') && !!s.merchantId && !!s.dataSource && !!serviceKey()

const money = (uah: number) => ({
  amountMicros: String(Math.round(uah * 1_000_000)),
  currencyCode: 'UAH',
})
const isColor = (name: string) => /кол[іi]р|колор|цвет|colou?r/i.test(name)
const isSize = (name: string) => /розм[іi]р|размер|size/i.test(name)

/** One feed offer → Merchant API ProductInput (products_v1). */
export function toInput(o: FeedOffer, shop: string) {
  const color = o.params.find((p) => isColor(p.name))?.value
  const size = o.params.find((p) => isSize(p.name))?.value
  return {
    offerId: o.id,
    contentLanguage: LANG,
    feedLabel: LABEL,
    productAttributes: {
      title: o.shoppingTitle.slice(0, 150),
      description: o.text.slice(0, 5000),
      link: o.url,
      ...(o.images[0] ? { imageLink: o.images[0] } : {}),
      ...(o.images.length > 1 ? { additionalImageLinks: o.images.slice(1, 11) } : {}),
      availability: o.quantity > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
      // With an old price: price = the old one, salePrice = what the buyer pays (as in the XML feed)
      price: money(o.oldPrice ?? o.price),
      ...(o.oldPrice ? { salePrice: money(o.price) } : {}),
      brand: o.brand ?? shop,
      ...(o.sku ? { mpn: o.sku } : {}),
      identifierExists: false,
      condition: 'NEW',
      ...(o.googleCategory ? { googleProductCategory: String(o.googleCategory) } : {}),
      ...(o.categoryPath.length ? { productTypes: [o.categoryPath.join(' > ')] } : {}),
      ...(o.groupId ? { itemGroupId: o.groupId } : {}),
      ...(color ? { color } : {}),
      ...(size ? { size } : {}),
    },
  }
}

const productOf = (o: FeedOffer) => o.groupId ?? o.id

// One push at a time (the «sent» list is read and written by each)
let chain: Promise<unknown> = Promise.resolve()
const serial = <T>(fn: () => Promise<T>): Promise<T> => {
  const run = chain.then(fn, fn)
  chain = run.catch(() => undefined)
  return run
}

/** Push the given products (or the whole catalogue) and delete in Google what is no longer there. */
export function pushProducts(payload: Payload, which: 'all' | string[]) {
  return serial(async () => {
    const s = await settings(payload)
    if (!merchantReady(s)) throw new MerchantError('Google Merchant не підключено.')
    const { loadFeed } = await import('@/lib/feeds.server')
    const { siteName } = await import('@/lib/seo')
    const { offers } = await loadFeed()
    const shop = siteName()
    const byProduct = new Map<string, FeedOffer[]>()
    for (const o of offers) byProduct.set(productOf(o), [...(byProduct.get(productOf(o)) ?? []), o])
    const sent: Record<string, string[]> = { ...(s.sent ?? {}) }
    const scope =
      which === 'all' ? [...new Set([...byProduct.keys(), ...Object.keys(sent)])] : which
    const account = accountPath(s.merchantId!)
    const ds = encodeURIComponent(s.dataSource!)
    let pushed = 0
    let deleted = 0
    let failed = 0
    let lastError: string | null = null
    for (const id of scope) {
      const now = byProduct.get(id) ?? []
      const ok: string[] = []
      for (const o of now) {
        try {
          await merchantApi(
            'POST',
            `/products/v1/${account}/productInputs:insert?dataSource=${ds}`,
            toInput(o, shop),
          )
          ok.push(o.id)
          pushed++
        } catch (e) {
          failed++
          lastError = (e as Error).message
          if ((e as MerchantError).status === 401 || (e as MerchantError).status === 403) throw e
        }
      }
      const gone = (sent[id] ?? []).filter((offerId) => !now.some((o) => o.id === offerId))
      for (const offerId of gone) {
        try {
          await merchantApi(
            'DELETE',
            `/products/v1/${account}/productInputs/${encodeURIComponent(`${LANG}~${LABEL}~${offerId}`)}?dataSource=${ds}`,
          )
          deleted++
        } catch (e) {
          // Already gone in Google: forget it too
          if ((e as MerchantError).status !== 404) {
            failed++
            lastError = (e as Error).message
            ok.push(offerId)
          }
        }
      }
      if (ok.length) sent[id] = ok
      else delete sent[id]
    }
    const lastPush = {
      at: new Date().toISOString(),
      sent: pushed,
      deleted,
      failed,
      error: lastError,
    }
    await payload.updateGlobal({
      slug: 'google-merchant',
      overrideAccess: true,
      context: { disableRevalidate: true },
      data: { sent, lastPush } as never,
    })
    return lastPush
  })
}

type ApiProduct = {
  offerId?: string
  productAttributes?: { title?: string }
  productStatus?: {
    destinationStatuses?: {
      approvedCountries?: string[]
      pendingCountries?: string[]
      disapprovedCountries?: string[]
    }[]
    itemLevelIssues?: {
      severity?: string
      description?: string
      detail?: string
      attribute?: string
    }[]
  }
}

/** Statuses from Google: how many products are approved / pending / rejected and why (the first 100 with problems). */
export async function refreshStatus(payload: Payload): Promise<MerchantStatus> {
  const s = await settings(payload)
  if (!merchantReady(s)) throw new MerchantError('Google Merchant не підключено.')
  const status: MerchantStatus = {
    checkedAt: new Date().toISOString(),
    total: 0,
    approved: 0,
    pending: 0,
    disapproved: 0,
    issues: [],
  }
  let pageToken = ''
  for (let page = 0; page < 20; page++) {
    const j = await merchantApi<{ products?: ApiProduct[]; nextPageToken?: string }>(
      'GET',
      `/products/v1/${accountPath(s.merchantId!)}/products?pageSize=1000${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`,
    )
    for (const p of j.products ?? []) {
      status.total++
      const d = p.productStatus?.destinationStatuses ?? []
      if (d.some((x) => x.disapprovedCountries?.length)) status.disapproved++
      else if (d.some((x) => x.pendingCountries?.length) || !d.length) status.pending++
      else status.approved++
      const problems = (p.productStatus?.itemLevelIssues ?? [])
        .filter((i) => i.severity === 'DISAPPROVED' || i.severity === 'DEMOTED')
        .map((i) => ({
          text: [i.description, i.detail].filter(Boolean).join(' — '),
          severity: i.severity ?? '',
          attribute: i.attribute,
        }))
      if (problems.length && status.issues.length < 100)
        status.issues.push({
          offerId: p.offerId ?? '',
          title: p.productAttributes?.title ?? '',
          problems,
        })
    }
    if (!j.nextPageToken) break
    pageToken = j.nextPageToken
  }
  await payload.updateGlobal({
    slug: 'google-merchant',
    overrideAccess: true,
    context: { disableRevalidate: true },
    data: { status } as never,
  })
  return status
}

/** Find or create the shop's API data source in Merchant Center (products go into it). */
export async function ensureDataSource(merchantId: string): Promise<string> {
  const account = accountPath(merchantId)
  const list = await merchantApi<{
    dataSources?: {
      name: string
      input?: string
      primaryProductDataSource?: unknown
      displayName?: string
    }[]
  }>('GET', `/datasources/v1/${account}/dataSources?pageSize=100`)
  const mine = (list.dataSources ?? []).find(
    (d) => d.input === 'API' && d.primaryProductDataSource && d.displayName === DATA_SOURCE_NAME,
  )
  if (mine) return mine.name
  const made = await merchantApi<{ name: string }>(
    'POST',
    `/datasources/v1/${account}/dataSources`,
    {
      displayName: DATA_SOURCE_NAME,
      primaryProductDataSource: { contentLanguage: LANG, feedLabel: LABEL, countries: ['UA'] },
    },
  )
  return made.name
}
export const DATA_SOURCE_NAME = 'Товари з сайту (API)'

// Products saved, sold or restocked → pushed together ~10 s later
const waiting = new Set<string>()
let timer: ReturnType<typeof setTimeout> | null = null
function schedule(payload: Payload, productId: string) {
  waiting.add(productId)
  timer ??= setTimeout(() => {
    timer = null
    const ids = [...waiting]
    waiting.clear()
    void (async () => {
      try {
        if (!merchantReady(await settings(payload))) return
        await pushProducts(payload, ids)
      } catch (e) {
        payload.logger.warn(`[merchant] push failed: ${(e as Error).message}`)
      }
    })()
  }, 10_000)
}

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id?: unknown }).id : v)

/** afterChange / afterDelete for products and variants: the product goes to Google again (drafts and autosaves skip). */
export const merchantHook: CollectionAfterChangeHook = ({ doc, collection, req }) => {
  if (!featureOn('merchant') || req.query?.autosave === 'true') return doc
  const d = doc as { id: unknown; product?: unknown; _status?: string }
  const productId = collection.slug === 'variants' ? idOf(d.product) : d.id
  if (productId != null) schedule(req.payload, String(productId))
  return doc
}
export const merchantDeleteHook: CollectionAfterDeleteHook = ({ doc, collection, req }) => {
  if (!featureOn('merchant')) return doc
  const d = doc as { id: unknown; product?: unknown }
  const productId = collection.slug === 'variants' ? idOf(d.product) : d.id
  if (productId != null) schedule(req.payload, String(productId))
  return doc
}

/** The nightly job: everything again (fixes what a failed push missed) and fresh statuses. Quiet when not connected. */
export async function merchantNightly(payload: Payload) {
  if (!merchantReady(await settings(payload))) return
  try {
    const r = await pushProducts(payload, 'all')
    const s = await refreshStatus(payload)
    payload.logger.info(
      `[merchant] nightly: sent ${r.sent}, deleted ${r.deleted}, failed ${r.failed}; approved ${s.approved}, rejected ${s.disapproved}`,
    )
  } catch (e) {
    payload.logger.warn(`[merchant] nightly failed: ${(e as Error).message}`)
  }
}
