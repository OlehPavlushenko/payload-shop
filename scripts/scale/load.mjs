// Scale test: many shoppers at once on the scale server (:3300). Each virtual shopper loops over a realistic mix —
// home, catalogue with random filters / sorts / pages, categories, brands, products, header search and the search
// page, filter counts, the cart's re-pricing (POST /next/cart/price) and the interest beacons (POST /next/track,
// a DB write) — for the given seconds. Prints requests per second, p50 / p95 / p99 per kind, errors and the slowest
// URLs; the result goes to data/scale/load-<users>.json.
// Run: node scripts/scale/load.mjs <base> [users=20] [seconds=60] [--even] (or `pnpm scale load 20 60`). Uses node:sqlite + fetch.
// A live shop: --db=payload-shop.db (slugs and ids from a copy of its catalogue), --no-writes (no analytics beacons,
// so the shop's numbers stay clean), --tag=live (result file name); scripts/scale/ramp.mjs runs it step by step.
import { writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const [base = 'http://localhost:3300', usersArg, secondsArg] = process.argv.slice(2)
const USERS = Number(usersArg || 20)
const SECONDS = Number(secondsArg || 60)
// --even: every product equally likely (the worst case for page caches); by default a few popular products take
// most views, as in a real shop (the first ~5 % of a shuffled list get about half)
const EVEN = process.argv.includes('--even')

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1]
const NO_WRITES = process.argv.includes('--no-writes')
const TAG = arg('tag') ?? ''
const db = new DatabaseSync(arg('db') ?? 'data/scale/shop.db', { readOnly: true })
const products = db.prepare("SELECT id, slug FROM products WHERE _status = 'published'").all()
const cats = db
  .prepare("SELECT slug, kind FROM categories WHERE kind IN ('section', 'category')")
  .all()
const brands = db.prepare("SELECT slug FROM categories WHERE kind = 'brand'").all()
db.close()

let s = 1
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
const pick = (a) => a[Math.floor(rnd() * a.length)]
const shuffled = [...products].sort(() => rnd() - 0.5)
const product = () =>
  EVEN ? pick(products) : shuffled[Math.floor(shuffled.length * Math.pow(rnd(), 3))]
const PURPOSES = [
  'immunity',
  'detox',
  'energy',
  'digestion',
  'weight',
  'calm',
  'brain',
  'skin',
  'antiage',
  'body',
]
const FORMS = ['capsules', 'powder', 'liquid', 'cream', 'gel', 'spray']
const SORTS = ['', 'price', '-price', 'title', '-createdAt']
const WORDS = [
  'крем',
  'сироватка',
  'колаген',
  'вітамін',
  'омега',
  'шампунь',
  'гель для душу',
  'протеїн',
  'маска',
  'чай',
  'магній',
]
const shopQuery = () => {
  const q = new URLSearchParams()
  if (rnd() < 0.6) q.set('purpose', pick(PURPOSES))
  if (rnd() < 0.4) q.set('form', pick(FORMS))
  if (rnd() < 0.3) q.set('stock', '1')
  if (rnd() < 0.3) {
    q.set('min', String(100 + Math.floor(rnd() * 300)))
    q.set('max', String(500 + Math.floor(rnd() * 1500)))
  }
  const sort = pick(SORTS)
  if (sort) q.set('sort', sort)
  if (rnd() < 0.2) q.set('page', String(2 + Math.floor(rnd() * 5)))
  const t = q.toString()
  return t ? `?${t}` : ''
}
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'
const JSON_POST = { 'Content-Type': 'application/json', Origin: base }

// [kind, weight, () => [url, init?]]
const MIX = [
  ['Головна', 8, () => ['/']],
  ['Каталог + фільтри', 18, () => [`/shop${shopQuery()}`]],
  ['Категорія', 14, () => [`/catalog/${pick(cats).slug}${rnd() < 0.5 ? shopQuery() : ''}`]],
  ['Бренд', 4, () => [`/brands/${pick(brands).slug}`]],
  ['Товар', 26, () => [`/products/${product().slug}`]],
  ['Пошук у шапці', 6, () => [`/next/search?q=${encodeURIComponent(pick(WORDS))}`]],
  ['Сторінка пошуку', 3, () => [`/search?q=${encodeURIComponent(pick(WORDS))}`]],
  ['Лічильники фільтрів', 6, () => [`/next/catalog/facets?purpose=${pick(PURPOSES)}`]],
  [
    'Кошик: перерахунок',
    8,
    () => {
      const items = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({
        product: pick(products).id,
        quantity: 1 + Math.floor(rnd() * 2),
      }))
      return [
        '/next/cart/price',
        { method: 'POST', headers: JSON_POST, body: JSON.stringify({ items }) },
      ]
    },
  ],
  [
    'Аналітика (запис)',
    7,
    () => [
      '/next/track',
      {
        method: 'POST',
        headers: JSON_POST,
        body: JSON.stringify({ events: [{ type: 'view', product: pick(products).id }] }),
      },
    ],
  ],
]
if (NO_WRITES)
  MIX.splice(
    MIX.findIndex((m) => m[0] === 'Аналітика (запис)'),
    1,
  )
