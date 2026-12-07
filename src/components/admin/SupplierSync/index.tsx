// The supplier's panel (a UI field in «Постачальники»): «Перевірити за посиланням» or «Завантажити файл» show what the
// price list would change — counts, a table (product, SKU, price old → new with the %, stock old → new; jumps beyond
// the record's limit marked «Перевірте») and the rows we didn't find — then «Застосувати» writes it (suspicious
// prices only with their own tick). The last run's summary on top. Uses the saved settings (asks to save first),
// POST /api/suppliers/:id/preview|apply (collections/Suppliers), @payloadcms/ui (useDocumentInfo, useFormFields,
// useFormModified, toast), formatUAH; styles in ./index.scss and the shared admin controls (ui/controls.scss).
// With «Створювати нові товари» on, the preview also lists the draft products to be created (name, SKU, price,
// stock, photos, matched categories) and «Застосувати» creates them.
'use client'

import { toast, useDocumentInfo, useFormFields, useFormModified } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useRef, useState } from 'react'

import { formatUAH } from '@/lib/currency'

import '../ui/controls.scss'
import './index.scss'
import { kyivTime } from '@/lib/admin/format'

type Change = {
  key: string
  kind: 'product' | 'variant'
  productId: number
  title: string
  sku: string | null
  oldPrice: number | null
  newPrice: number | null
  oldStock: number | null
  newStock: number | null
  suspicious: boolean
  missing: boolean
}
type Plan = {
  format: string
  rows: number
  matched: number
  unchanged: number
  changes: Change[]
  total: number
  notFound: { sku: string | null; name: string | null; price: number | null }[]
  notFoundTotal: number
  noPrice: number
  newProducts: {
    sku: string | null
    name: string
    price: number
    stock: number
    photos: number
    categories: string[]
  }[]
  newMore: number
}
type Run = {
  at: string
  mode: string
  source: string
  rows: number
  matched: number
  changed: number
  applied: number
  held: number
  notFound: number
  created?: number
  error?: string
}

const FORMAT: Record<string, string> = { yml: 'YML', csv: 'CSV', xlsx: 'Excel' }
const when = (iso: string) => kyivTime(iso, 'long')

function Price({ c }: { c: Change }) {
  if (c.newPrice == null)
    return <span className="op-muted">{c.oldPrice != null ? formatUAH(c.oldPrice) : '—'}</span>
  const pct = c.oldPrice ? Math.round(((c.newPrice - c.oldPrice) / c.oldPrice) * 100) : null
  return (
    <span className="sup-move">
      <s>{c.oldPrice != null ? formatUAH(c.oldPrice) : '—'}</s> → <b>{formatUAH(c.newPrice)}</b>
      {pct != null && pct !== 0 && (
        <em className={pct > 0 ? 'is-up' : 'is-down'}>{pct > 0 ? `+${pct}` : pct}%</em>
      )}
    </span>
  )
}

function Stock({ c }: { c: Change }) {
  if (c.newStock == null) return <span className="op-muted">{c.oldStock ?? '—'}</span>
  return (
    <span className="sup-move">
      <s>{c.oldStock ?? '—'}</s> →{' '}
      <b className={c.newStock === 0 ? 'is-zero' : ''}>
        {c.newStock === 0 ? '0 (немає)' : c.newStock}
      </b>
    </span>
  )
}

