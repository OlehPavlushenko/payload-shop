// The products list's table (client): rows from the server (ProductsList) with tick boxes. A simple product's price
// and stock are edited right in the row (QuickInput); a product with variants shows «від …» and «N варіантів» and opens
// the product instead; a product with a draft saved over it shows «Є неопубліковані зміни» and is edited in the form
// (a quick save would publish that draft). Ticked rows get one action for all — «Змінити ціну ±%», «Опублікувати»,
// «Сховати з сайту» (plus «Усі» on phones) — confirmed in BulkDialog, sent to POST /api/products/bulk, then the page re-reads. A click on a row
// opens the product. Staff without the «content» job see the same table without inputs and ticks. The bulk bar keeps
// its height whether rows are ticked or not; the columns have fixed widths (<colgroup>), so nothing moves between tabs,
// a search or an empty tab; on phones each row is a card (name across, price and stock under it). Uses lib/admin/format, lib/stock, utilities/sizedImage, @payloadcms/ui toast.
'use client'

import { toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useRef, useState } from 'react'

import { kyivTime, uahExact } from '@/lib/admin/format'
import type { ProductRow } from '@/lib/products/types'
import { LOW_STOCK } from '@/lib/stock'
import { api } from '@/utilities/api'
import { sizedImage } from '@/utilities/sizedImage'
import { pluralUk } from '@/lib/plural'

import { BulkDialog, type BulkAction } from './BulkDialog'
import { QuickInput } from './QuickInput'

type Props = {
  rows: ProductRow[]
  canEdit: boolean
  empty: { title: string; text: string }
}

const stockTone = (n: number) => (n <= 0 ? 'bad' : n <= LOW_STOCK ? 'warn' : '')

