// Scale test, step 2 (run by scripts/scale.mjs inside `payload run` on the scale copy, DATABASE_URL=data/scale/shop.db):
// the made-up YML through the same «Переїзд» code an owner uses (lib/migration readCatalogue → planImport →
// runImport: categories, brands, products, variants, 301 redirects), timed. Writes data/scale/import.json (the
// report, seconds, products a second, errors). Uses the Payload Local API.
import { readFileSync, writeFileSync } from 'node:fs'

import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { planImport, runImport } from '@/lib/migration/import.server'
import { readCatalogue } from '@/lib/migration/read.server'

const file = process.env.SCALE_YML || 'data/scale/catalogue.yml'
const payload = await getPayload({ config: configPromise })

let t = Date.now()
const cat = await readCatalogue(readFileSync(file), 'catalogue.yml')
const readS = (Date.now() - t) / 1000
t = Date.now()
const plan = await planImport(payload, cat)
const planS = (Date.now() - t) / 1000
console.log(
  `[scale] read ${cat.products.length} products in ${readS}s, plan in ${planS}s: create ${plan.create}, categories +${plan.categories.create}, brands +${plan.brands.create}, variants ${plan.variants}`,
)

t = Date.now()
let last = 0
const done = await runImport(payload, cat, { publish: true, redirects: true }, (p) => {
  if (p.done - last >= 500 || p.done === p.total) {
    last = p.done
    const s = (Date.now() - t) / 1000
    console.log(
      `[scale] ${p.stage}: ${p.done}/${p.total} · ${s.toFixed(0)}s · ${(p.done / Math.max(s, 1)).toFixed(1)}/s · failed ${p.failed}`,
    )
  }
})
const importS = (Date.now() - t) / 1000
writeFileSync(
  'data/scale/import.json',
  JSON.stringify(
    {
      products: cat.products.length,
      readS,
      planS,
      importS,
      perSecond: +(done.done / importS).toFixed(1),
      created: done.created,
      updated: done.updated,
      failed: done.failed,
      redirects: done.redirects,
      errors: done.errors.slice(0, 20),
    },
    null,
    2,
  ),
)
console.log(
  `[scale] import done in ${importS.toFixed(0)}s: created ${done.created}, failed ${done.failed}, redirects ${done.redirects}`,
)
process.exit(0)
