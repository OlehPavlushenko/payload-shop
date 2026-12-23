// The demo shop's half a year of life, in plain SQL (scripts/demo-shop.mjs fill): node scripts/demo-shop/history.mjs <db>.
// First empties what people left in the copied database (staff accounts, orders, contacts, logs), then writes, day by
// day up to now: visits and the funnel (product_stats), orders that fit them (stages by age, payments, waybills,
// refunds, returning buyers, REPEAT codes, sources), buyers with accounts and bonuses, unfinished checkouts, form
// requests, subscribers, chats, reviews, watches, subscriptions, and the site's speed (speed_stats) with one visible
// drop after an update. The same numbers every run (a seeded random), only the dates move. Every name, phone and
// address is made up (e-mails at example.test, phones +38000…). Uses node:sqlite, scripts/demo-shop/{words,speed}.mjs.
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { writeSpeed } from './speed.mjs'
import * as W from './words.mjs'

const file = path.resolve(process.argv[2] ?? '')
if (file !== path.resolve(import.meta.dirname, '../../data/demo/shop.db')) {
  console.error('demo-shop: only the copy in data/demo may be written')
  process.exit(1)
}
const db = new DatabaseSync(file)
const DAYS = 180
const DAY = 86_400_000
const NOW = Date.now()

let seed = 20261222
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const pick = (a) => a[Math.floor(rnd() * a.length)]
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const chance = (p) => rnd() < p
const weighted = (pairs) => {
  let r = rnd() * pairs.reduce((s, [, w]) => s + w, 0)
  for (const [v, w] of pairs) if ((r -= w) <= 0) return v
  return pairs[0][0]
}
const hex = (n) => Array.from({ length: n }, () => int(0, 15).toString(16)).join('')
const iso = (t) => new Date(Math.min(t, NOW)).toISOString()
const kyiv = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' })
const kyivHour = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Kyiv',
  hour: '2-digit',
  hourCycle: 'h23',
})
const dayOf = (t) => kyiv.format(new Date(t))

