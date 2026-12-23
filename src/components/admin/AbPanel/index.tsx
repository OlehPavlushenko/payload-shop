// The panel on top of an A/B test (collections/AbTests, a UI field): the state, the buttons — «Запустити»,
// «Зупинити» / «Продовжити», «Застосувати A / B» (a confirm; removes the losing sections or sets the theme option) —
// links to look at A and B on the site (?ab=<n>a|b, not counted), and the results: visitors, cart, checkout, orders,
// revenue and revenue per visitor for A and B, the chance B is better on the goal and the verdict («Зарано…» until two
// weeks and enough data). A new test shows the rules. Data and actions: POST /api/ab-tests/:id/manage
// (lib/ab.server). Uses @payloadcms/ui useDocumentInfo, the shared admin controls and ./index.scss.
'use client'

import { uahWhole } from '@/lib/admin/format'
import { KYIV_TZ } from '@/lib/dates'
import { useDocumentInfo } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useCallback, useEffect, useState } from 'react'

import { AB_GOALS, AB_STATUS } from '@/lib/ab'
import type { AbNumbers, AbView } from '@/lib/ab.server'

import '../ui/controls.scss'
import './index.scss'
import { askConfirm } from '@/components/admin/ui/askConfirm'

const pct = (x: number, n: number) =>
  n ? `${((x / n) * 100).toLocaleString('uk-UA', { maximumFractionDigits: 1 })}%` : '—'
const day = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        timeZone: KYIV_TZ,
      })
    : '—'

const ROWS: { key: keyof AbNumbers | 'rpv'; label: string; rate?: boolean }[] = [
  { key: 'visitors', label: 'Відвідувачі' },
  { key: 'carts', label: 'Додали в кошик', rate: true },
  { key: 'checkouts', label: 'Почали оформлення', rate: true },
  { key: 'orders', label: 'Замовлення', rate: true },
  { key: 'revenue', label: 'Виручка' },
  { key: 'rpv', label: 'Виручка на відвідувача' },
]
const GOAL_ROW = { order: 'orders', checkout: 'checkouts', cart: 'carts' } as const

function cell(n: AbNumbers, key: (typeof ROWS)[number]['key'], rate?: boolean) {
  if (key === 'revenue') return uahWhole(n.revenue)
  if (key === 'rpv') return n.visitors ? uahWhole(n.revenue / n.visitors) : '—'
  const v = n[key]
  return (
    <>
      {v.toLocaleString('uk-UA')}
      {rate && <small>{pct(v, n.visitors)}</small>}
    </>
  )
}