export function ProductsTable({ rows, canEdit, empty }: Props) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [action, setAction] = useState<BulkAction>('price')
  const [busy, setBusy] = useState(false)
  const all = rows.length > 0 && picked.size === rows.length
  const some = picked.size > 0 && !all
  const toggle = (id: number) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const withVariants = rows.filter((r) => picked.has(r.id) && r.variants > 0).length
  // «±%» shows what it does on the first ticked product with a price
  const sample = rows.find((r) => picked.has(r.id) && r.price > 0)
  // ticked simple products with an old price: the dialog warns when a raise would reach it
  const withOld = rows
    .filter((r) => picked.has(r.id) && !r.variants && r.compareAt && r.price > 0)
    .map((r) => ({ price: r.price, compareAt: r.compareAt as number }))

  const ask = (a: BulkAction) => {
    setAction(a)
    dialog.current?.showModal()
  }

  async function run(a: BulkAction, percent?: number) {
    setBusy(true)
    try {
      const d = await api<{ done: number; failed: { title: string; message: string }[] }>(
        '/api/products/bulk',
        { ids: [...picked], action: a, percent },
      )
      if (d.done)
        toast.success(
          `${a === 'price' ? 'Ціну змінено' : a === 'publish' ? 'Опубліковано' : 'У чернетках'}: ${d.done} ${pluralUk(d.done, ['товар', 'товари', 'товарів'])}`,
        )
      for (const f of d.failed) toast.error(`${f.title}: ${f.message}`)
      if (!d.done && !d.failed.length) toast.info('Нічого змінювати не треба')
      dialog.current?.close()
      setPicked(new Set())
      router.refresh()
    } catch (e) {
      toast.error((e as Error).message || 'Не вдалося')
    } finally {
      setBusy(false)
    }
  }

  const open = (id: number) => router.push(`/admin/collections/products/${id}`)

  return (
    <div className="orders-list__card">
      {/* Nothing to tick in an empty list: the bar keeps its place but is invisible (a search typed letter by
          letter may pass through «nothing found» — the table must not jump) */}
      {canEdit && (
        <div
          aria-hidden={rows.length ? undefined : true}
          aria-live="polite"
          className={`orders-list__bulk ${picked.size ? 'is-on' : ''}${rows.length ? '' : ' is-idle'}`}
        >
          {/* phones have no header row with its «all» box: the bar offers it */}
          <button
            className="op-btn op-btn--ghost products-list__all"
            disabled={!rows.length || busy}
            onClick={() => setPicked(all ? new Set() : new Set(rows.map((r) => r.id)))}
            type="button"
          >
            {all ? 'Зняти всі' : 'Усі'}
          </button>
          <span>
            {picked.size ? (
              <>
                <b className="orders-list__picked">{picked.size}</b> вибрано
              </>
            ) : (
              'Позначте товари, щоб змінити кілька одразу'
            )}
          </span>
          <button
            className="op-btn"
            disabled={!picked.size || busy}
            onClick={() => ask('price')}
            aria-label="Змінити ціну на ±%"
            title="Змінити ціну на ±%"
            type="button"
          >
            <BulkLabel long="Змінити ціну на ±%" short="±%" />
          </button>
          <button
            className="op-btn"
            disabled={!picked.size || busy}
            onClick={() => ask('publish')}
            type="button"
          >
            Опублікувати
          </button>
          <button
            className="op-btn"
            disabled={!picked.size || busy}
            onClick={() => ask('draft')}
            aria-label="Сховати з сайту"
            title="Сховати з сайту"
            type="button"
          >
            <BulkLabel long="Сховати з сайту" short="Сховати" />
          </button>
        </div>
      )}

      <div className="orders-list__scroll">
        <table
          className={`orders-list__cards products-list__table${canEdit ? ' orders-list__cards--orders' : ' is-readonly'}`}
        >
          <colgroup>
            {canEdit && <col className="products-list__c-tick" />}
            <col />
            <col className="products-list__c-price" />
            <col className="products-list__c-old products-list__wide" />
            <col className="products-list__c-stock" />
            <col className="products-list__c-status" />
            <col className="products-list__c-time products-list__wide" />
          </colgroup>
          <thead>
            <tr>
              {canEdit && (
                <th className="products-list__pick">
                  <label className="products-list__tick">
                    <input
                      aria-label="Вибрати всі"
                      checked={all}
                      disabled={!rows.length}
                      onChange={() =>
                        setPicked(all || some ? new Set() : new Set(rows.map((r) => r.id)))
                      }
                      ref={(el) => {
                        if (el) el.indeterminate = some
                      }}
                      type="checkbox"
                    />
                  </label>
                </th>
              )}
              <th>Товар</th>
              <th className="is-num">Ціна</th>
              <th className="is-num products-list__wide">Стара ціна</th>
              <th className="is-num">Залишок</th>
              <th>Статус</th>
              <th className="products-list__wide">Оновлено</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const quick = canEdit && !r.variants && !r.pending
              const tone = stockTone(r.stock)
              const old = r.compareAt && r.compareAt > r.price ? uahExact(r.compareAt) : ''
              return (
                <tr
                  className={picked.has(r.id) ? 'is-picked' : undefined}
                  key={r.id}
                  onClick={() => open(r.id)}
                >
                  {canEdit && (
                    <td className="products-list__pick" onClick={(e) => e.stopPropagation()}>
                      <label className="products-list__tick">
                        <input
                          aria-label={`Вибрати «${r.title}»`}
                          checked={picked.has(r.id)}
                          onChange={() => toggle(r.id)}
                          type="checkbox"
                        />
                      </label>
                    </td>
                  )}
                  <td className="products-list__name">
                    <span className="products-list__item">
                      <span className="products-list__thumb">
                        {r.photo && (
                          // eslint-disable-next-line @next/next/no-img-element -- a 96 px optimised thumbnail
                          <img
                            alt=""
                            height={44}
                            loading="lazy"
                            src={sizedImage(r.photo, 96)}
                            width={44}
                          />
                        )}
                      </span>
                      <span className="products-list__text">
                        <a
                          className="orders-list__num products-list__title"
                          href={`/admin/collections/products/${r.id}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {r.title || 'Без назви'}
                        </a>
                        <small>
                          {r.brand}
                          {r.brand && r.sku && ' · '}
                          {r.sku && <span className="products-list__sku">арт. {r.sku}</span>}
                          {!r.brand && !r.sku && !r.photos && 'без фото'}
                        </small>
                      </span>
                    </span>
                  </td>
                  <td className="is-num products-list__price" data-label="Ціна">
                    {old && !quick && (
                      <s className="products-list__old products-list__phone">{old}</s>
                    )}
                    {quick ? (
                      <QuickInput
                        id={r.id}
                        key={`p${r.price}`}
                        kind="price"
                        label={`Ціна «${r.title}», ₴`}
                        value={r.price}
                      />
                    ) : (
                      <b>
                        {r.variants ? 'від ' : ''}
                        {r.price ? uahExact(r.price) : '—'}
                      </b>
                    )}
                  </td>
                  <td
                    className={`is-num products-list__wide products-list__oldcell${quick ? ' has-quick' : ''}`}
                    data-label="Стара ціна"
                  >
                    {quick ? (
                      <QuickInput
                        id={r.id}
                        key={`c${r.compareAt ?? 0}`}
                        kind="compareAt"
                        label={`Стара ціна «${r.title}», ₴`}
                        value={r.compareAt ?? 0}
                      />
                    ) : old ? (
                      <s className="products-list__old">{old}</s>
                    ) : (
                      <span className="products-list__none">—</span>
                    )}
                  </td>
                  <td className="is-num products-list__stock" data-label="Залишок">
                    {quick ? (
                      <QuickInput
                        id={r.id}
                        key={`s${r.stock}`}
                        kind="stock"
                        label={`Залишок «${r.title}», шт.`}
                        value={r.stock}
                      />
                    ) : (
                      <>
                        <b className={tone ? `is-${tone}` : undefined}>{r.stock} шт.</b>
                        {r.variants > 0 && (
                          <small>
                            {r.variants}{' '}
                            {pluralUk(r.variants, ['варіант', 'варіанти', 'варіантів'])}
                          </small>
                        )}
                      </>
                    )}
                  </td>
                  <td className="products-list__status">
                    <span
                      className={`op-badge op-badge--${r.status === 'draft' ? 'muted' : r.pending ? 'warn' : 'good'}`}
                    >
                      {r.status === 'draft' ? 'Чернетка' : 'На сайті'}
                    </span>
                    {r.pending && (
                      <small className="is-warn">Є неопубліковані зміни — відкрийте товар</small>
                    )}
                    {quick && tone && (
                      <small className={`is-${tone}`}>
                        {tone === 'bad' ? 'Немає в наявності' : 'Закінчується'}
                      </small>
                    )}
                  </td>
                  <td className="products-list__wide">
                    <small>{kyivTime(r.updatedAt)}</small>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && (
          <div className="orders-list__empty">
            <b>{empty.title}</b>
            <span>{empty.text}</span>
          </div>
        )}
      </div>

      {canEdit && (
        <BulkDialog
          action={action}
          busy={busy}
          count={picked.size}
          dialog={dialog}
          onRun={run}
          sample={sample ? { title: sample.title, price: sample.price } : undefined}
          withOld={withOld}
          withVariants={withVariants}
        />
      )}
    </div>
  )
}

/** A bulk button's text: the full one, and a short one for phones (the button's title keeps the full text). */
function BulkLabel({ long, short }: { long: string; short: string }) {
  return (
    <>
      <span className="products-list__long">{long}</span>
      <span aria-hidden className="products-list__short">
        {short}
      </span>
    </>
  )
}
