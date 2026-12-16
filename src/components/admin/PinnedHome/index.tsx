// Above the pages table (/admin/collections/pages, admin.components.beforeListTable): the home page pinned first —
// «★ Головна · /», a draft badge and two buttons, «Редагувати» (the page form) and «Відкрити в конструкторі» (the
// theme editor's page builder on it). The table itself keeps Payload's sorting, so the home page is always one click
// away (UX audit 2026-12-16: it was on page 3). Server component: one Local API read (slug «home»); ../ui/controls.scss.
import type { Payload } from 'payload'
import React from 'react'

import '../ui/controls.scss'
import './index.scss'

export async function PinnedHome({ payload }: { payload: Payload }) {
  const { docs } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: 'home' } },
    limit: 1,
    depth: 0,
    draft: true,
    overrideAccess: true,
    pagination: false,
    select: { title: true, _status: true },
  })
  const home = docs[0]
  if (!home) return null
  return (
    <div className="op-card pinned-home">
      <div className="pinned-home__name">
        <span aria-hidden className="pinned-home__pin">
          ★
        </span>
        <a href={`/admin/collections/pages/${home.id}`}>{home.title || 'Головна'}</a>
        <span className="op-muted">· /</span>
        {home._status === 'draft' && <span className="op-badge">Є неопубліковані зміни</span>}
      </div>
      <div className="pinned-home__actions">
        <a className="op-btn op-btn--ghost" href={`/admin/collections/pages/${home.id}`}>
          Редагувати
        </a>
        <a className="op-btn op-btn--ghost" href={`/admin/theme?tab=pages&page=${home.id}`}>
          Відкрити в конструкторі
        </a>
      </div>
    </div>
  )
}
