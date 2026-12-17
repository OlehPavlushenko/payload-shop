// The confirm window of the products list's bulk actions (ProductsTable): it states exactly what will happen to the
// ticked products («12 товарів: ціна +10%», «3 товари: опублікувати») before anything is saved; the price action
// takes the percent here (whole, −90…+300; prices round to whole hryvnias, the old price stays) and shows it on the
// first ticked product («Крем: 912 ₴ → 1 003 ₴»). A native <dialog>
// opened by the table through its ref (the op-dialog look). Uses lib/plural, lib/products/quickPrice.
'use client'

import React, { useState } from 'react'

import { uahWhole } from '@/lib/admin/format'
import { pluralUk } from '@/lib/plural'
import { changeByPercent, parsePercent } from '@/lib/products/quickPrice'

export type BulkAction = 'price' | 'publish' | 'draft'

type Props = {
  dialog: React.RefObject<HTMLDialogElement | null>
  action: BulkAction
  count: number
  /** Ticked products with variants (their every variant changes). */
  withVariants: number
  busy: boolean
  /** The first ticked product with a price: the example under the percent. */
  sample?: { title: string; price: number }
  onRun: (action: BulkAction, percent?: number) => void
}

const goods = (n: number) => `${n} ${pluralUk(n, ['товар', 'товари', 'товарів'])}`

export function BulkDialog({ dialog, action, count, withVariants, busy, sample, onRun }: Props) {
  const [percent, setPercent] = useState('')
  const p = parsePercent(percent)
  const close = () => dialog.current?.close()
  const title =
    action === 'price'
      ? 'Змінити ціну'
      : action === 'publish'
        ? 'Опублікувати товари'
        : 'Зняти з публікації'
  const summary =
    action === 'price'
      ? `${goods(count)}: ціна ${p == null ? '±…%' : `${p > 0 ? '+' : '−'}${Math.abs(p)}%`}`
      : action === 'publish'
        ? `${goods(count)}: опублікувати`
        : `${goods(count)}: в чернетки`
  return (
    <dialog
      aria-label={title}
      className="op-dialog"
      onClick={(e) => e.target === e.currentTarget && close()}
      ref={dialog}
    >
      <div className="op-dialog__box">
        <header className="op-dialog__head">
          <h2>{title}</h2>
          <button aria-label="Закрити" className="op-dialog__x" onClick={close} type="button">
            ×
          </button>
        </header>
        <p className="op-strong products-list__summary">{summary}</p>
        {action === 'price' && (
          <label>
            <span className="op-dialog__hint">
              На скільки відсотків: 10 — дорожче, −5 — дешевше
            </span>
            <input
              aria-label="Відсоток"
              autoFocus
              className="op-input"
              inputMode="numeric"
              onChange={(e) => setPercent(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && p != null && !busy) onRun('price', p)
              }}
              placeholder="10 або −5"
              value={percent}
            />
            {/* one reserved line: empty → the example appears without moving the buttons */}
            <span className="op-dialog__hint products-list__example">
              {sample ? (
                <>
                  <span>Напр. «{sample.title}»</span>
                  <span>
                    {p != null
                      ? `: ${uahWhole(sample.price)} → ${uahWhole(changeByPercent(sample.price, p))}`
                      : ` зараз ${uahWhole(sample.price)}`}
                  </span>
                </>
              ) : (
                '\u00a0'
              )}
            </span>
          </label>
        )}
        <p className="op-note">
          {action === 'price'
            ? `Нова ціна округлиться до цілих гривень; стара (закреслена) ціна не зміниться.${withVariants ? ` У товарів з варіантами зміниться ціна кожного варіанта (${goods(withVariants)}).` : ''} Товари з неопублікованими змінами пропустимо.`
            : action === 'publish'
              ? 'Товари зʼявляться на сайті. Без ціни, фото чи категорії товар не опублікується — його назвемо окремо.'
              : 'Товари зникнуть із сайту, але залишаться в адмінці у вкладці «Чернетки».'}
        </p>
        <div className="op-row op-dialog__foot">
          <button className="op-btn op-btn--ghost" onClick={close} type="button">
            Скасувати
          </button>
          <button
            className="op-btn op-btn--primary"
            disabled={busy || (action === 'price' && p == null)}
            onClick={() => onRun(action, p ?? undefined)}
            type="button"
          >
            <span className={`op-swap products-list__swap${busy ? ' is-busy' : ''}`}>
              <span>Підтвердити</span>
              <span>Зберігаємо…</span>
            </span>
          </button>
        </div>
      </div>
    </dialog>
  )
}
