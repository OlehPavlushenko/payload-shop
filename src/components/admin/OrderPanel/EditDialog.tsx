// «Змінити товари» in the order panel: after the call the manager adds goods (search by name or SKU, a variant
// picked from its chips), removes them or changes quantities; the new sums come from the server as the list changes
// (POST /api/orders/:id/manage editPlan — prices from the database, the shop's discounts, the order's promo code kept)
// with what changes for the buyer («+ 120 ₴ до сплати»), then «Зберегти» (action edit: stock follows the difference).
// Gift lines are the engine's: they come back by themselves when the order still earns them. A native <dialog>
// opened through its ref; the sums sit in a block of fixed height. Product search: /api/orders/manual/products.
'use client'

import React, { useEffect, useState } from 'react'

import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import type { Order } from '@/payload-types'
import { uahExact as uah } from '@/lib/admin/format'

type Item = {
  product: number
  variant: number | null
  title: string
  options: string
  price: number
  quantity: number
}
type Found = {
  id: number
  title: string
  sku: string
  price: number
  inventory: number
  image: string | null
  variants: { id: number; label: string; price: number; inventory: number }[]
}
type Plan = {
  lines: OrderLine[]
  subtotal: number
  discountTotal: number
  amount: number
  difference: number
  warnings: string[]
}

const call = async (id: number, action: string, body: object) => {
  const r = await fetch(`/api/orders/${id}/manage`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...body }),
  })
  return (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string; plan?: Plan }
}

