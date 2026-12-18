// «Історія змін» writer: hooks that compare a document before and after a save and write one change-log row
// (collections/ChangeLog) with the changed fields in words. Only what reached the shop counts: the admin's draft
// autosaves (every few seconds while typing, ?draft=true) are skipped, and a publish is compared with the last
// PUBLISHED state (read before the save), so the row says what the buyers' page changed from. Who: a signed-in
// staff member, or the source a server path names in req.context.changeSource (an order taking stock, a refund),
// the supplier update (context.supplierSync), a buyer's own account («Покупець»), else «Імпорт / скрипт». A save that changes none of the tracked
// fields writes nothing (a rating recount, a revalidation). Uses the Local API; server only.
import { isStaff } from '@/access/roles'
import { pluralUk } from '@/lib/plural'
import { KYIV_TZ } from '@/lib/dates'
import type {
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  CollectionSlug,
  Payload,
  PayloadRequest,
} from 'payload'

import { formatUAH } from '@/lib/currency'

// «12.12.2026, 10:00» in Kyiv time (dates of a post or a discount)
const kyivDate = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('uk-UA', {
        timeZone: KYIV_TZ,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
}

/** `who` / `user`: a staff member named by a server path that saves without req (the order panel's actions). */
export type ChangeSource = {
  kind: 'order' | 'supplier' | 'system' | 'admin'
  note?: string
  who?: string
  user?: number
}
export type ChangeRow = {
  label: string
  from: string
  to: string
  /** Set on a field «Повернути як було» can put back (lib/changeLogRevert.server): its path and the raw values. */
  path?: string
  was?: unknown
  now?: unknown
}

// Plain values that can be put back as they were (a price, stock, a name, an SEO text); not the address (links)
const REVERTIBLE = new Set<Kind>(['text', 'money', 'int', 'number', 'bool'])

type Kind =
  | 'text'
  | 'money'
  | 'int'
  | 'number'
  | 'bool'
  | 'status'
  | 'categories'
  | 'photos'
  | 'richText'
  | 'date'
  | 'blocks'
  | 'count'
  | 'media'
  | 'changed'
// `labels`: select values in words («percentage» → «Відсоток»)
export type Tracked = { path: string; label: string; kind?: Kind; labels?: Record<string, string> }

// Where beforeChange leaves the «before» state for afterChange (the operation's req.context)
const BEFORE = '__changeLogBefore'

const get = (doc: unknown, path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>(
      (o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined),
      doc,
    )

const idOf = (v: unknown): unknown =>
  v && typeof v === 'object' && 'id' in v ? (v as { id: unknown }).id : v

function short(s: string, n = 120) {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

/** Plain text of a Lexical rich text value (for «Опис змінено» it is enough to know it differs). */
function richText(v: unknown): string {
  const out: string[] = []
  const walk = (n: unknown) => {
    if (!n || typeof n !== 'object') return
    const node = n as { text?: string; children?: unknown[]; root?: unknown }
    if (typeof node.text === 'string') out.push(node.text)
    if (node.root) walk(node.root)
    for (const c of node.children ?? []) walk(c)
  }
  walk(v)
  return out.join(' ').trim()
}

/** The tracked fields that differ, in words; categories are named by title (one query for all). */
async function diff(
  payload: Payload,
  fields: Tracked[],
  before: unknown,
  after: unknown,
): Promise<ChangeRow[]> {
  const rows: ChangeRow[] = []
  for (const f of fields) {
    const a = get(before, f.path)
    const b = get(after, f.path)
    const kind = f.kind ?? 'text'
    if (kind === 'categories') {
      // a list (product categories) or one (a category's parent section)
      const ids = (x: unknown) =>
        (Array.isArray(x) ? x : x ? [x] : []).map(idOf).map(Number).filter(Boolean)
      const ai = ids(a)
      const bi = ids(b)
      if (ai.join() === bi.join()) continue
      const all = [...new Set([...ai, ...bi])]
      const { docs } = await payload.find({
        collection: 'categories',
        where: { id: { in: all } },
        depth: 0,
        pagination: false,
        select: { title: true },
        overrideAccess: true,
      })
      const name = new Map(docs.map((d) => [d.id, d.title]))
      const list = (x: number[]) => x.map((id) => name.get(id) ?? `#${id}`).join(', ') || '—'
      rows.push({ label: f.label, from: list(ai), to: list(bi) })
      continue
    }
    if (kind === 'photos') {
      const ids = (x: unknown) =>
        Array.isArray(x)
          ? x.map((r) =>
              String(
                idOf(
                  (r as { image?: unknown; video?: unknown })?.image ??
                    (r as { video?: unknown })?.video,
                ),
              ),
            )
          : []
      const ai = ids(a)
      const bi = ids(b)
      if (ai.join() === bi.join()) continue
      const same = ai.length === bi.length && [...ai].sort().join() === [...bi].sort().join()
      const n = (k: number) => `${k} фото`
      rows.push(
        same
          ? {
              label: f.label,
              from: 'інший порядок',
              to: ai[0] !== bi[0] ? 'змінено головне фото' : 'змінено порядок',
            }
          : { label: f.label, from: n(ai.length), to: n(bi.length) },
      )
      continue
    }
    if (kind === 'blocks') {
      // A page layout: enough to say how many blocks and which ones were added or removed
      const types = (x: unknown) =>
        Array.isArray(x)
          ? x.map((r) => String((r as { blockType?: string })?.blockType ?? '?'))
          : []
      if (JSON.stringify(a ?? []) === JSON.stringify(b ?? [])) continue
      const at = types(a)
      const bt = types(b)
      const n = (k: number) => `${k} ${pluralUk(k, ['блок', 'блоки', 'блоків'])}`
      rows.push(
        at.join() === bt.join()
          ? { label: f.label, from: n(at.length), to: 'змінено вміст блоків' }
          : {
              label: f.label,
              from: n(at.length),
              to: at.length === bt.length ? `${n(bt.length)}, інший порядок` : n(bt.length),
            },
      )
      continue
    }
    if (kind === 'changed') {
      // A whole group (a page's top banner): only that it changed
      if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null))
        rows.push({ label: f.label, from: '', to: 'змінено' })
      continue
    }
    if (kind === 'count' || kind === 'media') {
      // A relationship list (products of a discount) or one upload: the count / «змінено»
      const ids = (x: unknown) => (Array.isArray(x) ? x : x ? [x] : []).map((v) => String(idOf(v)))
      const ai = ids(a)
      const bi = ids(b)
      if (ai.join() === bi.join()) continue
      if (kind === 'media')
        rows.push({
          label: f.label,
          from: ai.length ? 'було' : '—',
          to: bi.length ? (ai.length ? 'інше зображення' : 'додано') : 'прибрано',
        })
      else rows.push({ label: f.label, from: String(ai.length), to: String(bi.length) })
      continue
    }
    if (kind === 'richText') {
      const at = richText(a)
      const bt = richText(b)
      if (at === bt) continue
      rows.push({ label: f.label, from: at ? short(at, 80) : '—', to: bt ? short(bt, 80) : '—' })
      continue
    }
    const norm = (x: unknown) => (x === undefined || x === null || x === '' ? null : x)
    if (JSON.stringify(norm(a)) === JSON.stringify(norm(b))) continue
    const show = (x: unknown): string => {
      if (x === null || x === undefined || x === '') return '—'
      if (kind === 'money') return formatUAH(Number(x))
      if (kind === 'int') return `${Number(x)} шт.`
      if (kind === 'number') return String(Number(x))
      if (kind === 'date') return kyivDate(String(x))
      if (f.labels) return f.labels[String(x)] ?? String(x)
      if (kind === 'bool') return x ? 'так' : 'ні'
      if (kind === 'status') return x === 'published' ? 'опубліковано' : 'чернетка'
      return short(String(x))
    }
    const raw =
      REVERTIBLE.has(kind) && f.path !== 'slug' ? { path: f.path, was: norm(a), now: norm(b) } : {}
    rows.push({ label: f.label, from: show(norm(a)), to: show(norm(b)), ...raw })
  }
  return rows
}

function sourceOf(
  req: PayloadRequest,
  context: Record<string, unknown>,
): { source: ChangeSource; user?: number; who: string } {
  const named = context.changeSource as ChangeSource | undefined
  if (named)
    return {
      source: { kind: named.kind, note: named.note },
      user: named.user,
      who: named.who ?? named.note ?? '',
    }
  if (context.supplierSync)
    return {
      source: { kind: 'supplier', note: 'Оновлення від постачальника' },
      who: 'Постачальник',
    }
  const u = req.user as
    | { id: number; name?: string | null; email?: string | null; collection?: string }
    | null
    | undefined
  if (u && u.collection === 'users' && !isStaff(u))
    return { source: { kind: 'system', note: 'Покупець' }, who: u.name || 'Покупець' }
  if (u && u.collection === 'users')
    return { source: { kind: 'admin' }, user: u.id, who: u.name || u.email || 'Працівник' }
  return { source: { kind: 'system', note: 'Імпорт або скрипт' }, who: 'Система' }
}

/**
 * The two hooks for a collection. `drafts`: the collection has drafts (compare with the published state);
 * `title` and `product`: how to name the row and which product it belongs to (variants → their product).
 * `created: false`: no «Створено» row (orders: their creation is the order's own date).
 */
export function trackChanges(opts: {
  collection: CollectionSlug
  fields: Tracked[]
  drafts?: boolean
  title: (doc: Record<string, unknown>) => string
  product?: (doc: Record<string, unknown>) => number | null
  created?: boolean
}): { beforeChange: CollectionBeforeChangeHook; afterChange: CollectionAfterChangeHook } {
  const draftSave = (req: PayloadRequest) =>
    String((req.query as Record<string, unknown> | undefined)?.draft) === 'true'

  const beforeChange: CollectionBeforeChangeHook = async ({
    data,
    operation,
    originalDoc,
    req,
    context,
  }) => {
    if (operation !== 'update' || !originalDoc || draftSave(req) || context.skipChangeLog)
      return data
    // What the shop shows now: with drafts the main row is the published state (the latest version may be a draft)
    let before: unknown = originalDoc
    if (opts.drafts) {
      before = await req.payload
        // Not with `req`: a Local API call given req and its own context replaces the operation's req.context
        .findByID({
          collection: opts.collection,
          id: originalDoc.id,
          depth: 0,
          draft: false,
          overrideAccess: true,
        })
        .catch(() => originalDoc)
    }
    ;(context as Record<string, unknown>)[BEFORE] = before
    return data
  }

  const afterChange: CollectionAfterChangeHook = async ({ doc, operation, req, context }) => {
    if (context.skipChangeLog || draftSave(req)) return doc
    if (operation === 'create' && opts.created === false) return doc
    try {
      const before = (context as Record<string, unknown>)[BEFORE]
      delete (context as Record<string, unknown>)[BEFORE]
      // A new document: one row «Створено» (a draft-only product is created by the admin's first autosave: skipped above)
      const rows: ChangeRow[] =
        operation === 'create'
          ? [{ label: 'Створено', from: '', to: opts.title(doc) }]
          : before
            ? await diff(req.payload, opts.fields, before, doc)
            : []
      if (!rows.length) return doc
      const { source, user, who } = sourceOf(req, context as Record<string, unknown>)
      await req.payload.create({
        collection: 'change-log',
        data: {
          collection: opts.collection,
          docId: doc.id,
          product: opts.product ? opts.product(doc) : doc.id,
          docTitle: opts.title(doc),
          user: user ?? null,
          who,
          source: source.kind,
          note: source.note ?? '',
          changes: rows,
        },
        overrideAccess: true,
        req,
      })
    } catch (e) {
      // The history must never stop a save
      req.payload.logger.error(`change log ${opts.collection}/${doc.id}: ${(e as Error).message}`)
    }
    return doc
  }

  return { beforeChange, afterChange }
}

/** Products: what a buyer or a manager would care about. */
export const productHistory = trackChanges({
  collection: 'products',
  drafts: true,
  title: (d) => String(d.title ?? ''),
  fields: [
    { path: '_status', label: 'Статус', kind: 'status' },
    { path: 'title', label: 'Назва' },
    { path: 'slug', label: 'Адреса' },
    { path: 'priceInUAH', label: 'Ціна', kind: 'money' },
    { path: 'compareAtPriceInUAH', label: 'Стара ціна', kind: 'money' },
    { path: 'inventory', label: 'Залишок', kind: 'int' },
    { path: 'sku', label: 'Артикул' },
    { path: 'categories', label: 'Категорії', kind: 'categories' },
    { path: 'gallery', label: 'Фото', kind: 'photos' },
    { path: 'description', label: 'Опис', kind: 'richText' },
    { path: 'isNew', label: 'Новинка', kind: 'bool' },
    { path: 'meta.title', label: 'SEO-заголовок' },
    { path: 'meta.description', label: 'SEO-опис' },
  ],
})

/** Variants: shown in their product's history, named «Колір / Об'єм». */
export const variantHistory = trackChanges({
  collection: 'variants',
  drafts: true,
  title: (d) => String(d.title ?? 'Варіант'),
  product: (d) => Number(idOf(d.product)) || null,
  fields: [
    { path: '_status', label: 'Статус', kind: 'status' },
    { path: 'priceInUAH', label: 'Ціна', kind: 'money' },
    { path: 'compareAtPriceInUAH', label: 'Стара ціна', kind: 'money' },
    { path: 'inventory', label: 'Залишок', kind: 'int' },
    { path: 'sku', label: 'Артикул' },
  ],
})

/** Categories and brands. */
export const categoryHistory = trackChanges({
  collection: 'categories',
  title: (d) => String(d.title ?? ''),
  fields: [
    { path: 'title', label: 'Назва' },
    { path: 'slug', label: 'Адреса' },
    { path: 'kind', label: 'Тип' },
    { path: 'parent', label: 'Розділ', kind: 'categories' },
    { path: 'description', label: 'Опис', kind: 'richText' },
    { path: 'meta.title', label: 'SEO-заголовок' },
    { path: 'meta.description', label: 'SEO-опис' },
  ],
})

/** Pages (info pages, the home page): the layout in blocks, not block by block. */
export const pageHistory = trackChanges({
  collection: 'pages',
  drafts: true,
  title: (d) => String(d.title ?? ''),
  fields: [
    { path: '_status', label: 'Статус', kind: 'status' },
    { path: 'title', label: 'Назва' },
    { path: 'slug', label: 'Адреса' },
    { path: 'hero', label: 'Головний банер', kind: 'changed' },
    { path: 'layout', label: 'Блоки сторінки', kind: 'blocks' },
    { path: 'meta.title', label: 'SEO-заголовок' },
    { path: 'meta.description', label: 'SEO-опис' },
  ],
})

/** Blog posts. */
export const postHistory = trackChanges({
  collection: 'posts',
  drafts: true,
  title: (d) => String(d.title ?? ''),
  fields: [
    { path: '_status', label: 'Статус', kind: 'status' },
    { path: 'title', label: 'Назва' },
    { path: 'slug', label: 'Адреса' },
    { path: 'excerpt', label: 'Короткий опис' },
    { path: 'content', label: 'Текст', kind: 'richText' },
    { path: 'heroImage', label: 'Головне фото', kind: 'media' },
    { path: 'coverImage', label: 'Обкладинка для списків', kind: 'media' },
    { path: 'publishedAt', label: 'Дата публікації', kind: 'date' },
    { path: 'authorName', label: 'Автор' },
    { path: 'tags', label: 'Теги' },
    { path: 'meta.title', label: 'SEO-заголовок' },
    { path: 'meta.description', label: 'SEO-опис' },
  ],
})

/** Discounts and promo codes (not timesUsed: every order with the code would write a row). */
export const discountHistory = trackChanges({
  collection: 'discounts',
  title: (d) => String(d.title || d.code || ''),
  fields: [
    { path: 'active', label: 'Активна', kind: 'bool' },
    { path: 'code', label: 'Промокод' },
    { path: 'title', label: 'Назва' },
    { path: 'trigger', label: 'Як діє', labels: { code: 'Промокодом', automatic: 'Автоматично' } },
    {
      path: 'appliesTo',
      label: 'На що',
      labels: {
        order: 'Усе замовлення',
        all: 'Усі товари',
        products: 'Вибрані товари',
        categories: 'Категорії або бренди',
      },
    },
    { path: 'products', label: 'Товари (кількість)', kind: 'count' },
    { path: 'categories', label: 'Категорії', kind: 'categories' },
    {
      path: 'type',
      label: 'Вигода',
      labels: {
        percentage: 'Відсоток',
        fixed: 'Сума на все',
        fixedPerItem: 'Сума за одиницю',
        fixedPrice: 'Ціна за одиницю',
        bxgy: 'Купи X — отримай Y',
        nthItem: 'Кожен N-й товар',
        gift: 'Подарунок',
        freeShipping: 'Безкоштовна доставка',
      },
    },
    { path: 'percent', label: 'Відсоток', kind: 'number' },
    { path: 'amount', label: 'Сума знижки', kind: 'money' },
    { path: 'fixedPrice', label: 'Ціна за одиницю', kind: 'money' },
    { path: 'minSubtotal', label: 'Мінімальна сума', kind: 'money' },
    { path: 'minQuantity', label: 'Мінімальна кількість', kind: 'number' },
    { path: 'startsAt', label: 'Початок', kind: 'date' },
    { path: 'endsAt', label: 'Кінець', kind: 'date' },
    { path: 'usageLimit', label: 'Ліміт використань', kind: 'number' },
    { path: 'perCustomerLimit', label: 'Ліміт на покупця', kind: 'number' },
    { path: 'priority', label: 'Пріоритет', kind: 'number' },
  ],
})
