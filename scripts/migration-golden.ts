// A golden record of «Переїзд» (lib/migration: readCatalogue → planImport → runImport) on a COPY of a database: a small
// YML feed (a category tree with old addresses, brands, a variant group, characteristics, a simple product) and a
// Prom-style table are planned, imported (published, with 301 redirects) and imported again (it must update, not
// copy); the reports, the progress and what was made — products, variants, categories, redirects (no dates, no random
// row ids) — are
// written as JSON, so a refactor of lib/migration can be checked: run it on two identical copies before and after,
// the two files must be the same. No photos (nothing is downloaded). Writes only to the copy.
// Run: DATABASE_URL=file:./data/smoke/<copy>.db OUTBOUND_OFF=1 JOBS_OFF=1 PAYLOAD_PUSH=false
//   pnpm payload run scripts/migration-golden.ts <out.json>
import { writeFileSync } from 'node:fs'

import config from '@payload-config'
import { getPayload } from 'payload'

import { planImport, runImport } from '@/lib/migration/import.server'
import { readCatalogue } from '@/lib/migration/read.server'

if (!/data\/(smoke|scale|cod-check)\//.test(process.env.DATABASE_URL ?? ''))
  throw new Error('Run it on a copy: data/smoke, data/scale or data/cod-check')
const out = process.argv.at(-1)
if (!out?.endsWith('.json')) throw new Error('Give the output file: <out.json>')
const payload = await getPayload({ config })

const yml = `<?xml version="1.0" encoding="UTF-8"?><yml_catalog><shop><name>Old shop</name>
<currencies><currency id="UAH" rate="1"/></currencies>
<categories>
  <category id="10">Голден Косметика</category>
  <category id="11" parentId="10">Голден Креми</category>
  <category id="12" parentId="10">Голден Сироватки</category>
</categories>
<offers>
  <offer id="gy1" group_id="gg1" available="true"><name>Голден крем 50 мл</name><price>300</price><categoryId>11</categoryId><vendor>Голден Бренд</vendor><vendorCode>GLD-50</vendorCode><param name="Обʼєм">50 мл</param><param name="Тип шкіри">Суха</param><url>https://old.example/golden-krem-50</url><description>Крем для сухої шкіри. Зволожує на 24 години.</description></offer>
  <offer id="gy2" group_id="gg1" available="false"><name>Голден крем 100 мл</name><price>500</price><oldprice>600</oldprice><categoryId>11</categoryId><vendor>Голден Бренд</vendor><vendorCode>GLD-100</vendorCode><param name="Обʼєм">100 мл</param><param name="Тип шкіри">Суха</param><url>https://old.example/golden-krem-100</url></offer>
  <offer id="gy3" available="true"><name>Голден сироватка з вітаміном C</name><price>420</price><categoryId>12</categoryId><vendor>Інший Голден</vendor><vendorCode>GLD-SER</vendorCode><param name="Обʼєм">30 мл</param><url>https://old.example/golden-serum</url><description>Вирівнює тон. Для щоденного догляду.</description></offer>
</offers></shop></yml_catalog>`

const csv = [
  'Код_товару;Назва_позиції;Опис;Ціна;Валюта;Наявність;Кількість;Назва_групи;Виробник;Ідентифікатор_товару',
  'GLD-T1;Голден чай трав’яний 100 г;Збір трав для вечора.;150;UAH;+;12;Голден Чаї;Голден Бренд;gt1',
  'GLD-T2;Голден чай зелений 50 г;Класичний зелений чай.;99,50;UAH;-;0;Голден Чаї;;gt2',
].join('\n')

const result: Record<string, unknown> = {}
const noNet = async (u: string): Promise<URL> => {
  throw new Error(`no network in the golden run: ${u}`)
}
for (const [name, buf, file] of [
  ['yml', Buffer.from(yml), 'feed.xml'],
  ['table', Buffer.from(csv), 'export-products.csv'],
] as const) {
  const cat = await readCatalogue(buf, file)
  result[`${name} plan 1`] = await planImport(payload, cat)
  result[`${name} run 1`] = await runImport(
    payload,
    cat,
    { publish: true, redirects: true, checkUrl: noNet },
    () => {},
  )
  result[`${name} plan 2`] = await planImport(payload, cat)
  result[`${name} run 2`] = await runImport(
    payload,
    cat,
    { publish: true, redirects: true, checkUrl: noNet },
    () => {},
  )
}

// What was made (only the golden records: «Голден» / GLD-), without dates
const strip = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(strip)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>)
            .filter(([k]) => !['createdAt', 'updatedAt', '_status_updatedAt', 'sizes'].includes(k))
            // array rows get random ids
            .filter(([k, x]) => !(k === 'id' && typeof x === 'string' && /^[0-9a-f]{24}$/.test(x)))
            .map(([k, x]) => [k, strip(x)]),
        )
      : v
const { docs: products } = await payload.find({
  collection: 'products',
  where: { title: { like: 'Голден' } },
  sort: 'id',
  pagination: false,
  depth: 0,
  draft: true,
  overrideAccess: true,
})
const { docs: variants } = await payload.find({
  collection: 'variants',
  where: { product: { in: products.map((p) => p.id) } },
  sort: 'id',
  pagination: false,
  depth: 0,
  overrideAccess: true,
})
const { docs: categories } = await payload.find({
  collection: 'categories',
  where: { title: { like: 'Голден' } },
  sort: 'id',
  pagination: false,
  depth: 0,
  overrideAccess: true,
})
const { docs: redirects } = await payload.find({
  collection: 'redirects',
  where: { from: { like: 'golden' } },
  sort: 'id',
  pagination: false,
  depth: 0,
  overrideAccess: true,
})
result.products = strip(products)
result.variants = strip(variants)
result.categories = strip(categories)
result.redirects = strip(redirects)
writeFileSync(out, JSON.stringify(result, null, 1))
console.log(
  `migration golden: ${products.length} products, ${variants.length} variants, ${categories.length} categories, ${redirects.length} redirects → ${out}`,
)
process.exit(0)
