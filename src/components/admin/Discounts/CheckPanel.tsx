// «Перевірка» tab of a discount (docs/DISCOUNTS.md §6.4): the warnings («може зробити товар безкоштовним»,
// «поєднується з N іншими автоматичними знижками», «подарунка немає в наявності») and «Перевірити на кошику» — find
// products, set quantities (and the variant), «Розрахувати»: each line with its discounts and total, every discount
// that applied (this one highlighted), the sum, free delivery, the code's verdict, notes and hints — exactly as the
// site counts it, with this discount as saved (whatever its dates). Calls /api/discounts/:id/warnings and /preview
// (lib/discounts/adminEndpoints), REST /api/products and /api/variants. Uses @payloadcms/ui useDocumentInfo, formatUAH.
'use client'

import { useDocumentInfo } from '@payloadcms/ui'
import { AlertTriangle, Plus, Trash2 } from 'lucide-react'
import React, { useEffect, useState } from 'react'

import { formatUAH } from '@/lib/currency'

import './index.scss'

type Found = {
  id: number
  title: string
  priceInUAH?: number | null
  enableVariants?: boolean | null
}
type Line = {
  product: number
  title: string
  variant: number | null
  variants: { id: number; title: string }[]
  quantity: number
}
type Result = {
  lines: {
    title: string
    options: string
    price: number
    quantity: number
    total: number
    discounts: { title: string; amount: number; mine: boolean }[]
  }[]
  applied: { title: string; amount: number; freeShipping: boolean; mine: boolean }[]
  subtotal: number
  discountTotal: number
  goods: number
  freeShipping: boolean
  code: { code: string; ok: boolean; info?: boolean; message?: string } | null
  notes: string[]
  hints: string[]
  errors: string[]
}

