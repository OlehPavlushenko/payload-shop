// The «Google Merchant Center» page's panel (globals/GoogleMerchant): reads GET /api/globals/google-merchant/state and
// shows either the connection steps (the service account's address to add in Merchant Center with «Копіювати», the
// Merchant ID with «Перевірити й підключити») or the working state — products sent, the last push, Google's statuses
// (approved / under review / rejected) with the reasons per product, «Надіслати всі товари» and «Оновити статуси».
// Without the key on the server it says the developer sets it up (docs/google-merchant.md). Reserved boxes: the
// numbers and messages swap in place. Client component; styles ./index.scss.
'use client'

import { KYIV_TZ } from '@/lib/dates'
import React, { useCallback, useEffect, useState } from 'react'

import './index.scss'

type Status = {
  checkedAt: string
  total: number
  approved: number
  pending: number
  disapproved: number
  issues: {
    offerId: string
    title: string
    problems: { text: string; severity: string; attribute?: string }[]
  }[]
}
type State = {
  serviceEmail: string | null
  merchantId: string | null
  dataSource: string | null
  ready: boolean
  products: number
  lastPush: {
    at: string
    sent: number
    deleted: number
    failed: number
    error?: string | null
  } | null
  status: Status | null
  site: string
}

const API = '/api/globals/google-merchant'
const when = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('uk-UA', {
        timeZone: KYIV_TZ,
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'

async function call(path: string, body?: unknown) {
  const r = await fetch(`${API}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.message || 'Помилка')
  return j
}

export default function MerchantPanel() {
  const [state, setState] = useState<State | null>(null)
  const [merchantId, setMerchantId] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const apply = useCallback((s: State) => {
    setState(s)
    setMerchantId((m) => m || s.merchantId || '')
  }, [])
  const load = useCallback(async () => apply((await call('/state')) as State), [apply])
  useEffect(() => {
    call('/state')
      .then((s) => apply(s as State))
      .catch((e) => setNote({ ok: false, text: (e as Error).message }))
  }, [apply])

  const run = async (
    name: string,
    path: string,
    body: unknown,
    done: (j: Record<string, unknown>) => string,
  ) => {
    setBusy(name)
    setNote(null)
    try {
      const j = await call(path, body)
      setNote({ ok: true, text: done(j) })
      await load()
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(null)
    }
  }

  if (!state) return <div className="merchant-panel merchant-panel--loading">Завантаження…</div>
  const local = /localhost|127\.0\.0\.1/.test(state.site)

  return (
    <div className="merchant-panel">
      {!state.serviceEmail ? (
        <div className="merchant-panel__box">
          <b>Ще не налаштовано на сервері</b>
          <p>
            Для звʼязку з Google на сервері магазину потрібен ключ сервісного акаунта Google. Його
            один раз встановлює розробник (інструкція — docs/google-merchant.md), після цього тут
            зʼявляться кроки підключення.
          </p>
        </div>
      ) : (
        <div className="merchant-panel__box">
          <b>Підключення</b>
          <ol className="merchant-panel__steps">
            <li>
              У{' '}
              <a href="https://merchants.google.com/" rel="noreferrer" target="_blank">
                Merchant Center
              </a>{' '}
              → Налаштування → Доступ і сервіси → «Додати користувача»: вставте цю адресу й дайте
              доступ «Адміністратор»:
              <span className="merchant-panel__copy">
                <code>{state.serviceEmail}</code>
                <button
                  onClick={() => {
                    void navigator.clipboard.writeText(state.serviceEmail ?? '')
                    setCopied(true)
                    setTimeout(() => setCopied(false), 1500)
                  }}
                  type="button"
                >
                  {copied ? 'Скопійовано' : 'Копіювати'}
                </button>
              </span>
            </li>
            <li>
              Ідентифікатор Merchant Center (число під назвою магазину в правому верхньому куті):
              <span className="merchant-panel__copy">
                <input
                  inputMode="numeric"
                  onChange={(e) => setMerchantId(e.target.value)}
                  placeholder="Напр. 1234567890"
                  value={merchantId}
                />
                <button
                  disabled={!!busy || !merchantId.trim()}
                  onClick={() =>
                    run(
                      'connect',
                      '/connect',
                      { merchantId },
                      () =>
                        'Підключено: Google бачить магазин, товари підуть у джерело «Товари з сайту (API)».',
                    )
                  }
                  type="button"
                >
                  {busy === 'connect'
                    ? 'Перевіряємо…'
                    : state.dataSource
                      ? 'Перевірити ще раз'
                      : 'Перевірити й підключити'}
                </button>
              </span>
            </li>
          </ol>
        </div>
      )}

      {state.ready && (
        <div className="merchant-panel__box">
          <b>Товари в Google</b>
          {local && (
            <p className="merchant-panel__warn">
              Сайт зараз працює на {state.site}: Google відхилятиме товари, бо посилання не ведуть
              на підтверджений сайт магазину. Для перевірки звʼязку цього досить; на справжньому
              домені причина зникне.
            </p>
          )}
          <div className="merchant-panel__stats">
            <span>
              <em>{state.products}</em> надіслано
            </span>
            <span data-tone="ok">
              <em>{state.status?.approved ?? '—'}</em> показуються
            </span>
            <span data-tone="wait">
              <em>{state.status?.pending ?? '—'}</em> на перевірці
            </span>
            <span data-tone="bad">
              <em>{state.status?.disapproved ?? '—'}</em> відхилено
            </span>
          </div>
          <p className="merchant-panel__meta">
            Остання відправка: {when(state.lastPush?.at)}
            {state.lastPush
              ? ` · ${state.lastPush.sent} надіслано, ${state.lastPush.deleted} прибрано${state.lastPush.failed ? `, ${state.lastPush.failed} з помилкою` : ''}`
              : ''}{' '}
            · статуси: {when(state.status?.checkedAt)}. Зміни товарів надходять самі за кілька
            секунд, повна звірка — щоночі.
          </p>
          {state.lastPush?.error && (
            <p className="merchant-panel__warn">Остання помилка: {state.lastPush.error}</p>
          )}
          <div className="merchant-panel__actions">
            <button
              disabled={!!busy}
              onClick={() =>
                run(
                  'push',
                  '/push',
                  {},
                  (j) =>
                    `Надіслано ${j.sent}, прибрано ${j.deleted}${j.failed ? `, з помилкою ${j.failed}` : ''}. Google обробляє товари кілька хвилин.`,
                )
              }
              type="button"
            >
              {busy === 'push' ? 'Надсилаємо…' : 'Надіслати всі товари'}
            </button>
            <button
              disabled={!!busy}
              onClick={() => run('refresh', '/refresh', {}, () => 'Статуси оновлено.')}
              type="button"
            >
              {busy === 'refresh' ? 'Питаємо Google…' : 'Оновити статуси'}
            </button>
          </div>
          {state.status?.issues.length ? (
            <details className="merchant-panel__issues">
              <summary>Чому відхилено ({state.status.issues.length})</summary>
              <ul>
                {state.status.issues.map((i) => (
                  <li key={i.offerId}>
                    <b>{i.title || i.offerId}</b>
                    {i.problems.map((p, n) => (
                      <span key={n}>
                        {p.text}
                        {p.attribute ? ` (${p.attribute})` : ''}
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      )}
      <p className={`merchant-panel__note${note ? (note.ok ? ' is-ok' : ' is-bad') : ''}`}>
        {note?.text ?? ''}
      </p>
    </div>
  )
}
