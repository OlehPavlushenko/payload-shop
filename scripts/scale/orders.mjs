// Scale test: fills data/scale/shop.db with N made-up orders (default 30 000) over the last 365 days, so the admin
// (dashboard, orders list, buyers, analytics, recovery) and the recommendations are timed against a shop with history.
// Plain SQL into orders + orders_items (the order's own line snapshot in orders.lines, like placeOrder writes it);
// ~N/4 distinct buyers by phone, stages / payments / carriers / channels in realistic shares, then ANALYZE.
// Run: node scripts/scale/orders.mjs [N] [db] (or `pnpm scale orders [N]`). Re-runnable: deletes its own orders
// first (order_number ≥ 500000). Uses node:sqlite.
import { DatabaseSync } from 'node:sqlite'

const N = Number(process.argv[2] || 30000)
const db = new DatabaseSync(process.argv[3] || 'data/scale/shop.db')
const FIRST = 500000

let s = 42
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
const pick = (a) => a[Math.floor(rnd() * a.length)]
const weighted = (pairs) => {
  let r = rnd() * pairs.reduce((a, [, w]) => a + w, 0)
  for (const [v, w] of pairs) if ((r -= w) <= 0) return v
  return pairs[0][0]
}
const hex = (n) => Array.from({ length: n }, () => Math.floor(rnd() * 16).toString(16)).join('')

const products = db
  .prepare(
    "SELECT p.id, p.title, p.slug, p.price_in_u_a_h AS price FROM products p WHERE p._status = 'published' AND p.price_in_u_a_h > 0",
  )
  .all()
// Popular products sell more: a skewed pick (the first ~5 % take about half the sales)
const popular = (() => {
  const a = [...products]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
})()
const product = () => popular[Math.floor(popular.length * Math.pow(rnd(), 3))]

const FIRSTN = [
  'Олена',
  'Ірина',
  'Наталія',
  'Оксана',
  'Тетяна',
  'Юлія',
  'Марія',
  'Андрій',
  'Олег',
  'Сергій',
  'Дмитро',
  'Анна',
  'Світлана',
  'Віктор',
]
const LASTN = [
  'Коваленко',
  'Шевченко',
  'Бондаренко',
  'Ткаченко',
  'Кравченко',
  'Олійник',
  'Мельник',
  'Лисенко',
  'Поліщук',
  'Савченко',
]
const CITIES = [
  'Київ',
  'Київ',
  'Київ',
  'Львів',
  'Одеса',
  'Дніпро',
  'Харків',
  'Вінниця',
  'Запоріжжя',
  'Полтава',
  'Івано-Франківськ',
  'Житомир',
]
const buyers = Array.from({ length: Math.round(N / 4) }, (_, i) => ({
  name: `${pick(FIRSTN)} ${pick(LASTN)}`,
  phone: `+38067${String(1000000 + i).slice(-7)}`,
  email: rnd() < 0.6 ? `buyer${i}@example.test` : null,
  city: pick(CITIES),
}))
// Returning buyers: a skewed pick too
const buyer = () => buyers[Math.floor(buyers.length * Math.pow(rnd(), 2))]

db.exec('PRAGMA foreign_keys = OFF')
const old = db
  .prepare('SELECT id FROM orders WHERE order_number >= ?')
  .all(FIRST)
  .map((r) => r.id)
if (old.length) {
  db.exec('BEGIN')
  db.prepare(
    `DELETE FROM orders_items WHERE _parent_id IN (SELECT id FROM orders WHERE order_number >= ${FIRST})`,
  ).run()
  db.prepare(
    `DELETE FROM orders_rels WHERE parent_id IN (SELECT id FROM orders WHERE order_number >= ${FIRST})`,
  ).run()
  db.prepare('DELETE FROM orders WHERE order_number >= ?').run(FIRST)
  db.exec('COMMIT')
  console.log(`[orders] removed ${old.length} earlier generated orders`)
}

