// Scale test, step 3 (pnpm scale bench, scripts/scale.mjs): times the shop on data/scale/shop.db served at :3300 —
// storefront pages (home, /shop, the biggest category, deep pages, filters, search, a product, sitemap, feeds) and
// the endpoints behind them (facets, header search), then the admin API and admin pages as the smoke test admin.
// Each address: the first request («cold»: no Next / in-memory cache yet for that URL) and the median of 4 more
// («warm»), the size, the status. Prints a table and writes data/scale/bench.json. Plain Node (fetch, node:sqlite).
import { writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const base = process.argv[2] || 'http://localhost:3300'
const only = process.argv[3] // a part of the label to run one line
const db = new DatabaseSync('data/scale/shop.db', { readOnly: true })
const one = (sql) => db.prepare(sql).get()
const products = one("SELECT COUNT(*) n FROM products WHERE _status = 'published'").n
const bigCat = one(
  `SELECT c.slug, c.kind, COUNT(*) n FROM products_rels r JOIN categories c ON c.id = r.categories_id WHERE r.path = 'categories' AND c.kind != 'brand' GROUP BY c.id ORDER BY n DESC LIMIT 1`,
)
const bigBrand = one(
  `SELECT c.slug, COUNT(*) n FROM products_rels r JOIN categories c ON c.id = r.categories_id WHERE r.path = 'categories' AND c.kind = 'brand' GROUP BY c.id ORDER BY n DESC LIMIT 1`,
)
const product = one(
  "SELECT slug FROM products WHERE _status = 'published' ORDER BY id DESC LIMIT 1",
).slug
const variantProduct = one(
  "SELECT slug FROM products WHERE _status = 'published' AND enable_variants = 1 ORDER BY id DESC LIMIT 1",
)?.slug
db.close()

const { SMOKE_ADMIN } = await import('../../tests/smoke/env.ts').catch(() => ({
  SMOKE_ADMIN: { email: 'smoke-admin@example.test', password: 'smoke-test-password-1' },
}))
const login = await fetch(`${base}/api/users/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(SMOKE_ADMIN),
})
const token = (await login.json().catch(() => ({}))).token
const admin = token ? { Authorization: `JWT ${token}` } : null
if (!admin) console.log('[bench] admin login failed — admin lines skipped')

const UA = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
}
const lines = [
  ['Головна', '/'],
  ['Каталог /shop', '/shop'],
  ['/shop, сторінка 40', '/shop?page=40'],
  [`Категорія (${bigCat?.n})`, `/catalog/${bigCat?.slug}`],
  [`Бренд (${bigBrand?.n})`, `/brands/${bigBrand?.slug}`],
  ['/shop + фільтри', '/shop?purpose=energy&form=capsules&stock=1&min=100&max=900'],
  ['/shop сортування за ціною', '/shop?sort=price'],
  ['Фасети /shop (фільтри)', '/next/catalog/facets?purpose=energy'],
  [`Фасети категорії`, `/next/catalog/facets?in=${bigCat?.slug}&form=cream`],
  ['Пошук у шапці', `/next/search?q=${encodeURIComponent('крем')}`],
  ['Сторінка пошуку', `/search?q=${encodeURIComponent('сироватка з ніацинамідом')}`],
  ['Товар', `/products/${product}`],
  ...(variantProduct ? [['Товар з варіантами', `/products/${variantProduct}`]] : []),
  ['sitemap.xml', '/sitemap.xml'],
  ['Фід Google', '/feeds/google.xml'],
  ['Фід Rozetka', '/feeds/rozetka.xml'],
  ...(admin
    ? [
        ['API товари, стор. 1', '/api/products?limit=10&depth=0', admin],
        ['API товари, стор. 500', '/api/products?limit=10&page=500&depth=0', admin],
        [
          'API пошук товарів (like)',
          `/api/products?limit=10&depth=0&where[title][like]=${encodeURIComponent('крем')}`,
          admin,
        ],
        ['API товари depth=1', '/api/products?limit=10&depth=1', admin],
        ['Адмінка: список товарів', '/admin/collections/products', admin],
        ['Адмінка: головна', '/admin', admin],
        ['Адмінка: категорії й бренди', '/admin/catalog', admin],
        ['Адмінка: замовлення', '/admin/collections/orders', admin],
        ['Адмінка: аналітика', '/admin/analytics', admin],
      ]
    : []),
].filter(([label]) => !only || label.includes(only))

async function hit(url, headers) {
  const t = performance.now()
  const r = await fetch(base + url, { headers: { ...UA, ...headers }, redirect: 'manual' })
  const body = await r.arrayBuffer()
  return { ms: performance.now() - t, status: r.status, kb: body.byteLength / 1024 }
}

console.log(`[bench] ${base} · ${products} published products\n`)
const rows = []
for (const [label, url, headers] of lines) {
  const cold = await hit(url, headers)
  const warm = []
  for (let i = 0; i < 4; i++) warm.push((await hit(url, headers)).ms)
  warm.sort((a, b) => a - b)
  const row = {
    label,
    url,
    status: cold.status,
    coldMs: Math.round(cold.ms),
    warmMs: Math.round((warm[1] + warm[2]) / 2),
    kb: Math.round(cold.kb),
  }
  rows.push(row)
  const flag = row.status >= 400 ? ' ✗' : row.coldMs > 3000 || row.warmMs > 1000 ? ' ⚠' : ''
  console.log(
    `${label.padEnd(34)} ${String(row.status).padStart(3)}  cold ${String(row.coldMs).padStart(6)} ms  warm ${String(row.warmMs).padStart(6)} ms  ${String(row.kb).padStart(6)} KB${flag}`,
  )
}
writeFileSync(
  'data/scale/bench.json',
  JSON.stringify({ at: new Date().toISOString(), products, rows }, null, 2),
)
