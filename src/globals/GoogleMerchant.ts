// «Google Merchant Center» global (google-merchant; app «merchant» in «Додатки», owner only): the shop's Merchant ID and
// the API data source its products go into, plus what the sync remembers (sent offers per product, last push, the
// statuses from Google — hidden json). The page is the panel components/admin/MerchantPanel: steps to connect,
// «Перевірити й підключити», «Надіслати всі товари», «Оновити статуси», Google's reasons for rejected products.
// Endpoints (owner): GET /state, POST /connect, /push, /refresh. Logic in lib/merchant (sync.server, api.server).
import type { GlobalConfig, PayloadRequest } from 'payload'

import { allow, can } from '@/access/roles'
import { fail, jsonBody } from '@/lib/api.server'

type Handler = (req: PayloadRequest) => Promise<Response>
const owner =
  (fn: Handler): Handler =>
  async (req) => {
    if (!can(req.user, 'setup')) return fail('Лише для власника чи розробника', 403)
    try {
      return await fn(req)
    } catch (e) {
      return fail((e as Error).message)
    }
  }

export const GoogleMerchant: GlobalConfig = {
  slug: 'google-merchant',
  label: 'Google Merchant Center',
  access: { read: allow('setup'), update: allow('setup') },
  admin: {
    description:
      'Товари магазину в Google: безкоштовні покази в Google Покупках і реклама товарів. Зміни ціни й наявності надходять у Google за кілька секунд.',
  },
  endpoints: [
    {
      path: '/state',
      method: 'get',
      handler: owner(async (req) => {
        const { serviceEmail } = await import('@/lib/merchant/api.server')
        const { merchantReady } = await import('@/lib/merchant/sync.server')
        const s = (await req.payload.findGlobal({
          slug: 'google-merchant',
          depth: 2,
          overrideAccess: true,
        })) as import('@/lib/merchant/sync.server').MerchantDoc
        const { siteUrl } = await import('@/lib/seo')
        return Response.json({
          serviceEmail: serviceEmail(),
          merchantId: s.merchantId ?? null,
          dataSource: s.dataSource ?? null,
          ready: merchantReady(s),
          products: Object.values(s.sent ?? {}).reduce((n, a) => n + a.length, 0),
          lastPush: s.lastPush ?? null,
          status: s.status ?? null,
          site: siteUrl(),
        })
      }),
    },
    {
      path: '/connect',
      method: 'post',
      handler: owner(async (req) => {
        const b = await jsonBody<{ merchantId?: string }>(req)
        const merchantId = String(b.merchantId ?? '').replace(/\D/g, '')
        if (merchantId.length < 6 || merchantId.length > 20)
          return fail(
            'Ідентифікатор Merchant Center — це число з правого верхнього кута Merchant Center.',
          )
        const { ensureDataSource } = await import('@/lib/merchant/sync.server')
        const dataSource = await ensureDataSource(merchantId)
        await req.payload.updateGlobal({
          slug: 'google-merchant',
          overrideAccess: true,
          req,
          data: { merchantId, dataSource },
        })
        return Response.json({ ok: true, dataSource })
      }),
    },
    {
      path: '/push',
      method: 'post',
      handler: owner(async (req) => {
        const { pushProducts } = await import('@/lib/merchant/sync.server')
        return Response.json({ ok: true, ...(await pushProducts(req.payload, 'all')) })
      }),
    },
    {
      path: '/refresh',
      method: 'post',
      handler: owner(async (req) => {
        const { refreshStatus } = await import('@/lib/merchant/sync.server')
        return Response.json({ ok: true, status: await refreshStatus(req.payload) })
      }),
    },
  ],
  fields: [
    {
      name: 'panel',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/MerchantPanel' } },
    },
    { name: 'merchantId', type: 'text', admin: { hidden: true } },
    { name: 'dataSource', type: 'text', admin: { hidden: true } },
    { name: 'sent', type: 'json', admin: { hidden: true } },
    { name: 'status', type: 'json', admin: { hidden: true } },
    { name: 'lastPush', type: 'json', admin: { hidden: true } },
  ],
}