const inserts = new Map()
/** Inserts a row given as { column: value }; returns its id. */
function add(table, row) {
  const cols = Object.keys(row)
  const key = `${table}:${cols.join()}`
  if (!inserts.has(key))
    inserts.set(
      key,
      db.prepare(
        `INSERT INTO ${table} (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      ),
    )
  const r = inserts.get(key).run(
    ...cols.map((c) => {
      const v = row[c]
      return v === undefined || v === null
        ? null
        : typeof v === 'boolean'
          ? Number(v)
          : typeof v === 'object'
            ? JSON.stringify(v)
            : v
    }),
  )
  return Number(r.lastInsertRowid)
}
const stamps = (t) => ({ created_at: iso(t), updated_at: iso(t) })

// ── Empty the copy ──
db.exec('PRAGMA foreign_keys = ON')
for (const t of [
  'orders',
  'transactions',
  'carts',
  'checkout_drafts',
  'form_submissions',
  'subscribers',
  'chat_threads',
  'product_watches',
  'subscriptions',
  'bonus_entries',
  'gift_cards',
  'discount_codes',
  'addresses',
  'product_stats',
  'speed_stats',
  'sms_log',
  'change_log',
  'suppliers',
  'exports',
  'imports',
  'ai_usage',
  'remarks',
  'payload_preferences',
  'payload_locked_documents',
  'payload_jobs',
  'users',
])
  db.exec(`DELETE FROM ${t}`)

// ── A made-up shop: no real contacts, no «official» claim next to made-up discounts (every text column, versions too) ──
const SCRUB = [
  [
    /Ми офіційний представник CHOICE: товар приходить зі складу компанії[^"]*?«Сертифікати»\./g,
    'Це демо-магазин: товари справжні, а ціни, акції й замовлення вигадані.',
  ],
  [/офіційний представник (\**)CHOICE(\**) в Україні/g, 'демо-магазин на товарах $1CHOICE$2'],
  [/Офіційний представник (\**)CHOICE(\**) в Україні/g, '$1Демо-магазин:$2 ціни й акції вигадані'],
  [/\+?38\s?\(?098\)?\s?733[\s-]?86[\s-]?93/g, '+38 000 000 00 00'],
  [/(%2B|\+)?380987338693/g, '$1380000000000'],
  [/shop@bioharmony\.com\.ua/g, 'shop@example.test'],
]
for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all())
  for (const c of db.prepare(`PRAGMA table_info("${name}")`).all()) {
    if (!/text/i.test(c.type)) continue
    const put = db.prepare(`UPDATE "${name}" SET "${c.name}" = ? WHERE rowid = ?`)
    for (const r of db
      .prepare(
        `SELECT rowid r, "${c.name}" v FROM "${name}" WHERE "${c.name}" LIKE '%редставник%CHOICE%' OR "${c.name}" LIKE '%733%86%93%' OR "${c.name}" LIKE '%shop@bioharmony%'`,
      )
      .all()) {
      const v = SCRUB.reduce((s, [from, to]) => s.replace(from, to), r.v)
      if (v !== r.v) put.run(v, r.r)
    }
  }
db.exec('DELETE FROM footer_socials')
db.prepare('UPDATE checkout_settings SET notice = ?').run(
  'Це демо: кошик, акції й доставку можна спробувати, але замовлення не створюється.',
)

// ── Goods: the shop's own, cheaper ones sell more ──
const photoOf = new Map(
  db
    .prepare(
      'SELECT g._parent_id p, m.url FROM products_gallery g JOIN media m ON m.id = g.image_id ORDER BY g._order DESC',
    )
    .all()
    .map((r) => [r.p, r.url]),
)
// A photo made for a colour: the variant's order line shows it
const variantPhoto = new Map(
  db
    .prepare(
      'SELECT r.parent_id v, m.url FROM variants_rels r JOIN products_gallery g ON g.variant_option_id = r.variant_options_id JOIN variants x ON x.id = r.parent_id AND x.product_id = g._parent_id JOIN media m ON m.id = g.image_id',
    )
    .all()
    .map((r) => [r.v, r.url]),
)
const variants = db
  .prepare(
    "SELECT id, product_id p, title, price_in_u_a_h price FROM variants WHERE _status = 'published' AND deleted_at IS NULL",
  )
  .all()
// Codes for the variants table: a made-up SKU and barcode (200… = a shop's own numbers, no real product has them)
const gtin = (n) => {
  const s = `200${String(n).padStart(9, '0')}`
  const sum = [...s].reverse().reduce((a, d, i) => a + d * (i % 2 ? 1 : 3), 0)
  return s + ((10 - (sum % 10)) % 10)
}
for (const v of variants)
  db.prepare(
    "UPDATE variants SET sku = COALESCE(NULLIF(sku, ''), ?), gtin = COALESCE(NULLIF(gtin, ''), ?) WHERE id = ?",
  ).run(`BH-${String(v.p).padStart(3, '0')}-${v.id}`, gtin(v.id), v.id)
const goods = db
  .prepare(
    "SELECT id, title, slug, price_in_u_a_h price FROM products WHERE _status = 'published' AND price_in_u_a_h > 5000",
  )
  .all()
  .filter((p) => !/коробка|пакет/i.test(p.title))
  .map((p) => ({ ...p, weight: Math.pow(rnd(), 2.2) * (p.price < 80000 ? 1 : 0.45) + 0.04 }))
const good = () => weighted(goods.map((g) => [g, g.weight]))
// Two are looked at a lot and hardly bought, so «Дивляться, але не кладуть у кошик» has something to say
const shy = new Set(
  [...goods]
    .sort((a, b) => b.price - a.price)
    .slice(1, 3)
    .map((g) => g.id),
)

const lineOf = (g, quantity) => {
  const v = variants.filter((x) => x.p === g.id)
  const one = v.length ? pick(v) : null
  const price = one?.price ?? g.price
  return {
    product: g.id,
    variant: one?.id ?? null,
    title: g.title,
    options: one ? one.title.replace(`${g.title} — `, '').replaceAll(' — ', ', ') : '',
    slug: g.slug,
    image: variantPhoto.get(one?.id) ?? photoOf.get(g.id) ?? null,
    price,
    quantity,
    total: price * quantity,
  }
}
function basket() {
  const lines = []
  for (
    let k = weighted([
      [1, 48],
      [2, 30],
      [3, 15],
      [4, 7],
    ]);
    k > 0;
    k--
  ) {
    const g = good()
    if ((shy.has(g.id) && chance(0.85)) || lines.some((l) => l.product === g.id)) continue
    lines.push(
      lineOf(
        g,
        weighted([
          [1, 78],
          [2, 17],
          [3, 5],
        ]),
      ),
    )
  }
  return lines.length ? lines : [lineOf(goods[0], 1)]
}
const sum = (lines) => lines.reduce((s, l) => s + l.total, 0)

// ── People ──
let people = 0
function person(t) {
  const i = ++people
  const woman = chance(0.78)
  const p = {
    name: `${pick(woman ? W.WOMEN : W.MEN)} ${pick(W.SURNAMES)}`,
    phone: `+38000${String(1000000 + i * 7919).slice(-7)}`,
    email: chance(0.72) ? `buyer${i}@example.test` : null,
    city: pick(W.CITIES),
    user: null,
    orders: 0,
    last: null,
  }
  if (p.email && chance(0.45)) {
    p.user = add('users', { name: p.name, email: p.email, _verified: true, ...stamps(t) })
    add('users_roles', { order: 1, parent_id: p.user, value: 'customer' })
  }
  return p
}
const buyers = []
const channel = () =>
  weighted([
    ['organic_search', 27],
    ['direct', 17],
    ['meta_ads', 19],
    ['google_ads', 13],
    ['social', 10],
    ['email', 5],
    ['telegram', 4],
    ['phone', 3],
    ['referral', 2],
  ])

// ── Orders ──
let number = 1000
let repeats = 0
function order(t, today) {
  const age = (NOW - t) / DAY
  const back =
    buyers.length > 25 && chance(0.27) ? pick(buyers.filter((b) => b.last < t - 9 * DAY)) : null
  const b = back ?? person(t)
  if (!back) buyers.push(b)
  const lines = basket()
  const subtotal = sum(lines)
  const pay = weighted([
    ['cod', 50],
    ['card', 41],
    ['bank', 9],
  ])
  // Stage by age: today's are new, a week later nearly all are received
  const stage =
    age < 0.6
      ? weighted([
          ['processing', 8],
          ['confirmed', 2],
        ])
      : age < 1.6
        ? weighted([
            ['processing', 1],
            ['confirmed', 4],
            ['shipped', 5],
            ['cancelled', 1],
          ])
        : age < 4
          ? weighted([
              ['shipped', 8],
              ['completed', 2],
              ['cancelled', 1],
            ])
          : age < 8
            ? weighted([
                ['shipped', 2],
                ['completed', 9],
                ['cancelled', 1],
              ])
            : weighted([
                ['completed', 87],
                ['cancelled', 9],
                ['refunded', 2],
                ['partiallyRefunded', 2],
              ])
  const reason =
    stage === 'cancelled'
      ? weighted(
          pay === 'cod'
            ? [
                ['customer', 3],
                ['no-answer', 3],
                ['refused', 4],
              ]
            : [
                ['customer', 3],
                ['declined', 4],
                ['inventory', 1],
              ],
        )
      : null
  const sent =
    ['shipped', 'completed', 'refunded', 'partiallyRefunded'].includes(stage) ||
    reason === 'refused'
  const payment =
    stage === 'refunded' || stage === 'partiallyRefunded'
      ? stage
      : pay === 'cod'
        ? 'cod'
        : stage === 'cancelled'
          ? reason === 'declined'
            ? 'failed'
            : 'pending'
          : stage === 'processing'
            ? weighted([
                ['paid', 6],
                ['pending', pay === 'bank' ? 6 : 1],
                ['failed', 1],
              ])
            : 'paid'

  // A returning buyer with a «Курс закінчується» code
  let code = null
  let discount = 0
  let promo = null
  if (back && chance(0.3)) {
    code = `REPEAT-${hex(6).toUpperCase()}`
    discount = Math.round((subtotal * 0.05) / 100) * 100
    repeats++
    db.prepare(
      'UPDATE orders SET reorder_sent_at = ?, reorder_via = ?, reorder_code = ? WHERE id = ?',
    ).run(iso(t - int(1, 4) * DAY), b.email ? 'email' : 'sms', code, b.lastId)
  }
  // A new buyer with the subscription's or the quiz's code
  if (!back && process.env.DEMO_PLAIN !== '1' && chance(0.2)) {
    promo = pick(PROMOS)
    discount = Math.round((subtotal * 0.1) / 100) * 100
    db.prepare('UPDATE discounts SET times_used = times_used + 1 WHERE id = ?').run(promo.id)
  }
  const carrier = weighted([
    ['np', 88],
    ['ukrposhta', 8],
    ['meest', 4],
  ])
  const method =
    carrier === 'np'
      ? weighted([
          ['warehouse', 62],
          ['postomat', 26],
          ['courier', 12],
        ])
      : 'warehouse'
  const no = int(1, method === 'postomat' ? 9000 : 140)
  const point =
    method === 'courier'
      ? `${pick(W.STREETS)}, ${int(1, 80)}`
      : `${method === 'postomat' ? 'Поштомат' : 'Відділення'} №${no}`
  // Chosen from the directory (src/lib/checkout/demoDirectory), so «Створити ТТН» is offered
  const picked = carrier === 'np' && method !== 'courier'
  const ch = code ? 'email' : channel()
  const source = W.SOURCES[ch] ?? {}
  number++
  const amount = subtotal - discount
  const received = stage === 'completed' ? t + int(3, 6) * DAY : null
  const id = add('orders', {
    order_number: number,
    customer_id: b.user,
    customer_email: b.email,
    status: stage,
    amount,
    currency: 'UAH',
    access_token: hex(32),
    contact_full_name: b.name,
    contact_phone: b.phone,
    contact_dont_call: chance(0.25),
    contact_comment: chance(0.12) ? pick(W.COMMENTS) : null,
    delivery_carrier: carrier,
    delivery_method: method,
    delivery_summary: `${b.city}, ${point}`,
    delivery_city: b.city,
    delivery_point: point,
    delivery_city_ref: picked ? `demo:${b.city}` : null,
    delivery_point_ref: picked ? `demo:${b.city}:${no}` : null,
    delivery_free: subtotal >= 250000,
    delivery_waybill: sent
      ? carrier === 'np'
        ? `2045${String(int(1e9, 9.9e9))}`
        : `0500${String(int(1e9, 9.9e9))}`
      : null,
    payment_type: pay,
    payment_status: payment,
    totals_subtotal: subtotal,
    totals_discount_code: code ?? promo?.code ?? null,
    totals_discount: discount,
    totals_discount_total: discount,
    totals_applied: code
      ? [
          {
            id: `d${repeatId}`,
            code,
            title: 'Повторне замовлення',
            class: 'order',
            amount: discount,
          },
        ]
      : promo
        ? [
            {
              id: `d${promo.id}`,
              code: promo.code,
              title: promo.title,
              class: 'order',
              amount: discount,
            },
          ]
        : [],
    lines,
    source_channel: ch,
    source_first_channel: ch,
    source_utm_source: code ? 'reorder' : (source.utm ?? null),
    source_utm_medium: source.medium ?? null,
    source_utm_campaign: source.campaign ?? null,
    source_landing: chance(0.5) ? `/products/${lines[0].slug}` : '/',
    cancel_reason: reason,
    review_ask_received_at: received && received < NOW ? iso(received) : null,
    review_ask_sent_at:
      received && received + 5 * DAY < NOW && b.email ? iso(received + 5 * DAY) : null,
    review_ask_via: received && received + 5 * DAY < NOW && b.email ? 'email' : null,
    created_at: iso(t),
    updated_at: iso(t + (age < 0.6 ? 0 : Math.min(age, 6) * DAY * rnd())),
  })
  lines.forEach((l, k) =>
    add('orders_items', {
      _order: k + 1,
      _parent_id: id,
      id: hex(24),
      product_id: l.product,
      variant_id: l.variant,
      quantity: l.quantity,
    }),
  )
  if (code)
    add('discount_codes', {
      code,
      discount_id: repeatId,
      usage_limit: 1,
      times_used: 1,
      last_order: number,
      used_at: iso(t),
      ...stamps(t),
    })
  if (stage === 'refunded' || stage === 'partiallyRefunded') {
    const back1 = stage === 'refunded' ? lines : lines.slice(0, 1)
    const money =
      stage === 'refunded' ? amount : Math.min(amount, Math.round(sum(back1) * (amount / subtotal)))
    add('orders_refunds', {
      _order: 1,
      _parent_id: id,
      id: hex(24),
      at: iso(t + int(5, 12) * DAY),
      by: 'Олена',
      reason: pick(['return', 'defect', 'wrong']),
      method: pay === 'card' ? 'card' : 'transfer',
      lines: back1.map((l) => ({ product: l.product, variant: l.variant, quantity: l.quantity })),
      goods: money,
      money,
      restocked: true,
    })
  }
  if (b.user && stage === 'completed')
    add('bonus_entries', {
      customer_id: b.user,
      order_number: number,
      kind: 'earned',
      amount: Math.floor(amount / 10000) * 100,
      status: 'active',
      ...stamps(t + 4 * DAY),
    })
  if (received && received + 6 * DAY < NOW && chance(0.13))
    review(b, lines[0], number, received + int(5, 9) * DAY)
  b.orders++
  b.last = t
  b.lastId = id
  for (const l of lines) bump(today.products, l.product, 'cart', 1)
}
const bump = (map, id, k, n) => {
  const r = map.get(id) ?? { views: 0, wishlist: 0, cart: 0 }
  r[k] += n
  map.set(id, r)
}
function review(b, line, orderNumber, t) {
  if (t > NOW) return
  const photo = photos.length && chance(0.3) ? pick(photos) : null
  const reward = photo ? `PHOTO-${hex(6).toUpperCase()}` : null
  const id = add('reviews', {
    status: NOW - t < 5 * DAY ? 'pending' : 'approved',
    verified: true,
    product_id: line.product,
    rating: weighted([
      [5, 72],
      [4, 20],
      [3, 6],
      [2, 2],
    ]),
    name: b.name.split(' ')[0],
    email: b.email,
    text: pick(W.REVIEWS),
    order_number: orderNumber,
    ...stamps(t),
    reward_code: reward,
    reward_sent_at: reward ? iso(t + 3_600_000) : null,
    reward_via: reward ? 'email' : null,
  })
  if (photo) add('reviews_photos', { _order: 1, _parent_id: id, id: hex(24), photo_id: photo })
  if (reward && photoId)
    add('discount_codes', {
      code: reward,
      discount_id: photoId,
      usage_limit: 1,
      times_used: chance(0.35) ? 1 : 0,
      ...stamps(t),
    })
}
const photos = db
  .prepare('SELECT id FROM review_photos')
  .all()
  .map((r) => r.id)
const photoId = db.prepare("SELECT id FROM discounts WHERE code = 'PHOTO'").get()?.id
const repeatId = db.prepare("SELECT id FROM discounts WHERE code = 'REPEAT'").get()?.id
const PROMOS = db
  .prepare("SELECT id, code, title FROM discounts WHERE code IN ('PRIVIT10', 'QUIZ10')")
  .all()
if (!repeatId || !PROMOS.length)
  throw new Error('demo-shop: no REPEAT, PRIVIT10 or QUIZ10 discount in the database')

// ── Day by day ──
const forms = db.prepare('SELECT id, title FROM forms').all()
db.exec('BEGIN')
const visitsByDay = []
/** A moment of that day: people buy from 8 to 23, most in the evening. Today — only before now. */
const hourOf = () =>
  weighted([
    [8, 2],
    [9, 4],
    [10, 6],
    [11, 7],
    [12, 8],
    [13, 7],
    [14, 6],
    [15, 6],
    [16, 6],
    [17, 7],
    [18, 8],
    [19, 10],
    [20, 12],
    [21, 11],
    [22, 7],
    [23, 3],
  ])
const nowHour = Number(kyivHour.format(new Date(NOW)))
for (let i = DAYS; i >= 0; i--) {
  // From noon back: a clock change never gives the same day twice
  const day = dayOf(Date.parse(`${dayOf(NOW)}T12:00:00Z`) - i * DAY)
  const week = new Date(`${day}T12:00:00Z`).getUTCDay()
  const slow = i >= 19 && i <= 24
  const promo = day.slice(5) >= '11-26' && day.slice(5) <= '11-30'
  const part = i ? 1 : Math.max(0.12, Math.min(1, (nowHour - 7) / 16))
  const visits = Math.round(
    (58 + ((DAYS - i) / DAYS) * 125) *
      ([1.12, 1.05, 1, 0.98, 1, 0.9, 0.95][week] ?? 1) *
      (0.86 + rnd() * 0.28) *
      (promo ? 1.7 : 1) *
      part,
  )
  const rate = (0.021 + ((DAYS - i) / DAYS) * 0.006) * (promo ? 1.35 : 1) * (slow ? 0.62 : 1)
  const orders = Math.floor(visits * rate + rnd())
  const today = { products: new Map() }
  // Midnight of the day in Kyiv, near enough for the hours above
  const start = Date.parse(`${day}T00:00:00+02:00`)
  const times = Array.from(
    { length: orders },
    () => start + hourOf() * 3_600_000 + int(0, 3_599_999),
  )
    .map((t) => (t < NOW ? t : start + rnd() * (NOW - start)))
    .sort((a, b) => a - b)
  for (const t of times) order(t, today)

  const looked = Math.round(visits * (0.55 + rnd() * 0.1))
  const cart = Math.max(orders, Math.round(looked * (0.17 + rnd() * 0.05)))
  const checkout = Math.min(cart, Math.max(orders, Math.round(orders * 1.7 + rnd() * 2)))
  for (let k = 0; k < Math.round(looked * 1.9); k++) {
    const g = chance(0.08) ? goods.find((x) => shy.has(x.id)) : good()
    bump(today.products, g.id, 'views', 1)
    if (chance(0.035)) bump(today.products, g.id, 'wishlist', 1)
    // Rarely put in the cart, but not never: 0 of 500 views looks made up
    if (shy.has(g.id) && chance(0.025)) bump(today.products, g.id, 'cart', 1)
  }
  for (let k = Math.round((cart - orders) * 1.2); k > 0; k--) {
    const g = good()
    if (!shy.has(g.id) && today.products.get(g.id)?.views) bump(today.products, g.id, 'cart', 1)
  }
  add('product_stats', {
    key: `${day}:0`,
    day,
    product: 0,
    visits,
    views: looked,
    wishlist: 0,
    cart,
    checkout,
  })
  for (const [id, r] of today.products)
    add('product_stats', {
      key: `${day}:${id}`,
      day,
      product: id,
      visits: 0,
      views: Math.max(r.views, r.cart),
      wishlist: r.wishlist,
      cart: r.cart,
      checkout: 0,
    })
  visitsByDay.push({ day, visits, slow, i })

  // Unfinished checkouts (kept 90 days), requests, subscribers
  if (i < 88)
    for (
      let k = weighted([
        [0, 5],
        [1, 5],
        [2, 2],
      ]);
      k > 0;
      k--
    )
      draft(start, i)
  if (chance(0.38)) request(start)
  for (
    let k =
      weighted([
        [0, 4],
        [1, 4],
        [2, 2],
        [3, 1],
      ]) * (promo ? 2 : 1);
    k > 0;
    k--
  ) {
    const t = moment(start)
    const n = ++people
    add('subscribers', {
      email: `reader${n}@example.test`,
      name: chance(0.5) ? pick(W.WOMEN) : null,
      source: weighted([
        ['footer', 3],
        ['popup', 4],
        ['wheel', 3],
        ['quiz', 2],
        ['checkout', 3],
      ]),
      synced_at: iso(t + 60_000),
      ...stamps(t),
    })
  }
}
function moment(start) {
  const t = start + hourOf() * 3_600_000 + int(0, 3_599_999)
  return t < NOW ? t : start + rnd() * (NOW - start)
}
function draft(start, i) {
  const t = moment(start)
  const lines = basket()
  const n = ++people
  const name = `${pick(W.WOMEN)} ${pick(W.SURNAMES)}`
  const callback = chance(0.25)
  const state =
    i < 2
      ? 'open'
      : weighted([
          ['handled', 6],
          ['ordered', 3],
          ['open', i < 6 ? 5 : 0.4],
        ])
  const outcome = state === 'handled' ? pick(['agreed', 'no_answer', 'declined']) : null
  add('checkout_drafts', {
    key: hex(24),
    token: hex(32),
    reason: callback ? 'callback' : 'not_confirmed',
    state,
    full_name: name,
    phone: `+38000${String(5000000 + n * 7919).slice(-7)}`,
    email: chance(0.5) ? `guest${n}@example.test` : null,
    city: pick(W.CITIES),
    subtotal: sum(lines),
    items: lines.map(({ product, variant, title, options, price, quantity, image }) => ({
      product,
      variant,
      title,
      options,
      price,
      quantity,
      image,
    })),
    channel: channel(),
    callback_at: callback ? iso(t) : null,
    handled_at: state === 'handled' ? iso(t + int(1, 20) * 3_600_000) : null,
    outcome,
    contact_log: outcome
      ? [{ at: iso(t + 3_600_000), outcome: outcome === 'no_answer' ? 'no_answer' : outcome }]
      : [],
    ...stamps(t),
  })
}
function request(start) {
  if (!forms.length) return
  const t = moment(start)
  const partner = forms.length > 1 && chance(0.35)
  const form = forms.find((f) => /партнер/i.test(f.title) === partner) ?? forms[0]
  const n = ++people
  const id = add('form_submissions', { form_id: form.id, ...stamps(t) })
  const data = {
    name: `${pick(W.WOMEN)} ${pick(W.SURNAMES)}`,
    phone: `+38000${String(3000000 + n * 7919).slice(-7)}`,
    ...(partner ? {} : { email: `guest${n}@example.test` }),
    message: pick(partner ? W.PARTNER : W.QUESTIONS),
  }
  Object.entries(data).forEach(([field, value], k) =>
    add('form_submissions_submission_data', {
      _order: k + 1,
      _parent_id: id,
      id: hex(24),
      field,
      value,
    }),
  )
}

// ── Chats, watches, subscriptions ──
// Four moments of today and yesterday every shop has: a new card order not paid, a declined card, a bank transfer awaited
{
  const fresh = db
    .prepare(
      "SELECT id, payment_type p FROM orders WHERE created_at > ? AND status IN ('processing', 'confirmed', 'shipped') ORDER BY created_at DESC LIMIT 7",
    )
    .all(iso(NOW - 3 * DAY))
  const set = db.prepare(
    "UPDATE orders SET status = 'processing', payment_type = ?, payment_status = ?, delivery_waybill = NULL WHERE id = ?",
  )
  ;[
    [1, 'card', 'failed'],
    [3, 'bank', 'pending'],
    [5, 'card', 'failed'],
  ].forEach(([k, type, state]) => fresh[k] && set.run(type, state, fresh[k].id))
}
// Unpaid or lost checkouts a call or a link brought back («Повернуто магазином»)
db.exec(
  "UPDATE orders SET recovery_recovered = CASE id % 2 WHEN 0 THEN 'call' ELSE 'link' END WHERE id % 14 = 3 AND status = 'completed'",
)
// Most «Курс закінчується» letters bring nobody back
db.exec(`UPDATE orders SET reorder_sent_at = strftime('%Y-%m-%dT%H:%M:%fZ', created_at, '+27 days'), reorder_via = CASE WHEN customer_email IS NULL THEN 'sms' ELSE 'email' END
  WHERE reorder_sent_at IS NULL AND status = 'completed' AND id % 3 > 0 AND created_at < '${iso(NOW - 27 * DAY)}'`)

W.CHATS.forEach((talk, k) => {
  // Daytime, a few days apart; the first one two hours ago
  const t = k
    ? Date.parse(`${dayOf(NOW - k * 2.6 * DAY)}T00:00:00+02:00`) + int(9, 20) * 3_600_000
    : NOW - 2 * 3_600_000
  const waits = k < 2
  const messages = (waits ? talk.slice(0, 1) : talk).map((text, m) => ({
    from: m % 2 ? 'manager' : 'buyer',
    by: m % 2 ? (k % 3 ? 'AI-помічник' : 'Олена') : null,
    text,
    at: iso(t + m * 90_000),
  }))
  const n = ++people
  const id = add('chat_threads', {
    name: pick(W.WOMEN),
    contact: `+38000${String(7000000 + n * 7919).slice(-7)}`,
    status: k < 5 ? 'open' : 'closed',
    needs_reply: waits,
    last_message_at: messages.at(-1).at,
    unread_buyer: 0,
    page: '/',
    token: hex(32),
    key: hex(24),
    tg_messages: [],
    ...stamps(t),
  })
  messages.forEach((m, j) =>
    add('chat_threads_messages', { _order: j + 1, _parent_id: id, id: hex(24), ...m }),
  )
})
for (let k = 0; k < 24; k++)
  add('product_watches', {
    product_id: good().id,
    kind: chance(0.7) ? 'stock' : 'price',
    email: `watch${k}@example.test`,
    price: null,
    ...stamps(NOW - rnd() * 60 * DAY),
  })
buyers
  .filter((b) => b.user)
  .slice(0, 14)
  .forEach((b, k) => {
    const status = k < 9 ? 'active' : k < 11 ? 'paused' : 'cancelled'
    const t = NOW - int(35, 120) * DAY
    const l = lineOf(goods[k * 2], 1)
    const id = add('subscriptions', {
      title: l.title,
      status,
      days: 30,
      next_date: status === 'active' ? iso2(NOW + int(1, 28) * DAY) : null,
      paused_until: status === 'paused' ? iso2(NOW + int(10, 40) * DAY) : null,
      payment: chance(0.6) ? 'card' : 'cod',
      count: int(1, 4),
      contact_full_name: b.name,
      contact_phone: b.phone,
      contact_email: b.email,
      customer_id: b.user,
      cancel_reason: status === 'cancelled' ? pick(['expensive', 'tooMuch', 'break']) : null,
      cancel_at: status === 'cancelled' ? iso(NOW - int(2, 20) * DAY) : null,
      ...stamps(t),
    })
    add('subscriptions_lines', {
      _order: 1,
      _parent_id: id,
      id: hex(24),
      product_id: l.product,
      variant_id: l.variant,
      quantity: 1,
      title: l.title,
    })
  })
/** A day ahead: iso() above never gives a future moment. */
function iso2(t) {
  return new Date(t).toISOString()
}

writeSpeed({ add, rnd, days: visitsByDay })

// Two goods are running out and one is gone: the home page's «Закінчується»
db.exec(
  "UPDATE reviews SET status = 'pending' WHERE id IN (SELECT id FROM reviews WHERE order_number IS NOT NULL ORDER BY created_at DESC LIMIT 3)",
)
const low = goods.filter((g) => !variants.some((v) => v.p === g.id)).slice(3, 6)
low.forEach((g, k) =>
  db.prepare('UPDATE products SET inventory = ? WHERE id = ?').run([0, 2, 4][k], g.id),
)
db.exec('COMMIT')
db.exec('ANALYZE')
const n = (t) => db.prepare(`SELECT count(*) n FROM ${t}`).get().n
console.log(
  `[demo] ${DAYS} days: ${n('orders')} orders, ${buyers.length} buyers (${n('users')} with an account), ${repeats} by a REPEAT code, ` +
    `${n('checkout_drafts')} unfinished, ${n('form_submissions')} requests, ${n('subscribers')} subscribers, ${n('chat_threads')} chats, ${n('speed_stats')} speed rows`,
)
db.close()