const insOrder = db.prepare(`INSERT INTO orders (
  customer_email, status, amount, currency, access_token, updated_at, created_at,
  contact_full_name, contact_phone, delivery_carrier, delivery_method, delivery_summary, delivery_city, delivery_point,
  delivery_free, delivery_waybill, payment_type, payment_status, totals_subtotal, totals_discount, totals_volume_discount,
  lines, order_number, source_channel, source_first_channel, cancel_reason
) VALUES (?, ?, ?, 'UAH', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
const insItem = db.prepare(
  'INSERT INTO orders_items (_order, _parent_id, id, product_id, variant_id, quantity) VALUES (?, ?, ?, ?, NULL, ?)',
)

const now = Date.now()
const DAY = 86400000
const t0 = Date.now()
db.exec('BEGIN')
for (let i = 0; i < N; i++) {
  // More orders lately (a growing shop), within the last year
  const ageDays = 365 * Math.pow(rnd(), 1.4)
  const at = new Date(now - ageDays * DAY - rnd() * DAY)
  const recent = ageDays < 3
  const stage = recent
    ? weighted([
        ['processing', 4],
        ['confirmed', 3],
        ['shipped', 3],
        ['cancelled', 1],
      ])
    : weighted([
        ['completed', 78],
        ['cancelled', 12],
        ['refunded', 3],
        ['shipped', ageDays < 10 ? 10 : 0.3],
        ['partiallyRefunded', 1],
      ])
  const pay = weighted([
    ['cod', 55],
    ['card', 35],
    ['bank', 10],
  ])
  const payStatus =
    stage === 'refunded'
      ? 'refunded'
      : stage === 'partiallyRefunded'
        ? 'partiallyRefunded'
        : pay === 'cod'
          ? 'cod'
          : stage === 'cancelled' && rnd() < 0.5
            ? 'failed'
            : 'paid'
  const carrier = weighted([
    ['np', 85],
    ['ukrposhta', 10],
    ['meest', 5],
  ])
  const method =
    carrier === 'ukrposhta'
      ? 'warehouse'
      : weighted([
          ['warehouse', 70],
          ['postomat', 20],
          ['courier', 10],
        ])
  const b = buyer()
  const count = weighted([
    [1, 50],
    [2, 30],
    [3, 15],
    [4, 5],
  ])
  const seen = new Set()
  const lines = []
  for (let k = 0; k < count; k++) {
    const p = product()
    if (seen.has(p.id)) continue
    seen.add(p.id)
    const quantity = weighted([
      [1, 75],
      [2, 18],
      [3, 7],
    ])
    lines.push({
      product: p.id,
      variant: null,
      title: p.title,
      options: '',
      slug: p.slug,
      image: null,
      price: p.price,
      quantity,
      total: p.price * quantity,
    })
  }
  const subtotal = lines.reduce((a, l) => a + l.total, 0)
  const volume = lines.some((l) => l.quantity >= 2) ? Math.round((subtotal * 0.05) / 100) * 100 : 0
  const free = subtotal >= 150000
  const point =
    method === 'courier'
      ? `вул. Хрещатик, ${1 + Math.floor(rnd() * 40)}`
      : `Відділення №${1 + Math.floor(rnd() * 120)}`
  const waybill = ['shipped', 'completed', 'refunded', 'partiallyRefunded'].includes(stage)
    ? `2045${hex(6).replace(/\D/g, '7').padEnd(10, '1')}`
    : null
  const channel = weighted([
    ['organic_search', 30],
    ['direct', 20],
    ['meta_ads', 15],
    ['google_ads', 12],
    ['social', 8],
    ['email', 5],
    ['telegram', 4],
    ['phone', 4],
    ['referral', 2],
  ])
  const stamp = at.toISOString()
  const r = insOrder.run(
    b.email,
    stage,
    subtotal - volume,
    hex(32),
    stamp,
    stamp,
    b.name,
    b.phone,
    carrier,
    method,
    `${b.city}, ${point}`,
    b.city,
    point,
    free ? 1 : 0,
    waybill,
    pay,
    payStatus,
    subtotal,
    0,
    volume,
    JSON.stringify(lines),
    FIRST + i,
    channel,
    channel,
    stage === 'cancelled' ? pick(['customer', 'no-answer', 'refused', 'other']) : null,
  )
  const id = Number(r.lastInsertRowid)
  lines.forEach((l, k) => insItem.run(k + 1, id, hex(24), l.product, l.quantity))
  if (i % 5000 === 4999) {
    db.exec('COMMIT')
    db.exec('BEGIN')
    console.log(`[orders] ${i + 1}…`)
  }
}
db.exec('COMMIT')
db.exec('ANALYZE')
const total = db.prepare('SELECT COUNT(*) n FROM orders').get().n
console.log(
  `[orders] ${N} orders written in ${((Date.now() - t0) / 1000).toFixed(1)} s; the shop now has ${total}, ${buyers.length} buyers`,
)