export const SupplierSync: React.FC = () => {
  const { id } = useDocumentInfo()
  const modified = useFormModified()
  const router = useRouter()
  const savedUrl = useFormFields(([f]) => (f.sourceUrl?.initialValue as string | undefined) || '')
  const lastRun = useFormFields(([f]) => f.lastRun?.value as Run | null | undefined)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState<'preview' | 'apply' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [withSuspicious, setWithSuspicious] = useState(false)
  const picker = useRef<HTMLInputElement>(null)

  if (!id)
    return (
      <p className="op-note sup-panel">
        Збережіть постачальника — тоді тут можна буде перевірити його прайс.
      </p>
    )

  const body = (f: File | null, extra?: Record<string, string>) => {
    const form = new FormData()
    if (f) form.append('file', f)
    for (const [k, v] of Object.entries(extra ?? {})) form.append(k, v)
    return form
  }

  async function check(f: File | null) {
    setBusy('preview')
    setError(null)
    setPlan(null)
    setFile(f)
    setWithSuspicious(false)
    try {
      const d = await (
        await fetch(`/api/suppliers/${id}/preview`, {
          method: 'POST',
          credentials: 'include',
          body: body(f),
        })
      ).json()
      if (!d.ok) throw new Error(d.message || 'Не вдалося прочитати прайс')
      setPlan(d)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  async function apply() {
    setBusy('apply')
    try {
      const d = await (
        await fetch(`/api/suppliers/${id}/apply`, {
          method: 'POST',
          credentials: 'include',
          body: body(file, withSuspicious ? { includeSuspicious: '1' } : {}),
        })
      ).json()
      const s = d.summary as Run | undefined
      if (!d.ok || !s) throw new Error(d.message || 'Не вдалося застосувати')
      toast.success(
        `Оновлено товарів: ${s.applied}${s.created ? `, нових чернеток: ${s.created}` : ''}${s.held ? `, чекають підтвердження: ${s.held}` : ''}`,
      )
      if (s.error) toast.error(s.error)
      setPlan(null)
      router.refresh()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const suspicious = plan?.changes.filter((c) => c.suspicious).length ?? 0
  const toApply = plan ? plan.total - (withSuspicious ? 0 : suspicious) : 0
  const toCreate = plan?.newProducts.length ?? 0
  const applyLabel = [
    toApply
      ? `${toApply} ${toApply === 1 ? 'зміну' : toApply < 5 && toApply > 1 ? 'зміни' : 'змін'}`
      : '',
    toCreate
      ? `${toCreate} ${toCreate === 1 ? 'новий товар' : toCreate < 5 && toCreate > 1 ? 'нові товари' : 'нових товарів'}`
      : '',
  ]
    .filter(Boolean)
    .join(' + ')

  return (
    <section className="sup-panel">
      <div className="sup-panel__head">
        <div>
          <h3>Оновлення цін і залишків</h3>
          <p className="op-muted">
            {lastRun
              ? lastRun.error && !lastRun.applied
                ? `Останній запуск ${when(lastRun.at)}: ${lastRun.error}`
                : `Останнє оновлення ${when(lastRun.at)} (${lastRun.mode === 'auto' ? 'автоматично' : 'вручну'}): змінено ${lastRun.applied} з ${lastRun.matched} знайдених${lastRun.created ? `, нових чернеток ${lastRun.created}` : ''}${lastRun.held ? `, ${lastRun.held} чекають підтвердження` : ''}.`
              : savedUrl
                ? 'Ще не запускали. Натисніть «Перевірити» — побачите, що зміниться; нічого не запишеться, доки ви не застосуєте.'
                : 'Завантажте прайс постачальника (YML, CSV або Excel) — побачите, що зміниться; нічого не запишеться, доки ви не застосуєте.'}
          </p>
        </div>
        <div className="op-row">
          {savedUrl && (
            <button
              className="op-btn op-btn--primary"
              disabled={!!busy || modified}
              onClick={() => void check(null)}
              type="button"
            >
              {busy === 'preview' && !file ? 'Читаю прайс…' : 'Перевірити за посиланням'}
            </button>
          )}
          <button
            className={savedUrl ? 'op-btn op-btn--ghost' : 'op-btn op-btn--primary'}
            disabled={!!busy || modified}
            onClick={() => picker.current?.click()}
            type="button"
          >
            {busy === 'preview' && file ? 'Читаю файл…' : 'Завантажити файл…'}
          </button>
          <input
            accept=".xml,.yml,.csv,.txt,.xlsx"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void check(f)
            }}
            ref={picker}
            type="file"
          />
        </div>
      </div>
      {modified && (
        <p className="op-note">Спершу збережіть зміни налаштувань — перевірка бере збережені.</p>
      )}
      {error && <p className="op-note sup-error">{error}</p>}

      {plan && (
        <>
          <dl className="sup-stats">
            <div>
              <dt>У прайсі</dt>
              <dd>{plan.rows}</dd>
            </div>
            <div>
              <dt>Знайдено в магазині</dt>
              <dd>{plan.matched}</dd>
            </div>
            <div className="is-main">
              <dt>Зміниться</dt>
              <dd>{plan.total}</dd>
            </div>
            <div>
              <dt>Без змін</dt>
              <dd>{plan.unchanged}</dd>
            </div>
            <div>
              <dt>Не знайдено</dt>
              <dd>{plan.notFoundTotal}</dd>
            </div>
          </dl>
          <p className="op-muted">
            Формат: {FORMAT[plan.format] ?? plan.format}
            {file ? ` · файл ${file.name}` : ''}
            {plan.noPrice ? ` · без ціни в прайсі: ${plan.noPrice} (ціну не чіпаємо)` : ''}
          </p>

          {plan.total > 0 ? (
            <div className="sup-table">
              <table>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th>Артикул</th>
                    <th>Ціна</th>
                    <th>Залишок</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.changes.map((c) => (
                    <tr className={c.suspicious ? 'is-suspicious' : ''} key={c.key}>
                      <td>
                        <a
                          className="op-link"
                          href={`/admin/collections/products/${c.productId}`}
                          rel="noreferrer"
                          target="_blank"
                        >
                          {c.title}
                        </a>
                        {c.suspicious && <span className="sup-flag">Перевірте ціну</span>}
                        {c.missing && (
                          <span className="sup-flag sup-flag--muted">Зник із прайсу</span>
                        )}
                      </td>
                      <td className="sup-sku">{c.sku || '—'}</td>
                      <td>
                        <Price c={c} />
                      </td>
                      <td>
                        <Stock c={c} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {plan.total > plan.changes.length && (
                <p className="op-muted">
                  Показано перші {plan.changes.length} з {plan.total} — застосуються всі.
                </p>
              )}
            </div>
          ) : (
            <p className="op-note">Усе вже збігається з прайсом — змінювати нічого.</p>
          )}

          {toCreate > 0 && (
            <div className="sup-new">
              <h4 className="sup-new__title">
                Нові товари — стануть чернетками: {toCreate}
                {plan.newMore ? ` (ще ${plan.newMore} — наступного запуску)` : ''}
              </h4>
              <div className="sup-table">
                <table>
                  <thead>
                    <tr>
                      <th>Товар</th>
                      <th>Артикул</th>
                      <th>Ціна</th>
                      <th>Залишок</th>
                      <th>Фото</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.newProducts.map((p, i) => (
                      <tr key={i}>
                        <td>
                          {p.name}
                          {p.categories.length > 0 && (
                            <span className="sup-flag sup-flag--muted">
                              {p.categories.join(', ')}
                            </span>
                          )}
                        </td>
                        <td className="sup-sku">{p.sku || '—'}</td>
                        <td>{formatUAH(p.price)}</td>
                        <td>{p.stock}</td>
                        <td>{p.photos || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {plan.notFoundTotal > 0 && (
            <details className="sup-missing">
              <summary>Не знайшли в магазині: {plan.notFoundTotal}</summary>
              <p className="op-muted">
                Таких артикулів немає серед ваших товарів. Додайте артикул товару (вкладка
                «Основне») або увімкніть пошук за назвою.
              </p>
              <ul>
                {plan.notFound.map((r, i) => (
                  <li key={i}>
                    <span className="sup-sku">{r.sku || '—'}</span> {r.name || ''}
                    {r.price != null ? ` · ${r.price} ₴` : ''}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {(plan.total > 0 || toCreate > 0) && (
            <div className="sup-apply">
              {suspicious > 0 && (
                <label className="op-check">
                  <input
                    checked={withSuspicious}
                    onChange={(e) => setWithSuspicious(e.target.checked)}
                    type="checkbox"
                  />
                  Застосувати й позначені «Перевірте ціну» ({suspicious})
                </label>
              )}
              <button
                className="op-btn op-btn--primary"
                disabled={!!busy || (toApply === 0 && toCreate === 0)}
                onClick={() => void apply()}
                type="button"
              >
                {busy === 'apply' ? 'Записую…' : `Застосувати ${applyLabel}`}
              </button>
              <button
                className="op-btn op-btn--ghost"
                disabled={!!busy}
                onClick={() => setPlan(null)}
                type="button"
              >
                Скасувати
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
