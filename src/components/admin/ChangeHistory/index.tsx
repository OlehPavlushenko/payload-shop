// «Історія» tab of a product (named «Історія змін», with the link to the restore list that replaces its «Версії» tab), category, page, post or discount (a document view beside «Версії»): what changed on the shop and who did it,
// newest first, grouped by day — «14:32 · Оля (Менеджер) · Ціна: 398 ₴ → 358 ₴ · Залишок: 12 шт. → 20 шт.». A
// product's history includes its variants (named «Чорний / 500 мл»). Orders, the supplier update and imports are
// marked as such; «Лише працівники» hides them. 30 a page (../Pager). Reads collections/ChangeLog (written by
// lib/changeLog.server) with the Local API; a product's rows get «Повернути як було» (./RevertButton); server component; ./index.scss.
import { KYIV_TZ } from '@/lib/dates'
import type { DocumentViewServerProps, Where } from 'payload'
import React from 'react'

import { can } from '@/access/roles'
import { Pager } from '@/components/admin/Pager'
import { firstParam, kyivTime } from '@/lib/admin/format'

import { RevertButton } from './RevertButton'
import './index.scss'

const PER_PAGE = 30

type Row = { label: string; from: string; to: string; path?: string; revertedAt?: string }

const SOURCE: Record<string, { label: string; tone: string }> = {
  admin: { label: 'Працівник', tone: 'person' },
  order: { label: 'Замовлення', tone: 'order' },
  supplier: { label: 'Постачальник', tone: 'supplier' },
  system: { label: 'Імпорт / скрипт', tone: 'system' },
}

// «6 грудня 2026» (without the «р.» that toLocaleDateString adds)
const day = (iso: string) => {
  const d = new Date(iso)
  const dm = d.toLocaleDateString('uk-UA', {
    timeZone: KYIV_TZ,
    day: 'numeric',
    month: 'long',
  })
  return `${dm} ${d.toLocaleDateString('uk-UA', { timeZone: KYIV_TZ, year: 'numeric' }).replace(/\D/g, '')}`
}

export async function ChangeHistory(props: DocumentViewServerProps) {
  const { initPageResult, doc, searchParams } = props
  const { req } = initPageResult
  if (!can(req.user, 'content'))
    return <p className="change-history__empty">Немає доступу до історії.</p>
  const collection = initPageResult.collectionConfig?.slug ?? ''
  const id = Number((doc as { id?: number } | undefined)?.id)
  if (!id)
    return (
      <p className="change-history__empty">Збережіть запис — тоді тут зʼявиться історія змін.</p>
    )

  const people = firstParam(searchParams?.who) === 'people'
  const page = Math.max(1, Number(firstParam(searchParams?.page)) || 1)
  const own: Where =
    collection === 'products'
      ? { and: [{ product: { equals: id } }, { collection: { in: ['products', 'variants'] } }] }
      : { and: [{ collection: { equals: collection } }, { docId: { equals: id } }] }
  // SQLite may give a new document the id of a deleted one: only rows from this document's life count
  const born = (doc as { createdAt?: string } | undefined)?.createdAt
  const since: Where | null = born
    ? { createdAt: { greater_than_equal: new Date(Date.parse(born) - 5000).toISOString() } }
    : null
  const mine: Where = since ? { and: [own, since] } : own
  const where: Where = people ? { and: [mine, { source: { equals: 'admin' } }] } : mine
  const { docs, totalDocs } = await req.payload.find({
    collection: 'change-log',
    where,
    sort: '-createdAt',
    limit: PER_PAGE,
    page,
    depth: 0,
    overrideAccess: true,
  })

  const base = `/admin/collections/${collection}/${id}/history`
  const link = (p: { who?: string; page?: number }) => {
    const q = new URLSearchParams()
    if (p.who) q.set('who', p.who)
    if (p.page && p.page > 1) q.set('page', String(p.page))
    const s = q.toString()
    return s ? `${base}?${s}` : base
  }
  // Rows by day (Kyiv)
  const days: { day: string; rows: typeof docs }[] = []
  for (const d of docs) {
    const key = day(d.createdAt)
    const last = days[days.length - 1]
    if (last?.day === key) last.rows.push(d)
    else days.push({ day: key, rows: [d] })
  }

  return (
    <div className="change-history">
      <div className="change-history__bar">
        <p className="change-history__lead">
          Що змінювалось на сайті і хто це зробив. Чернетки, які ще не опубліковані, тут не
          показуються.{' '}
          {/* a product has no «Версії» tab (collections/Products): its restore list opens from here */}
          {collection === 'products' ? (
            <>
              Ціну, залишок чи назву повертає «Повернути як було» біля зміни;{' '}
              <a
                className="change-history__versions"
                href={`/admin/collections/products/${id}/versions`}
              >
                повні копії товару →
              </a>
            </>
          ) : (
            'Щоб повернути старий стан — вкладка «Версії».'
          )}
        </p>
        <nav aria-label="Фільтр" className="change-history__tabs">
          <a aria-current={!people ? 'page' : undefined} href={link({})}>
            Усі зміни
          </a>
          <a aria-current={people ? 'page' : undefined} href={link({ who: 'people' })}>
            Лише працівники
          </a>
        </nav>
      </div>

      {!docs.length ? (
        <div className="change-history__empty">
          <b>{people ? 'Працівники ще нічого не змінювали' : 'Змін ще немає'}</b>
          <span>Історія ведеться з 6 грудня 2026: усе, що зміниться далі, буде тут.</span>
        </div>
      ) : (
        days.map((g) => (
          <section className="change-history__day" key={g.day}>
            <h3>{g.day}</h3>
            <ol>
              {g.rows.map((r) => {
                const src = SOURCE[r.source ?? 'system'] ?? SOURCE.system
                const rows = (Array.isArray(r.changes) ? r.changes : []) as Row[]
                // A product's own change (not an order's) with a price, stock or text to put back
                const back =
                  collection === 'products' && r.source !== 'order'
                    ? rows
                        .filter((c) => c.path && !c.revertedAt)
                        .map((c) => `${c.label}: ${c.to} → ${c.from}`)
                    : []
                const reverted = rows.some((c) => c.revertedAt)
                return (
                  <li className="change-history__item" key={r.id}>
                    <span className="change-history__time">{kyivTime(r.createdAt).slice(-5)}</span>
                    <div className="change-history__body">
                      <p className="change-history__who">
                        <span className={`change-history__src change-history__src--${src.tone}`}>
                          {src.label}
                        </span>
                        <b>{r.source === 'admin' ? r.who : r.note || r.who}</b>
                        {r.collection === 'variants' && (
                          <span className="change-history__variant">варіант «{r.docTitle}»</span>
                        )}
                      </p>
                      <ul className="change-history__changes">
                        {rows.map((c, i) => (
                          <li key={i}>
                            <span className="change-history__label">{c.label}</span>
                            {c.label === 'Створено' ? (
                              <span className="change-history__to">{c.to}</span>
                            ) : (
                              <>
                                <s className="change-history__from">{c.from}</s>
                                <span aria-hidden>→</span>
                                <span className="change-history__to">{c.to}</span>
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                      {back.length > 0 ? (
                        <RevertButton id={r.id} lines={back} />
                      ) : (
                        reverted && <span className="change-history__reverted">Повернуто</span>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>
        ))
      )}
      {totalDocs > PER_PAGE && (
        <Pager
          href={(p) => link({ who: people ? 'people' : undefined, page: p })}
          page={page}
          perPage={PER_PAGE}
          total={totalDocs}
        />
      )}
    </div>
  )
}