export const CheckPanel: React.FC = () => {
  const { id, lastUpdateTime } = useDocumentInfo() as {
    id?: number | string
    lastUpdateTime?: number
  }
  const [warnings, setWarnings] = useState<string[] | null>(null)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Found[]>([])
  const [lines, setLines] = useState<Line[]>([])
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    fetch(`/api/discounts/${id}/warnings`, { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setWarnings(d.warnings ?? []))
      .catch(() => setWarnings([]))
  }, [id, lastUpdateTime])

  // Under 2 letters there is nothing to look for: the old matches go (adjusted while rendering, not in an effect)
  if (q.trim().length < 2 && found.length) setFound([])
  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return
    const t = setTimeout(() => {
      fetch(
        `/api/products?where[title][like]=${encodeURIComponent(term)}&limit=8&depth=0&select[title]=true&select[priceInUAH]=true&select[enableVariants]=true`,
        { credentials: 'include' },
      )
        .then((r) => r.json())
        .then((d) => setFound(d.docs ?? []))
        .catch(() => setFound([]))
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  if (!id)
    return (
      <p className="dsc-note">Спершу збережіть знижку — потім її можна перевірити на кошику.</p>
    )

  async function add(p: Found) {
    let variants: Line['variants'] = []
    if (p.enableVariants) {
      const d = await fetch(
        `/api/variants?where[product][equals]=${p.id}&limit=50&depth=0&select[title]=true&select[inventory]=true`,
        { credentials: 'include' },
      )
        .then((r) => r.json())
        .catch(() => ({ docs: [] }))
      variants = (d.docs ?? []).map((v: { id: number; title?: string }) => ({
        id: v.id,
        title: (v.title ?? '').replace(`${p.title} — `, ''),
      }))
    }
    setLines((l) => [
      ...l,
      { product: p.id, title: p.title, variant: variants[0]?.id ?? null, variants, quantity: 1 },
    ])
    setQ('')
    setFound([])
  }
  const patch = (i: number, x: Partial<Line>) =>
    setLines((l) => l.map((y, j) => (j === i ? { ...y, ...x } : y)))

  async function run() {
    setBusy(true)
    setError('')
    try {
      const r = await fetch(`/api/discounts/${id}/preview`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: lines.map((l) => ({
            product: l.product,
            variant: l.variant,
            quantity: l.quantity,
          })),
        }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message || 'Не вдалося порахувати')
      setResult(d)
      setWarnings(d.warnings ?? warnings)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dsc-panel">
      <section className="dsc-card">
        <h4>Попередження</h4>
        {warnings === null ? (
          <p className="dsc-note">Перевіряємо…</p>
        ) : warnings.length ? (
          <ul className="dsc-warnings">
            {warnings.map((w) => (
              <li key={w}>
                <AlertTriangle aria-hidden size={16} />
                {w}
              </li>
            ))}
          </ul>
        ) : (
          <p className="dsc-note">Усе гаразд.</p>
        )}
      </section>

      <section className="dsc-card">
        <h4>Перевірити на кошику</h4>
        <p className="dsc-note">
          Рахує збережену версію знижки (навіть якщо вона ще не почалась або вимкнена) разом з усіма
          автоматичними знижками.
        </p>
        <div className="dsc-search">
          <input onChange={(e) => setQ(e.target.value)} placeholder="Знайти товар…" value={q} />
          {!!found.length && (
            <ul>
              {found.map((p) => (
                <li key={p.id}>
                  <button onClick={() => add(p)} type="button">
                    <Plus aria-hidden size={14} />
                    {p.title}
                    <small>{formatUAH(p.priceInUAH ?? 0)}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!!lines.length && (
          <ul className="dsc-cart">
            {lines.map((l, i) => (
              <li key={`${l.product}-${i}`}>
                <span className="dsc-cart__title">{l.title}</span>
                {!!l.variants.length && (
                  <select
                    onChange={(e) => patch(i, { variant: Number(e.target.value) })}
                    value={l.variant ?? ''}
                  >
                    {l.variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  aria-label="Кількість"
                  max={99}
                  min={1}
                  onChange={(e) => patch(i, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                  type="number"
                  value={l.quantity}
                />
                <button
                  aria-label="Прибрати"
                  onClick={() => setLines((x) => x.filter((_, j) => j !== i))}
                  type="button"
                >
                  <Trash2 aria-hidden size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          className={`btn btn--style-primary btn--size-small${busy || !lines.length ? ' btn--disabled' : ''}`}
          disabled={busy || !lines.length}
          onClick={run}
          type="button"
        >
          {busy ? 'Рахуємо…' : 'Розрахувати'}
        </button>
        {error && <p className="dsc-error">{error}</p>}
      </section>

      {result && (
        <section className="dsc-card">
          <h4>Як порахує сайт</h4>
          <table className="dsc-table">
            <tbody>
              {result.lines.map((l, i) => (
                <tr key={i}>
                  <td>
                    {l.title}
                    {l.options && <small> · {l.options}</small>}
                    {l.discounts.map((d) => (
                      <small className={`dsc-off${d.mine ? ' is-mine' : ''}`} key={d.title}>
                        {d.title} −{formatUAH(d.amount)}
                      </small>
                    ))}
                  </td>
                  <td className="num">
                    {l.quantity} × {formatUAH(l.price)}
                  </td>
                  <td className="num">
                    <b>{formatUAH(l.total)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="dsc-sum">
            <div>
              <dt>Товари</dt>
              <dd>{formatUAH(result.subtotal)}</dd>
            </div>
            {result.applied.map((a) => (
              <div className={a.mine ? 'is-mine' : ''} key={a.title}>
                <dt>{a.title}</dt>
                <dd>{a.freeShipping ? 'безкоштовна доставка' : `−${formatUAH(a.amount)}`}</dd>
              </div>
            ))}
            <div>
              <dt>Доставка</dt>
              <dd>{result.freeShipping ? 'безкоштовно (крім кур’єра)' : 'за тарифами'}</dd>
            </div>
            <div className="dsc-sum__total">
              <dt>Разом</dt>
              <dd>{formatUAH(result.goods)}</dd>
            </div>
          </dl>
          {!result.applied.some((a) => a.mine) && (
            <p className="dsc-error">Ця знижка на цьому кошику не діє.</p>
          )}
          {[
            ...(result.code?.message ? [result.code.message] : []),
            ...result.notes,
            ...result.hints,
            ...result.errors,
          ].map((t) => (
            <p className="dsc-note" key={t}>
              {t}
            </p>
          ))}
        </section>
      )}
    </div>
  )
}
