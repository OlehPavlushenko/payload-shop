// A/B tests on the server (app «abTests», collections/AbTests; shared rules in lib/ab):
// - getAb(): what the storefront needs, cached (tag ab-tests): the running tests for the head script, and the marks
//   RenderBlocks puts on sections («12:a» / «12:b»; a B-only section of a test that isn't running is left out);
// - refreshAb(): drops that cache and the cached pages (the head script is in the layout);
// - recordAb(): the counters from /next/track (visitors / carts / checkouts per test, variant and Kyiv day) — an atomic
//   SQLite upsert into ab_stats, like lib/analytics.server;
// - exposedOf(): the tests the visitor saw (cookie bh-abx) for orders.ab at checkout;
// - abView(): the results (orders and revenue from orders.ab, cancelled and refunded left out) and the verdict;
// - manageEndpoint: POST /api/ab-tests/:id/manage {action: view | start | stop | apply, winner} — start checks there
//   is a difference and no other running test on the same page; «apply» removes the losing sections from the page
//   (or sets the theme option) and finishes the test.
// Uses next/cache, Payload Local API, @payloadcms/db-sqlite sql, lib/analytics.server kyivDay, lib/categoryPath.
import { drizzleOf, sqliteOf } from '@/lib/db/sqlite.server'
import configPromise from '@payload-config'
import { sql } from '@payloadcms/db-sqlite'
import { revalidatePath, revalidateTag, unstable_cache } from '@/lib/revalidate'
import { getPayload, type Payload, type PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import { fail, jsonBody, routeId } from '@/lib/api.server'
import {
  AB_MIN,
  abVerdict,
  chanceBBetter,
  cookieOf,
  ABX_COOKIE,
  parseExposed,
  type AbGoal,
  type AbLive,
  type AbStatus,
  type AbVerdict,
} from '@/lib/ab'
import { kyivDay } from '@/lib/dates'
import { categoryPath } from '@/lib/categoryPath'
import { featureOn } from '@/lib/features'
import { GUEST_MESSAGE, guestMode } from '@/lib/guest'
import type { AbTest, Category, Page } from '@/payload-types'

export const AB_TAG = 'ab-tests'

type Marks = Record<string, string>
type Sections = Record<string, 'a' | 'b'>

const sectionsOf = (v: unknown): Sections =>
  Object.fromEntries(
    Object.entries(
      v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {},
    ).filter((e): e is [string, 'a' | 'b'] => e[1] === 'a' || e[1] === 'b'),
  )

/** The storefront address of the test's page (null for a theme test or a missing page). */
function pathOf(t: Pick<AbTest, 'page' | 'category'>): string | null {
  const page = t.page && typeof t.page === 'object' ? (t.page as Page) : null
  if (page?.slug) return page.slug === 'home' ? '/' : `/${page.slug}`
  const cat = t.category && typeof t.category === 'object' ? (t.category as Category) : null
  if (cat?.slug) return categoryPath(cat.slug, cat.kind)
  return null
}

const loadAb = unstable_cache(
  async (): Promise<{ live: AbLive[]; marks: Marks }> => {
    const payload = await getPayload({ config: configPromise })
    const { docs } = await payload.find({
      collection: 'ab-tests',
      where: { status: { in: ['draft', 'running', 'stopped'] } },
      pagination: false,
      depth: 1,
      overrideAccess: true,
    })
    const live: AbLive[] = []
    const marks: Marks = {}
    for (const t of docs) {
      const running = t.status === 'running'
      if (t.kind === 'sections') {
        const path = pathOf(t)
        for (const [block, v] of Object.entries(sectionsOf(t.sections))) {
          if (running) marks[block] = `${t.id}:${v}`
          else if (v === 'b') marks[block] = 'hide'
        }
        if (running && path) live.push({ i: t.id, p: [path], s: Number(t.split) || 50 })
      } else if (running && t.themeB) {
        live.push({ i: t.id, p: null, s: Number(t.split) || 50, t: t.themeB })
      }
    }
    return { live, marks }
  },
  ['ab-tests'],
  { tags: [AB_TAG], revalidate: 3600 },
)

/** The running tests and the section marks. While the app is off nothing runs, and every test's B-only sections
 * stay hidden (the page shows variant A, never both side by side). */
export async function getAb(): Promise<{ live: AbLive[]; marks: Marks }> {
  const ab = await loadAb().catch(() => ({ live: [] as AbLive[], marks: {} as Marks }))
  if (featureOn('abTests')) return ab
  const marks: Marks = {}
  for (const [block, m] of Object.entries(ab.marks))
    if (m === 'hide' || m.endsWith(':b')) marks[block] = 'hide'
  return { live: [], marks }
}

export function refreshAb() {
  try {
    revalidateTag(AB_TAG, { expire: 0 })
    revalidatePath('/', 'layout')
  } catch {
    // outside a Next request (a script)
  }
}

export type AbEvent = { type: 'ab'; test: number; v: 'a' | 'b'; step: 'view' | 'cart' | 'checkout' }
const STEP_COLUMN = { view: 'visitors', cart: 'carts', checkout: 'checkouts' } as const

export async function recordAb(payload: Payload, events: AbEvent[]) {
  const day = kyivDay()
  const db = drizzleOf(payload)
  for (const e of events.slice(0, 20)) {
    const col = STEP_COLUMN[e.step]
    const test = Math.floor(Number(e.test))
    if (!col || !Number.isInteger(test) || test <= 0 || (e.v !== 'a' && e.v !== 'b')) continue
    const key = `${test}:${e.v}:${day}`
    // Column from the fixed map, the rest from integers, a fixed letter and the server's date — no request text
    const cols = ['visitors', 'carts', 'checkouts'] as const
    const values = cols.map((c) => (c === col ? 1 : 0)).join(', ')
    await db.run(
      sql.raw(
        `INSERT INTO ab_stats (key, test, variant, day, ${cols.join(', ')}) VALUES ('${key}', ${test}, '${e.v}', '${day}', ${values}) ON CONFLICT(key) DO UPDATE SET ${col} = COALESCE(${col}, 0) + 1`,
      ),
    )
  }
}

/** «12:b» for each test the visitor saw (cookie bh-abx), for orders.ab. */
export function exposedOf(headers: Headers): string[] {
  return parseExposed(cookieOf(headers.get('cookie'), ABX_COOKIE))
    .slice(0, 10)
    .map(([t, v]) => `${t}:${v}`)
}

export type AbNumbers = {
  visitors: number
  carts: number
  checkouts: number
  orders: number
  revenue: number
}
export type AbView = {
  id: number
  status: AbStatus
  kind: 'sections' | 'theme'
  goal: AbGoal
  path: string | null
  split: number
  startedAt: string | null
  stoppedAt: string | null
  winner: 'a' | 'b' | null
  days: number
  a: AbNumbers
  b: AbNumbers
  chance: number
  verdict: AbVerdict
  sectionsA: number
  sectionsB: number
  min: typeof AB_MIN
}

const GOAL_KEY: Record<AbGoal, keyof AbNumbers> = {
  order: 'orders',
  checkout: 'checkouts',
  cart: 'carts',
}

async function ordersOf(payload: Payload, test: number, since: string) {
  const out = { a: { orders: 0, revenue: 0 }, b: { orders: 0, revenue: 0 } }
  const add = (ab: unknown, amount: number, status: string | null) => {
    if (status === 'cancelled' || status === 'refunded') return
    const list: unknown[] = Array.isArray(ab)
      ? ab
      : typeof ab === 'string'
        ? (JSON.parse(ab) as unknown[])
        : []
    for (const x of list) {
      const m = /^(\d+):([ab])$/.exec(String(x))
      if (m && Number(m[1]) === test) {
        out[m[2] as 'a' | 'b'].orders += 1
        out[m[2] as 'a' | 'b'].revenue += amount
      }
    }
  }
  const db = sqliteOf(payload)
  if (db) {
    try {
      const rows = await db.all(
        sql`select o.amount, o.status, o.ab from orders o where o.ab is not null and o.created_at >= ${since}`,
      )
      for (const r of rows) add(r.ab, Number(r.amount) || 0, (r.status as string) ?? null)
      return out
    } catch (e) {
      payload.logger.warn({ err: e }, '[ab] SQL read failed, using the Local API')
    }
  }
  const { docs } = await payload.find({
    collection: 'orders',
    where: { and: [{ createdAt: { greater_than_equal: since } }, { ab: { exists: true } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { amount: true, status: true, ab: true },
  })
  for (const o of docs) add(o.ab, Number(o.amount) || 0, o.status ?? null)
  return out
}

export async function abView(payload: Payload, t: AbTest): Promise<AbView> {
  const zero = (): AbNumbers => ({ visitors: 0, carts: 0, checkouts: 0, orders: 0, revenue: 0 })
  const a = zero()
  const b = zero()
  const { docs } = await payload.find({
    collection: 'ab-stats',
    where: { test: { equals: t.id } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  for (const r of docs) {
    const n = r.variant === 'b' ? b : a
    n.visitors += r.visitors ?? 0
    n.carts += r.carts ?? 0
    n.checkouts += r.checkouts ?? 0
  }
  if (t.startedAt) {
    const o = await ordersOf(payload, t.id, t.startedAt)
    Object.assign(a, o.a)
    Object.assign(b, o.b)
  }
  const goal = (t.goal ?? 'order') as AbGoal
  const k = GOAL_KEY[goal]
  const ra = { n: a.visitors, x: Math.min(a[k], a.visitors) }
  const rb = { n: b.visitors, x: Math.min(b[k], b.visitors) }
  const chance = chanceBBetter(ra, rb)
  const end = t.stoppedAt && t.status !== 'running' ? Date.parse(t.stoppedAt) : Date.now()
  const days = t.startedAt
    ? Math.max(0, Math.floor((end - Date.parse(t.startedAt)) / 86400_000))
    : 0
  const s = sectionsOf(t.sections)
  return {
    id: t.id,
    status: (t.status ?? 'draft') as AbStatus,
    kind: (t.kind ?? 'sections') as 'sections' | 'theme',
    goal,
    path: t.kind === 'theme' ? '/' : pathOf(t),
    split: Number(t.split) || 50,
    startedAt: t.startedAt ?? null,
    stoppedAt: t.stoppedAt ?? null,
    winner: (t.winner ?? null) as 'a' | 'b' | null,
    days,
    a,
    b,
    chance,
    verdict: t.startedAt
      ? abVerdict(days, ra, rb, chance)
      : { kind: 'early', text: 'Ще не запущено.' },
    sectionsA: Object.values(s).filter((v) => v === 'a').length,
    sectionsB: Object.values(s).filter((v) => v === 'b').length,
    min: AB_MIN,
  }
}

const THEME_FIELD = {
  header: 'headerLayout',
  card: 'cardStyle',
  product: 'productLayout',
  footer: 'footerStyle',
} as const

/** The finished test's winner made permanent: the losing variant's own sections leave the page, or B's theme option stays. */
async function applyWinner(payload: Payload, t: AbTest, winner: 'a' | 'b', req: PayloadRequest) {
  if (t.kind === 'theme') {
    if (winner === 'a' || !t.themeB) return
    const [attr, value] = t.themeB.split(':') as [keyof typeof THEME_FIELD, string]
    const field = THEME_FIELD[attr]
    if (!field) return
    await payload.updateGlobal({
      slug: 'site-theme',
      overrideAccess: true,
      data: { [field]: value === 'default' ? null : value },
      req,
    })
    return
  }
  const loser = winner === 'a' ? 'b' : 'a'
  const drop = new Set(
    Object.entries(sectionsOf(t.sections))
      .filter(([, v]) => v === loser)
      .map(([id]) => id),
  )
  if (!drop.size) return
  const keep = <B extends { id?: string | null }>(layout: B[] | null | undefined) =>
    (layout ?? []).filter((b) => !b.id || !drop.has(b.id))
  const pageId = t.page && typeof t.page === 'object' ? t.page.id : t.page
  const catId = t.category && typeof t.category === 'object' ? t.category.id : t.category
  if (pageId) {
    const page = await payload.findByID({
      collection: 'pages',
      id: pageId,
      depth: 0,
      draft: false,
      overrideAccess: true,
    })
    await payload.update({
      collection: 'pages',
      overrideAccess: true,
      id: pageId,
      data: { layout: keep(page.layout) },
      draft: false,
      req,
    })
  } else if (catId) {
    const cat = await payload.findByID({
      collection: 'categories',
      id: catId,
      depth: 0,
      overrideAccess: true,
    })
    await payload.update({
      collection: 'categories',
      overrideAccess: true,
      id: catId,
      data: { layout: keep(cat.layout) },
      req,
    })
  }
}

export async function manageEndpoint(req: PayloadRequest): Promise<Response> {
  if (!can(req.user, 'analytics')) return fail('Немає доступу', 403)
  const id = routeId(req)
  if (!id) return fail('Не знайдено', 404)
  const { payload } = req
  const body = await jsonBody<{ action: string; winner: string }>(req)
  const t = await payload
    .findByID({ collection: 'ab-tests', id, depth: 1, overrideAccess: true })
    .catch(() => null)
  if (!t) return fail('Не знайдено', 404)
  const answer = async (message?: string) => {
    const fresh = await payload.findByID({
      collection: 'ab-tests',
      id,
      depth: 1,
      overrideAccess: true,
    })
    return Response.json({ ok: true, message, view: await abView(payload, fresh) })
  }
  const set = (data: Partial<AbTest>) =>
    payload.update({ collection: 'ab-tests', id, data, overrideAccess: true, req })

  if (guestMode() && body.action !== 'view') return fail(GUEST_MESSAGE, 403)
  switch (body.action) {
    case 'view':
      return answer()
    case 'start': {
      if (t.status === 'done') return fail('Експеримент уже завершено. Створіть новий.')
      if (t.kind === 'sections') {
        const s = Object.values(sectionsOf(t.sections))
        if (!pathOf(t)) return fail('Оберіть сторінку або категорію й збережіть.')
        if (!s.length)
          return fail('Позначте секції «Лише A» чи «Лише B», інакше варіанти однакові.')
      } else if (!t.themeB) return fail('Оберіть, що змінює варіант B, і збережіть.')
      // One running test per page, one theme test at a time
      const { docs: running } = await payload.find({
        collection: 'ab-tests',
        where: { and: [{ status: { equals: 'running' } }, { id: { not_equals: id } }] },
        pagination: false,
        depth: 1,
        overrideAccess: true,
      })
      const clash = running.find((r) =>
        t.kind === 'theme' ? r.kind === 'theme' : r.kind === 'sections' && pathOf(r) === pathOf(t),
      )
      if (clash)
        return fail(
          `На цій сторінці вже йде «${clash.title}». Одна перевірка на сторінку — інакше результати змішаються.`,
        )
      await set({
        status: 'running',
        startedAt: t.startedAt ?? new Date().toISOString(),
        stoppedAt: null,
      })
      return answer(
        t.startedAt ? 'Продовжено.' : 'Запущено. Перші висновки — не раніше ніж за 2 тижні.',
      )
    }
    case 'stop':
      if (t.status !== 'running') return fail('Експеримент не йде.')
      await set({ status: 'stopped', stoppedAt: new Date().toISOString() })
      return answer('Зупинено: усі бачать A. Можна продовжити.')
    case 'apply': {
      const winner = body.winner === 'b' ? 'b' : body.winner === 'a' ? 'a' : null
      if (!winner) return fail('Оберіть варіант.')
      if (t.status === 'done') return fail('Уже застосовано.')
      try {
        await applyWinner(payload, t, winner, req)
      } catch (e) {
        return fail(`Не вдалося змінити сторінку: ${(e as Error).message}`, 500)
      }
      await set({ status: 'done', winner, stoppedAt: t.stoppedAt ?? new Date().toISOString() })
      return answer(
        winner === 'b'
          ? 'Застосовано B: тепер усі бачать його.'
          : 'Залишено A: секції B прибрано зі сторінки.',
      )
    }
    default:
      return fail('Невідома дія')
  }
}