export function EditDialog({
  dialog,
  order,
}: {
  dialog: React.RefObject<HTMLDialogElement | null>
  order: Order
}) {
  const [items, setItems] = useState<Item[]>(() =>
    ((order.lines ?? []) as OrderLine[])
      .filter((l) => !l.gift)
      .map((l) => ({
        product: l.product,
        variant: l.variant ?? null,
        title: l.title,
        options: l.options,
        price: l.price,
        quantity: l.quantity,
      })),
  )
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Found[] | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [planError, setPlanError] = useState('')
  const [busy, setBusy] = useState(false)
  const key = JSON.stringify(items.map((i) => [i.product, i.variant, i.quantity]))
  const close = () => dialog.current?.close()

  // The new sums whenever the list changes
  useEffect(() => {
    let live = true
    const t = setTimeout(async () => {
      const d = await call(order.id, 'editPlan', { items })
      if (!live) return
      if (d.ok && d.plan) {
        setPlan(d.plan)
        setPlanError('')
      } else {
        setPlan(null)
        setPlanError(d.message || 'Не вдалося порахувати')
      }
    }, 300)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  // Search: at least 2 letters
  useEffect(() => {
    if (q.trim().length < 2) return
    let live = true
    const t = setTimeout(async () => {
      const r = await fetch(`/api/orders/manual/products?q=${encodeURIComponent(q.trim())}`, {
        credentials: 'include',
      })
        .then((x) => x.json())
        .catch(() => ({}))
      if (live) setFound((r.products ?? []) as Found[])
    }, 250)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q])

  const add = (p: Found, v?: Found['variants'][number]) => {
    setItems((list) => {
      const at = list.findIndex((i) => i.product === p.id && i.variant === (v?.id ?? null))
      if (at >= 0) return list.map((i, k) => (k === at ? { ...i, quantity: i.quantity + 1 } : i))
      return [
        ...list,
        {
          product: p.id,
          variant: v?.id ?? null,
          title: p.title,
          options: v?.label ?? '',
          price: v?.price ?? p.price,
          quantity: 1,
        },
      ]
    })
    setQ('')
    setFound(null)
  }
  const setQty = (k: number, n: number) =>
    setItems((list) =>
      n <= 0
        ? list.filter((_, j) => j !== k)
        : list.map((i, j) => (j === k ? { ...i, quantity: n } : i)),
    )

  async function save() {
    if (!plan || busy) return
    setBusy(true)
    const d = await call(order.id, 'edit', { items })
    setBusy(false)
    if (!d.ok) return setPlanError(d.message || 'Не вдалося')
    sessionStorage.setItem(
      'bh-order-flash',
      `Товари змінено: до сплати ${uah(d.plan?.amount ?? 0)}`,
    )
    window.location.reload()
  }

  const diff = plan?.difference ?? 0
  return (
    <dialog
      aria-label="Змінити товари"
      className="op-dialog op-refund op-edit"
      onClick={(e) => e.target === e.currentTarget && close()}
      ref={dialog}
    >
      <div className="op-dialog__box">
        <header className="op-dialog__head">
          <h2>Змінити товари</h2>
          <button aria-label="Закрити" className="op-dialog__x" onClick={close} type="button">
            ×
          </button>
        </header>

        <div>
          <span className="op-dialog__hint">У замовленні</span>
          <ul className="op-refund__lines">
            {items.map((i, k) => (
              <li key={`${i.product}-${i.variant ?? 0}`}>
                <span className="op-refund__title">
                  {i.title}
                  {i.options ? <small> · {i.options}</small> : null}
                  <small>{uah(i.price)} за шт.</small>
                </span>
                <span className="op-refund__qty">
                  <button
                    aria-label="Менше"
                    onClick={() => setQty(k, i.quantity - 1)}
                    type="button"
                  >
                    −
                  </button>
                  <b>{i.quantity}</b>
                  <button
                    aria-label="Більше"
                    onClick={() => setQty(k, i.quantity + 1)}
                    type="button"
                  >
                    +
                  </button>
                  <button
                    aria-label="Прибрати"
                    className="op-edit__remove"
                    onClick={() => setQty(k, 0)}
                    type="button"
                  >
                    ×
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="op-edit__search">
          <input
            aria-label="Додати товар"
            className="op-input op-input--wide"
            onChange={(e) => setQ(e.target.value)}
            placeholder="Додати товар: назва або артикул"
            type="search"
            value={q}
          />
          {q.trim().length >= 2 && (
            <ul className="op-edit__found">
              {found === null ? (
                <li className="op-note">Шукаємо…</li>
              ) : found.length ? (
                found.map((p) => (
                  <li key={p.id}>
                    <span className="op-refund__title">
                      {p.title}
                      <small>
                        {uah(p.price)} ·{' '}
                        {p.variants.length
                          ? `${p.variants.length} варіантів`
                          : `у наявності ${p.inventory}`}
                      </small>
                    </span>
                    {p.variants.length ? (
                      <span className="op-row">
                        {p.variants.map((v) => (
                          <button
                            className="op-chip"
                            disabled={v.inventory <= 0}
                            key={v.id}
                            onClick={() => add(p, v)}
                            type="button"
                          >
                            {v.label}
                          </button>
                        ))}
                      </span>
                    ) : (
                      <button
                        className="op-btn op-btn--ghost"
                        disabled={p.inventory <= 0}
                        onClick={() => add(p)}
                        type="button"
                      >
                        Додати
                      </button>
                    )}
                  </li>
                ))
              ) : (
                <li className="op-note">Нічого не знайшли</li>
              )}
            </ul>
          )}
        </div>

        <div aria-live="polite" className="op-refund__sum">
          {plan ? (
            <dl>
              <div>
                <dt>До сплати</dt>
                <dd>
                  <b>{uah(plan.amount)}</b>
                </dd>
              </div>
              <div>
                <dt>Товари</dt>
                <dd>{uah(plan.subtotal)}</dd>
              </div>
              {plan.discountTotal > 0 && (
                <div>
                  <dt>Знижки</dt>
                  <dd>−{uah(plan.discountTotal)}</dd>
                </div>
              )}
              <div>
                <dt>Різниця для покупця</dt>
                <dd className={diff > 0 ? '' : 'is-minus'}>
                  {diff === 0 ? 'без змін' : `${diff > 0 ? '+' : '−'}${uah(Math.abs(diff))}`}
                </dd>
              </div>
              {plan.lines.some((l) => l.gift) && (
                <div>
                  <dt>Подарунок</dt>
                  <dd>
                    {plan.lines
                      .filter((l) => l.gift)
                      .map((l) => l.title)
                      .join(', ')}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="op-note">{planError || 'Рахуємо…'}</p>
          )}
        </div>
        {plan?.warnings.map((w) => (
          <p className="op-note op-note--bad" key={w}>
            {w}
          </p>
        ))}
        {planError && plan && <p className="op-note op-note--bad">{planError}</p>}
        <p className="op-note">
          Склад на складі зміниться на різницю. Покупець отримає повідомлення в Telegram, якщо
          підписаний.
        </p>

        <div className="op-row op-dialog__foot">
          <button className="op-btn op-btn--ghost" onClick={close} type="button">
            Не змінювати
          </button>
          <button
            className="op-btn op-btn--primary"
            disabled={!plan || busy}
            onClick={save}
            type="button"
          >
            <span className="op-swap">
              <span style={busy ? { visibility: 'hidden' } : undefined}>Зберегти зміни</span>
              <span style={busy ? undefined : { visibility: 'hidden' }}>Зберігаємо…</span>
            </span>
          </button>
        </div>
      </div>
    </dialog>
  )
}
