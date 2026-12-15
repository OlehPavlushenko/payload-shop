// The spend panel at the top of the «Штучний інтелект» global (a UI field): whether Claude is ready (key on the
// server, switched on, which model is saved), this month's spend against the limit with a bar, today and last month,
// spend by task and by model, the latest calls, and «Перевірити звʼязок» (one short call with the saved model).
// Tiles keep their size while loading (no jumps). Talks to /api/globals/ai-settings/spend and /test (globals/AiSettings).
// Uses @payloadcms/ui (toast, useFormFields), lib/ai/models and the shared admin controls (ui/controls.scss).
'use client'

import { toast, useFormFields } from '@payloadcms/ui'
import React, { useCallback, useEffect, useState } from 'react'

import { modelById, usd } from '@/lib/ai/models'
import { pluralUk } from '@/lib/plural'
import { kyivTime } from '@/lib/admin/format'

import '../ui/controls.scss'
import './index.scss'

type Group = { key: string; label: string; calls: number; usd: number }
type Spend = {
  settings: { enabled: boolean; model: string; limitUsd: number; hasKey: boolean }
  month: { usd: number; calls: number; failed: number }
  prevMonth: { usd: number; calls: number }
  today: { usd: number; calls: number }
  byTask: Group[]
  byModel: Group[]
  latest: {
    at: string
    task: string
    model: string
    tokens: number
    usd: number
    ok: boolean
    error: string | null
  }[]
}

export const AiSpend: React.FC = () => {
  const [s, setS] = useState<Spend | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const formModel = useFormFields(([f]) => f.model?.value as string | undefined)
  const formOn = useFormFields(([f]) => f.enabled?.value as boolean | undefined)

  const load = useCallback(() => {
    fetch('/api/globals/ai-settings/spend', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => (d.ok ? setS(d) : setErr(d.message || 'Не вдалося')))
      .catch(() => setErr('Немає звʼязку із сервером'))
  }, [])
  useEffect(load, [load])

  async function test() {
    setBusy(true)
    try {
      const d = await (
        await fetch('/api/globals/ai-settings/test', { method: 'POST', credentials: 'include' })
      ).json()
      if (!d.ok) throw new Error(d.message)
      toast.success(`${modelById(d.model).label}: «${d.text}» (${usd(d.usd)})`)
    } catch (e) {
      toast.error((e as Error).message || 'Не вдалося')
    } finally {
      setBusy(false)
      load()
    }
  }

  if (err) return <p className="op-note op-note--bad ai-spend">{err}</p>
  const st = s?.settings
  const unsaved =
    st &&
    ((formModel && formModel !== st.model) || (formOn != null && Boolean(formOn) !== st.enabled))
  const share = s && st ? Math.min(1, st.limitUsd > 0 ? s.month.usd / st.limitUsd : 1) : 0
  const tone = share >= 1 ? 'bad' : share >= 0.8 ? 'warn' : 'good'

  return (
    <div className="ai-spend">
      <div className="op-row ai-spend__status">
        {!st ? (
          <span className="op-badge op-badge--muted">Перевіряємо…</span>
        ) : !st.hasKey ? (
          <span className="op-badge op-badge--bad">Немає ключа на сервері</span>
        ) : st.enabled ? (
          <span className="op-badge op-badge--good">Працює</span>
        ) : (
          <span className="op-badge op-badge--muted">Вимкнено</span>
        )}
        <span className="op-muted">Збережена модель: {st ? modelById(st.model).label : '—'}</span>
        <button
          className="op-btn ai-spend__test"
          disabled={busy || !st?.enabled || !st?.hasKey}
          onClick={test}
          type="button"
        >
          <span className="op-swap">
            <span style={{ visibility: busy ? 'hidden' : 'visible' }}>Перевірити звʼязок</span>
            <span style={{ visibility: busy ? 'visible' : 'hidden' }}>Питаємо Claude…</span>
          </span>
        </button>
      </div>
      {unsaved ? <p className="op-note op-note--warn">Зміни діятимуть після «Зберегти».</p> : null}
      {st && !st.hasKey ? (
        <p className="op-note">
          Додайте ключ у змінну сервера ANTHROPIC_API_KEY (console.anthropic.com → API Keys) і
          перезапустіть сайт. Ключ ніколи не потрапляє в браузер.
        </p>
      ) : null}

      <div className="ai-spend__tiles">
        <div className="op-card">
          <h3>Цей місяць</h3>
          <p className="op-big">{s ? usd(s.month.usd) : '—'}</p>
          <div className={`ai-spend__bar ai-spend__bar--${tone}`} aria-hidden>
            <span style={{ width: s && s.month.usd > 0 ? `max(4px, ${share * 100}%)` : 0 }} />
          </div>
          <p className="op-muted">
            {st ? `з ліміту $${st.limitUsd}` : ' '}
            {s
              ? ` · ${calls(s.month.calls)}${s.month.failed ? `, ${s.month.failed} без відповіді` : ''}`
              : ''}
          </p>
        </div>
        <div className="op-card">
          <h3>Сьогодні</h3>
          <p className="op-big">{s ? usd(s.today.usd) : '—'}</p>
          <p className="op-muted">{s ? calls(s.today.calls) : ' '}</p>
        </div>
        <div className="op-card">
          <h3>Минулий місяць</h3>
          <p className="op-big">{s ? usd(s.prevMonth.usd) : '—'}</p>
          <p className="op-muted">{s ? calls(s.prevMonth.calls) : ' '}</p>
        </div>
      </div>

      {s && s.month.calls > 0 ? (
        <div className="ai-spend__groups">
          <GroupCard title="На що" rows={s.byTask} />
          <GroupCard title="Якими моделями" rows={s.byModel} />
          <div className="op-card op-card--wide">
            <h3>Останні виклики</h3>
            <ul className="ai-spend__calls">
              {s.latest.map((r, i) => (
                <li key={i}>
                  <span className="ai-spend__task">{r.task}</span>
                  <span className="ai-spend__num">
                    {r.ok ? (
                      usd(r.usd)
                    ) : (
                      <span className="op-badge op-badge--bad">{r.error ?? 'Помилка'}</span>
                    )}
                  </span>
                  <span className="op-muted ai-spend__meta">
                    {kyivTime(r.at)} ·{' '}
                    {modelById(r.model).id === r.model ? modelById(r.model).label : r.model}
                    {r.ok ? ` · ${r.tokens.toLocaleString('uk-UA')} ток.` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : s ? (
        <p className="op-muted">Цього місяця ШІ ще не викликали.</p>
      ) : null}
    </div>
  )
}

const calls = (n: number) => `${n} ${pluralUk(n, ['виклик', 'виклики', 'викликів'])}`

function GroupCard({ title, rows }: { title: string; rows: Group[] }) {
  return (
    <div className="op-card">
      <h3>{title}</h3>
      <table className="ai-spend__table">
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td>{r.label}</td>
              <td className="ai-spend__num op-muted">{r.calls}×</td>
              <td className="ai-spend__num">{usd(r.usd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