const totalWeight = MIX.reduce((a, m) => a + m[1], 0)
const pickKind = () => {
  let r = rnd() * totalWeight
  for (const m of MIX) if ((r -= m[1]) <= 0) return m
  return MIX[0]
}

const stats = new Map() // kind → { ms: [], errors, bytes }
const slow = []
let done = 0
let notFound = 0
const stopAt = Date.now() + SECONDS * 1000

async function shopper() {
  while (Date.now() < stopAt) {
    const [kind, , make] = pickKind()
    const [url, init = {}] = make()
    const t = performance.now()
    let status = 0
    let bytes = 0
    try {
      const r = await fetch(base + url, {
        ...init,
        headers: { 'User-Agent': UA, ...(init.headers || {}) },
        redirect: 'manual',
      })
      bytes = (await r.arrayBuffer()).byteLength
      status = r.status
    } catch {
      status = 0
    }
    const ms = performance.now() - t
    const st = stats.get(kind) ?? { ms: [], errors: 0, bytes: 0 }
    st.ms.push(ms)
    st.bytes += bytes
    if (status === 404) notFound++
    if (status === 0 || status >= 500 || (status >= 400 && status !== 404)) st.errors++
    stats.set(kind, st)
    slow.push([ms, status, url])
    done++
  }
}

console.log(`[load] ${USERS} shoppers at once for ${SECONDS} s on ${base}…`)
const t0 = Date.now()
await Promise.all(Array.from({ length: USERS }, shopper))
const secs = (Date.now() - t0) / 1000

const pct = (a, p) => a[Math.min(a.length - 1, Math.floor((a.length * p) / 100))]
const rows = []
let errors = 0
const all = []
for (const [kind] of MIX) {
  const st = stats.get(kind)
  if (!st) continue
  const a = st.ms.sort((x, y) => x - y)
  all.push(...a)
  errors += st.errors
  rows.push({
    kind,
    n: a.length,
    p50: Math.round(pct(a, 50)),
    p95: Math.round(pct(a, 95)),
    p99: Math.round(pct(a, 99)),
    errors: st.errors,
    kb: Math.round(st.bytes / a.length / 1024),
  })
}
all.sort((x, y) => x - y)
console.log(
  '\n' +
    'Що'.padEnd(22) +
    'запитів'.padStart(8) +
    'p50 мс'.padStart(9) +
    'p95 мс'.padStart(9) +
    'p99 мс'.padStart(9) +
    'помилок'.padStart(9) +
    'KB'.padStart(7),
)
for (const r of rows)
  console.log(
    r.kind.padEnd(22) +
      String(r.n).padStart(8) +
      String(r.p50).padStart(9) +
      String(r.p95).padStart(9) +
      String(r.p99).padStart(9) +
      String(r.errors).padStart(9) +
      String(r.kb).padStart(7),
  )
const summary = {
  users: USERS,
  seconds: Math.round(secs),
  requests: done,
  perSecond: Math.round((done / secs) * 10) / 10,
  p50: Math.round(pct(all, 50)),
  p95: Math.round(pct(all, 95)),
  p99: Math.round(pct(all, 99)),
  errors,
  notFound,
}
console.log(
  `\nУсього: ${done} запитів за ${summary.seconds} с = ${summary.perSecond}/с · p50 ${summary.p50} мс · p95 ${summary.p95} мс · p99 ${summary.p99} мс · помилок ${errors}`,
)
const slowest = slow
  .sort((a, b) => b[0] - a[0])
  .slice(0, 8)
  .map(([ms, st, url]) => ({ ms: Math.round(ms), status: st, url }))
console.log('Найповільніші:')
for (const x of slowest)
  console.log(`  ${String(x.ms).padStart(6)} мс  ${x.status}  ${x.url.slice(0, 110)}`)
writeFileSync(
  `data/scale/load-${TAG ? `${TAG}-` : ''}${USERS}${EVEN ? '-even' : ''}.json`,
  JSON.stringify({ summary, rows, slowest, at: new Date().toISOString() }, null, 2),
)