export const AbPanel: React.FC = () => {
  const { id } = useDocumentInfo()
  const router = useRouter()
  const [view, setView] = useState<AbView | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const call = useCallback(
    async (action: string, extra: Record<string, unknown> = {}) => {
      if (!id) return
      setBusy(action)
      if (action !== 'view') setMsg(null)
      try {
        const res = await fetch(`/api/ab-tests/${id}/manage`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, ...extra }),
        })
        const data = await res.json().catch(() => ({}))
        if (data.view) setView(data.view)
        if (action !== 'view')
          setMsg({ ok: !!data.ok, text: data.message || (data.ok ? 'Готово.' : 'Не вдалося.') })
        // The sidebar's state and dates come from the saved document
        if (data.ok && action !== 'view') router.refresh()
      } catch {
        setMsg({ ok: false, text: 'Немає зв’язку із сервером.' })
      }
      setBusy(null)
    },
    [id, router],
  )

  useEffect(() => {
    if (!id) return
    let live = true
    // ?view: the guest copy lets this one through (lib/guest)
    fetch(`/api/ab-tests/${id}/manage?view`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{"action":"view"}',
    })
      .then((r) => r.json())
      .then((d) => live && d.view && setView(d.view))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [id])

  if (!id) {
    return (
      <div className="ab-panel">
        <div className="op-note ab-panel__rules">
          <b>Як це працює.</b> Частина відвідувачів бачить варіант B, решта — A (як зараз); кожен
          бачить свій варіант завжди. Рахуються лише ті, хто відкрив сторінку експерименту.{' '}
          <b>Правила:</b> спершу запишіть гіпотезу; одна перевірка на сторінку; не зупиняйте раніше
          ніж за 2 тижні й без достатньої кількості замовлень — інакше «переможе» випадковість.
          Збережіть, потім позначте секції й натисніть «Запустити».
        </div>
      </div>
    )
  }
  if (!view) return <div aria-busy className="ab-panel ab-panel--loading" />

  const v = view
  const st = AB_STATUS[v.status]
  const goalKey = GOAL_ROW[v.goal]
  const btn = (
    action: string,
    label: string,
    kind = 'primary',
    extra: Record<string, unknown> = {},
    confirmText?: string,
  ) => (
    <button
      className={`op-btn op-btn--${kind}`}
      disabled={!!busy}
      onClick={async () => {
        if (confirmText && !(await askConfirm({ title: label, text: confirmText, ok: label })))
          return
        void call(action, extra)
      }}
      type="button"
    >
      <span className="op-swap">
        <span style={{ visibility: busy === action ? 'hidden' : 'visible' }}>{label}</span>
        <span style={{ visibility: busy === action ? 'visible' : 'hidden' }}>Зачекайте…</span>
      </span>
    </button>
  )
  const chance = Math.round(v.chance * 100)
  const href = (x: 'a' | 'b') => `${v.path ?? '/'}?ab=${v.id}${x}`

  return (
    <div className="ab-panel">
      <header className="ab-panel__head">
        <div className="ab-panel__title">
          <span className={`op-badge op-badge--${st.tone}`}>{st.label}</span>
          <span className="op-muted">
            Мета: {AB_GOALS[v.goal]} · B бачать {v.split}%
            {v.startedAt ? ` · з ${day(v.startedAt)}, ${v.days} дн.` : ''}
            {v.status === 'done' && v.winner ? ` · застосовано ${v.winner.toUpperCase()}` : ''}
          </span>
        </div>
        <div className="op-row">
          {v.path && (
            <>
              <a className="op-btn op-btn--ghost" href={href('a')} rel="noreferrer" target="_blank">
                Подивитися A
              </a>
              <a className="op-btn op-btn--ghost" href={href('b')} rel="noreferrer" target="_blank">
                Подивитися B
              </a>
            </>
          )}
          {(v.status === 'draft' || v.status === 'stopped') &&
            btn('start', v.startedAt ? 'Продовжити' : 'Запустити')}
          {v.status === 'running' && btn('stop', 'Зупинити', 'ghost')}
        </div>
      </header>

      <p aria-live="polite" className={`ab-panel__msg${msg && !msg.ok ? ' is-bad' : ''}`}>
        {msg?.text ?? ''}
      </p>

      {v.startedAt && (
        <section className="op-card ab-panel__results">
          <h3>Результати</h3>
          <table className="ab-panel__table">
            <thead>
              <tr>
                <th />
                <th>
                  A<small>як було</small>
                </th>
                <th>
                  B<small>нове</small>
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr className={r.key === goalKey ? 'is-goal' : ''} key={r.key}>
                  <th scope="row">
                    {r.label}
                    {r.key === goalKey && <small className="ab-panel__goal">мета</small>}
                  </th>
                  <td>{cell(v.a, r.key, r.rate)}</td>
                  <td>{cell(v.b, r.key, r.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="ab-panel__chance">
            <span>Шанс, що B краще за метою</span>
            <span className="ab-panel__bar" aria-hidden>
              <i style={{ width: `${chance}%` }} />
            </span>
            <b>{chance}%</b>
          </div>
          <p className={`op-note ab-panel__verdict is-${v.verdict.kind}`}>{v.verdict.text}</p>
          {v.status !== 'done' && (
            <div className="op-row">
              {btn(
                'apply',
                'Застосувати B',
                v.verdict.kind === 'b' ? 'primary' : 'ghost',
                { winner: 'b' },
                v.kind === 'theme'
                  ? 'Зробити вигляд B постійним для всіх?'
                  : `Зробити B постійним? Секції «Лише A» (${v.sectionsA}) буде прибрано зі сторінки.`,
              )}
              {btn(
                'apply',
                'Залишити A',
                'ghost',
                { winner: 'a' },
                v.kind === 'theme'
                  ? 'Завершити й залишити вигляд як був?'
                  : `Завершити й залишити A? Секції «Лише B» (${v.sectionsB}) буде прибрано зі сторінки.`,
              )}
            </div>
          )}
          <p className="op-muted">
            Замовлення й виручка — без скасованих і повернених. Шанс рахується за байєсівською
            моделлю; висновок — не раніше ніж за {v.min.days} днів, {v.min.visitors} відвідувачів і{' '}
            {v.min.goals} цільових дій у кожному варіанті.
          </p>
        </section>
      )}
    </div>
  )
}
