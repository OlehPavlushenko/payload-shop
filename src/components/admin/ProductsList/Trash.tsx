// «Видалені товари» — the products list's trash (./index.tsx renders it when Payload opens
// /admin/collections/products/trash, viewType 'trash'): deleted products, newest first, each a link to its own trashed
// page where Payload offers «Відновити» and «Видалити назавжди». Nothing is restored or removed here. Server component;
// reads with the Local API (trash: true, overrideAccess after the caller's staff check), lib/admin/format.
import type { Payload } from 'payload'
import React from 'react'

import { kyivTime } from '@/lib/admin/format'

export async function ProductsTrash({
  payload,
  base,
  canEdit,
}: {
  payload: Payload
  base: string
  canEdit: boolean
}) {
  const { docs, totalDocs } = await payload.find({
    collection: 'products',
    trash: true,
    where: { deletedAt: { exists: true } },
    sort: '-deletedAt',
    limit: 100,
    depth: 0,
    overrideAccess: true,
    select: { title: true, deletedAt: true },
  })
  return (
    <div className="orders-list products-list">
      <header className="orders-list__head">
        <a className="op-muted" href={base}>
          ← Товари
        </a>
        <h1>Видалені товари</h1>
        <p className="products-list__lead">
          {canEdit
            ? 'Видалений товар тут ще можна повернути: відкрийте його й натисніть «Відновити». Він повернеться чернеткою — поставте галочку «опубліковану версію», щоб одразу був на сайті. «Видалити назавжди» прибирає товар зовсім.'
            : 'Видалені товари, які ще можна повернути. Повернути чи видалити назавжди може власник або контент-менеджер.'}
        </p>
      </header>
      <div className="orders-list__card">
        {docs.length === 0 ? (
          <p className="orders-list__empty">Тут порожньо — видалених товарів немає.</p>
        ) : (
          <ul className="products-trash">
            {docs.map((d) => (
              <li key={d.id}>
                <a href={`${base}/trash/${d.id}`}>{d.title || 'Без назви'}</a>
                <span className="op-muted">
                  видалено {kyivTime(d.deletedAt as string | null | undefined, 'long')}
                </span>
              </li>
            ))}
          </ul>
        )}
        {totalDocs > docs.length && (
          <p className="op-muted">
            Показано {docs.length} останніх із {totalDocs}.
          </p>
        )}
      </div>
    </div>
  )
}

/** How many products are in the trash (the «Видалені (N)» link over the list). */
export async function trashCount(payload: Payload) {
  const { totalDocs } = await payload.count({
    collection: 'products',
    trash: true,
    where: { deletedAt: { exists: true } },
    overrideAccess: true,
  })
  return totalDocs
}
