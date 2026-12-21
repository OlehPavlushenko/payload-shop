// A golden record of lib/discounts/server priceCartOnServer on a COPY of a database: prices a fixed list of carts
// (plain, quantities over the cap, variants, every promo code — upper / lower / unknown —, each «Збери свій набір» set,
// subscription lines, the admin's include, strict with a new and with an existing buyer) and writes the results as
// JSON, so a refactor of the discounts code can be checked: run it before and after, the two files must be the same.
// Also the read-only admin endpoints of lib/discounts/adminEndpoints as an admin (stats for 90 days and 10 years, each
// discount's warnings, codes count and CSV, «Перевірити на кошику»). Read-only. Run: DATABASE_URL=file:./data/smoke/smoke.db OUTBOUND_OFF=1 JOBS_OFF=1 PAYLOAD_PUSH=false
//   pnpm payload run scripts/discounts-golden.ts <out.json>
import { writeFileSync } from 'node:fs'

import config from '@payload-config'
import { getPayload, type PayloadRequest } from 'payload'

import { bundleDefs } from '@/lib/bundles.server'
import { discountAdminEndpoints } from '@/lib/discounts/adminEndpoints'
import { priceCartOnServer, type CartLineIn, type Customer } from '@/lib/discounts/server'

if (!/data\/(smoke|scale|cod-check)\//.test(process.env.DATABASE_URL ?? ''))
  throw new Error('Run it on a copy: data/smoke, data/scale or data/cod-check')
const out = process.argv.at(-1)
if (!out?.endsWith('.json')) throw new Error('Give the output file: <out.json>')
const payload = await getPayload({ config })

const { docs: products } = await payload.find({
  collection: 'products',
  where: { _status: { equals: 'published' } },
  sort: 'id',
  limit: 12,
  depth: 0,
  overrideAccess: true,
})
const { docs: variants } = await payload.find({
  collection: 'variants',
  sort: 'id',
  limit: 4,
  depth: 0,
  overrideAccess: true,
})
const { docs: discounts } = await payload.find({
  collection: 'discounts',
  sort: 'id',
  pagination: false,
  depth: 0,
  overrideAccess: true,
})
const { docs: orders } = await payload.find({
  collection: 'orders',
  where: { status: { not_in: ['cancelled', 'refunded'] } },
  sort: 'id',
  limit: 1,
  depth: 0,
  overrideAccess: true,
})
const defs = await bundleDefs(payload)

const line = (i: number, quantity = 1): CartLineIn => ({
  product: products[i % products.length].id,
  variant: null,
  quantity,
})
const variantLines: CartLineIn[] = variants.map((v) => ({
  product: typeof v.product === 'object' ? v.product.id : (v.product as number),
  variant: v.id,
  quantity: 1,
}))
const basic = [line(0), line(1, 2), line(2)]
const big = [line(0, 3), line(1, 5), line(3, 2), line(4)]
const o = orders[0]
const known: Customer = {
  email: o?.customerEmail ?? null,
  phone: (o?.contact as { phone?: string } | undefined)?.phone ?? null,
}
const fresh: Customer = { email: 'golden.new@example.com', phone: '+380670000001' }

type Case = { name: string; input: Parameters<typeof priceCartOnServer>[1] }
const cases: Case[] = [
  { name: 'empty', input: { items: [] } },
  { name: 'one', input: { items: [line(0)] } },
  { name: 'basic', input: { items: basic } },
  { name: 'big', input: { items: big } },
  { name: 'over the cap', input: { items: [line(0, 150), line(1, 0), line(2, -3)] } },
  { name: 'unknown product', input: { items: [{ product: 999999, variant: null, quantity: 1 }] } },
  { name: 'variants', input: { items: variantLines } },
  { name: 'unknown code', input: { items: basic, code: 'NO-SUCH-CODE' } },
  {
    name: 'subscribe first line',
    input: { items: basic, subscribe: [{ product: basic[0].product, variant: null }] },
  },
]
for (const d of discounts) {
  if (d.code) {
    for (const [tag, code] of [
      ['', d.code],
      [' lower', d.code.toLowerCase()],
    ] as const) {
      cases.push({ name: `code ${d.code}${tag}`, input: { items: big, code } })
    }
    cases.push({
      name: `code ${d.code} strict new`,
      input: { items: big, code: d.code, strict: true, customer: fresh },
    })
    cases.push({
      name: `code ${d.code} strict known`,
      input: { items: big, code: d.code, strict: true, customer: known },
    })
  }
  cases.push({ name: `include ${d.id}`, input: { items: big, include: d, code: d.code ?? null } })
}
for (const def of defs) {
  const ids = def.productIds.slice(0, Math.max(def.max, 2))
  const items = ids.map((p) => ({ product: p, variant: null, quantity: 1 }))
  if (def.must && !ids.includes(def.must))
    items.push({ product: def.must, variant: null, quantity: 1 })
  cases.push({
    name: `set ${def.slug}`,
    input: { items, bundles: [{ slug: def.slug, products: ids }] },
  })
  cases.push({
    name: `set ${def.slug} + code`,
    input: {
      items,
      bundles: [{ slug: def.slug, products: ids }],
      code: discounts.find((d) => d.code)?.code ?? null,
    },
  })
}

const results: Record<string, unknown> = {}
for (const c of cases) {
  try {
    results[c.name] = await priceCartOnServer(payload, c.input)
  } catch (e) {
    results[c.name] = { threw: (e as Error).message }
  }
}
// The admin endpoints as an admin (never «generate»: it writes)
const { docs: admins } = await payload.find({
  collection: 'users',
  where: { roles: { contains: 'admin' } },
  limit: 1,
  depth: 0,
  overrideAccess: true,
})
const call = async (
  path: string,
  method: string,
  id: number | null,
  query = '',
  body?: unknown,
) => {
  const ep = discountAdminEndpoints.find((e) => e.path === path && e.method === method)
  if (!ep) return { missing: `${method} ${path}` }
  const req = {
    payload,
    user: admins[0] ? { ...admins[0], collection: 'users' } : null,
    routeParams: id ? { id: String(id) } : {},
    url: `http://shop.test/api/discounts${path.replace(':id', String(id))}${query}`,
    json: async () => body,
  } as unknown as PayloadRequest
  const res = await ep.handler(req)
  return { status: res.status, body: await res.text() }
}
results['admin: no admin user'] = !admins.length
results['admin stats 90'] = await call('/stats', 'get', null, '?days=90')
results['admin stats 3650'] = await call('/stats', 'get', null, '?days=3650')
for (const d of discounts) {
  results[`admin ${d.id} warnings`] = await call('/:id/warnings', 'get', d.id)
  results[`admin ${d.id} codes`] = await call('/:id/codes', 'get', d.id)
  results[`admin ${d.id} codes.csv`] = await call('/:id/codes.csv', 'get', d.id)
  results[`admin ${d.id} preview`] = await call('/:id/preview', 'post', d.id, '', { items: big })
}

writeFileSync(out, JSON.stringify(results, null, 1))
console.log(`discounts golden: ${cases.length} carts → ${out}`)
process.exit(0)
