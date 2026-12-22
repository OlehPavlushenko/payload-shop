// The «Реклама й конверсії» page's panel (globals/AdTracking): reads GET /api/globals/ad-tracking/state and shows
// a card per account — Google Analytics 4, Google Ads, Meta, TikTok — whether it works in the browser only or from the
// server too, how many purchases the server sent and the last error; the server GTM address; «Перевірити» sends a
// test purchase (POST /test: Meta's and TikTok's test events, GA4's validation server) and shows the answers in a reserved
// line. Client component; styles ./index.scss.
'use client'

import { KYIV_TZ } from '@/lib/dates'
import React, { useEffect, useState } from 'react'

import './index.scss'

type Stat = { sent: number; failed: number; lastAt?: string; lastError?: string | null }
type State = {
  on: boolean
  ga4: Stat & { ready: boolean; browser: boolean; wrongId: boolean }
  meta: Stat & { ready: boolean; browser: boolean; wrongId: boolean; test: boolean }
  tiktok: Stat & { ready: boolean; browser: boolean; wrongId: boolean; test: boolean }
  googleAds: { ready: boolean; wrongId: boolean }
  serverGtm: string | null
  outboundOff: boolean
}

const API = '/api/globals/ad-tracking'
const when = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString('uk-UA', {
        timeZone: KYIV_TZ,
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

function Card({
  title,
  tone,
  children,
}: {
  title: string
  tone: 'ok' | 'half' | 'bad' | 'off'
  children: React.ReactNode
}) {
  return (
    <div className="ad-panel__card" data-tone={tone}>
      <b>
        <i aria-hidden />
        {title}
      </b>
      {children}
    </div>
  )
}

const notConnected = (wrongId: boolean) =>
  wrongId ? 'Ідентифікатор не схожий на справжній — перевірте його нижче.' : 'Не підключено.'

function served(s: Stat) {
  if (!s.sent && !s.failed) return <p>З сервера ще нічого не надсилалось.</p>
  return (
    <>
      <p>
        Покупок із сервера: <strong>{s.sent}</strong>
        {s.failed ? `, помилок: ${s.failed}` : ''}
        {s.lastAt ? ` · остання ${when(s.lastAt)}` : ''}
      </p>
      {s.lastError && s.failed > 0 && (
        <p className="ad-panel__err">Остання помилка: {s.lastError}</p>
      )}
    </>
  )
}

export function AdTrackingPanel() {
  const [state, setState] = useState<State | null>(null)
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<string[]>([])

  useEffect(() => {
    fetch(`${API}/state`, { credentials: 'include' })
      .then((r) => r.json())
      .then((s: State) => setState(s))
      .catch(() => setAnswer(['Не вдалося прочитати стан.']))
  }, [])

  const test = async () => {
    setBusy(true)
    setAnswer([])
    try {
      const r = await fetch(`${API}/test`, { method: 'POST', credentials: 'include' })
      const j = (await r.json()) as { results?: Record<string, string>; message?: string }
      const res = j.results ?? {}
      setAnswer(
        res.blocked
          ? [res.blocked]
          : [
              `Meta: ${res.meta ?? '—'}`,
              `TikTok: ${res.tiktok ?? '—'}`,
              `Google Analytics: ${res.ga4 ?? '—'}`,
            ],
      )
    } catch {
      setAnswer(['Не вдалося надіслати перевірку.'])
    } finally {
      setBusy(false)
    }
  }

  if (!state) return <div className="ad-panel ad-panel--loading">Завантаження…</div>
  const tone = (ready: boolean, browser: boolean, s?: Stat): 'ok' | 'half' | 'bad' | 'off' =>
    s && s.failed > 0 && s.lastError && (!s.lastAt || s.failed >= s.sent)
      ? 'bad'
      : ready
        ? 'ok'
        : browser
          ? 'half'
          : 'off'

  return (
    <div className="ad-panel">
      <p className="ad-panel__intro">
        Пікселі вмикаються лише для відвідувачів, які погодились на cookies («Аналітика» — Google
        Analytics, «Маркетинг» — Google Ads, Meta і TikTok). Покупку магазин ще й сам надсилає зі
        свого сервера, тож рекламні кабінети бачать продажі навіть тоді, коли блокувальник реклами
        чи iOS не дали пікселю спрацювати. Дублів не буде: кабінети зводять подію з браузера й
        сервера за номером замовлення.
      </p>
      <div className="ad-panel__cards">
        <Card title="Google Analytics 4" tone={tone(state.ga4.ready, state.ga4.browser, state.ga4)}>
          <p>
            {state.ga4.ready
              ? 'Сайт + покупки з сервера.'
              : state.ga4.browser
                ? 'Лише на сайті — додайте секрет, щоб покупки йшли й із сервера.'
                : notConnected(state.ga4.wrongId)}
          </p>
          {state.ga4.browser && served(state.ga4)}
        </Card>
        <Card title="Google Ads" tone={state.googleAds.ready ? 'ok' : 'off'}>
          <p>
            {state.googleAds.ready
              ? 'Конверсія «Покупка» з розширеними конверсіями (e-mail і телефон покупця, Google шифрує їх сам).'
              : notConnected(state.googleAds.wrongId)}
          </p>
        </Card>
        <Card
          title="Meta (Facebook, Instagram)"
          tone={tone(state.meta.ready, state.meta.browser, state.meta)}
        >
          <p>
            {state.meta.ready
              ? 'Піксель + Conversions API.'
              : state.meta.browser
                ? 'Лише піксель — додайте маркер Conversions API.'
                : notConnected(state.meta.wrongId)}
          </p>
          {state.meta.test && (
            <p className="ad-panel__err">
              Увімкнено код тестових подій — покупки йдуть як тестові.
            </p>
          )}
          {state.meta.browser && served(state.meta)}
        </Card>
        <Card title="TikTok" tone={tone(state.tiktok.ready, state.tiktok.browser, state.tiktok)}>
          <p>
            {state.tiktok.ready
              ? 'Піксель + Events API.'
              : state.tiktok.browser
                ? 'Лише піксель — додайте маркер Events API.'
                : notConnected(state.tiktok.wrongId)}
          </p>
          {state.tiktok.test && (
            <p className="ad-panel__err">
              Увімкнено код тестових подій — покупки йдуть як тестові.
            </p>
          )}
          {state.tiktok.browser && served(state.tiktok)}
        </Card>
      </div>
      <p className="ad-panel__intro">
        Серверний GTM:{' '}
        {state.serverGtm ? (
          <strong>{state.serverGtm}</strong>
        ) : (
          'не підключено (теги завантажуються з Google напряму).'
        )}
        {!state.on && ' Додаток «Реклама й конверсії» вимкнено в «Налаштування → Додатки».'}
      </p>
      <div className="ad-panel__actions">
        <button
          disabled={busy || (!state.ga4.ready && !state.meta.ready && !state.tiktok.ready)}
          onClick={test}
          type="button"
        >
          {busy ? 'Перевіряємо…' : 'Перевірити підключення'}
        </button>
      </div>
      <ul aria-live="polite" className="ad-panel__answer">
        {answer.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
    </div>
  )
}
