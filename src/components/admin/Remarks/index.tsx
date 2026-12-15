// «Зауваження» in the admin (/admin/remarks, a custom view, job «remarks»): what testers and the team noted on the
// storefront pages (collections/Remarks), newest first, by tabs Відкриті (Нові + В роботі) / Нові / В роботі /
// Виправлені / Не баг / Усі, with a page filter (?page=/products/…). Each card (./Board, client): the text, the page
// (opens the site with the pin shown), who, when, on what screen, the status buttons and the reply thread. A tester's
// admin home leads here (components/admin/Dashboard). Payload Local API, ui/AdminPage, lib/remarks; ./index.scss.
import type { AdminViewServerProps, Where } from 'payload'
import Link from 'next/link'
import React from 'react'

import { AdminPage } from '@/components/admin/ui/AdminPage'
import { firstParam } from '@/lib/admin/format'
import { OPEN_STATUSES, REMARK_STATUSES, type RemarkDoc } from '@/lib/remarks'

import { Board } from './Board'
import './index.scss'

const TABS: { key: string; label: string; where: Where }[] = [
  { key: 'open', label: 'Відкриті', where: { status: { in: OPEN_STATUSES } } },
  ...REMARK_STATUSES.map((s) => ({
    key: s.value,
    label: s.label,
    where: { status: { equals: s.value } },
  })),
  { key: 'all', label: 'Усі', where: {} },
]

export async function RemarksView(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  const { payload } = req
  const tab = TABS.find((t) => t.key === firstParam(props.searchParams?.status)) ?? TABS[0]
  const page = (firstParam(props.searchParams?.page) ?? '').trim()
  const onPage: Where = page ? { path: { equals: page } } : {}
  const [counts, { docs }] = await Promise.all([
    Promise.all(
      TABS.map((t) =>
        payload
          .count({ collection: 'remarks', where: { and: [t.where, onPage] }, overrideAccess: true })
          .then((r) => r.totalDocs),
      ),
    ),
    payload.find({
      collection: 'remarks',
      where: { and: [tab.where, onPage] },
      sort: '-createdAt',
      limit: 200,
      depth: 0,
      overrideAccess: true,
      select: { shot: false },
    }),
  ])
  const href = (status: string) =>
    `/admin/remarks?status=${status}${page ? `&page=${encodeURIComponent(page)}` : ''}`

  return (
    <AdminPage
      actions={
        <Link className="remarks__site" href="/" target="_blank">
          Відкрити сайт ↗
        </Link>
      }
      className="remarks"
      job="remarks"
      props={props}
      subtitle="На сайті праворуч є вкладка «Зауваження»: «Позначити місце» → натисніть на потрібне місце → напишіть, що не так. Тут — усе, що написали, і що з цим зроблено."
      title="Зауваження"
    >
      <div className="orders-list__bar">
        <nav aria-label="Стан" className="orders-list__tabs">
          {TABS.map((t, i) => (
            <a aria-current={t.key === tab.key ? 'page' : undefined} href={href(t.key)} key={t.key}>
              {t.label} <span>{counts[i]}</span>
            </a>
          ))}
        </nav>
        {page && (
          <p className="remarks__filter">
            Сторінка <code>{page}</code>{' '}
            <a href={`/admin/remarks?status=${tab.key}`}>× усі сторінки</a>
          </p>
        )}
      </div>
      <Board
        docs={docs as unknown as RemarkDoc[]}
        empty={tab.key === 'open' ? 'Відкритих зауважень немає.' : 'Тут порожньо.'}
      />
    </AdminPage>
  )
}
