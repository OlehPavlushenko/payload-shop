// The «SMS покупцям» panel (CheckoutSettings → Сповіщення): is the chosen service's key on the server, its balance,
// a test SMS to a typed phone, and the last messages from the «Журнал SMS» (sent or why not). Reads GET
// /api/globals/checkout-settings/sms (and whether Viber goes first), sends POST …/sms/test. The answer line keeps its height. Client component;
// styles ./index.scss.
'use client'

import { KYIV_TZ } from '@/lib/dates'
import Link from 'next/link'
import { useAuth } from '@payloadcms/ui'
import React, { useCallback, useEffect, useState } from 'react'

import { can } from '@/access/roles'

import './index.scss'

type Row = {
  id: number
  createdAt: string
  phone: string
  event: string
  orderNumber?: number | null
  status: string
  parts?: number | null
  error?: string | null
}
type State = {
  provider: 'turbosms' | 'sendpulse'
  keySet: boolean
  balance: string | null
  last: Row[]
  viber: { sender: string; only: boolean } | null
}

const API = '/api/globals/checkout-settings/sms'
const EVENT: Record<string, string> = {
  placed: 'прийнято',
  shipped: 'відправлено',
  cancelled: 'скасовано',
  reorder: 'курс закінчується',
  review: 'відгук',
  subscription: 'підписка',
  test: 'тест',
}
const NAME = { turbosms: 'TurboSMS', sendpulse: 'SendPulse' }
const KEY = {
  turbosms: 'TURBOSMS_TOKEN',
  sendpulse: 'SENDPULSE_CLIENT_ID / SENDPULSE_CLIENT_SECRET',
}
const when = (iso: string) =>
  new Date(iso).toLocaleString('uk-UA', {
    timeZone: KYIV_TZ,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

export default function SmsPanel() {
  // The server key names are for the developer; the owner reads «напишіть розробнику» (admin pass 2026-12-14)
  const { user } = useAuth()
  const dev = can(user as never, 'develop')
  const [state, setState] = useState<State | null>(null)
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  const read = useCallback(() => fetch(API, { credentials: 'include' }).then((r) => r.json()), [])
  useEffect(() => {
    read()
      .then((j) => (j.ok ? setState(j as State) : setNote({ ok: false, text: j.message })))
      .catch(() => setNote({ ok: false, text: 'Не вдалося прочитати стан SMS' }))
  }, [read])

  const test = async () => {
    setBusy(true)
    setNote(null)
    try {
      const r = await fetch(`${API}/test`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      })
      const j = await r.json()
      setNote(
        j.ok
          ? { ok: true, text: 'Надіслано. SMS приходить за кілька секунд.' }
          : { ok: false, text: j.message || 'Не надіслано' },
      )
      const s = await read()
      if (s.ok) setState(s as State)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sms-panel">
      <div className="sms-panel__status">
        {state ? (
          state.keySet ? (
            <span data-tone="ok">
              {NAME[state.provider]} підключено{state.balance ? ` · баланс ${state.balance}` : ''}
              {state.viber &&
                ` · спершу Viber «${state.viber.sender}»${state.viber.only ? ' (без SMS)' : ', не доставлено — SMS'}`}
            </span>
          ) : (
            <span data-tone="warn">
              {dev
                ? `Ключ ${NAME[state.provider]} ще не встановлено на сервері (${KEY[state.provider]} у .env). `
                : `${NAME[state.provider]} ще не підключено — напишіть розробнику. `}
              Без цього SMS не надсилаються, а записуються в журнал із причиною.
            </span>
          )
        ) : (
          <span>Завантаження…</span>
        )}
      </div>
      <div className="sms-panel__test">
        <input
          inputMode="tel"
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Ваш телефон для тесту"
          value={phone}
        />
        <button
          disabled={busy || phone.replace(/\D/g, '').length < 10}
          onClick={test}
          type="button"
        >
          {busy ? 'Надсилаємо…' : 'Надіслати тестове SMS'}
        </button>
        <small>Спершу збережіть налаштування (сервіс і імʼя відправника).</small>
      </div>
      <p className={`sms-panel__note${note ? (note.ok ? ' is-ok' : ' is-bad') : ''}`}>
        {note?.text ?? ''}
      </p>
      {state?.last.length ? (
        <details className="sms-panel__log">
          <summary>Останні SMS ({state.last.length})</summary>
          <ul>
            {state.last.map((r) => (
              <li key={r.id}>
                <span>{when(r.createdAt)}</span>
                <span>{r.phone}</span>
                <span>
                  {EVENT[r.event] ?? r.event}
                  {r.orderNumber ? ` №${r.orderNumber}` : ''}
                </span>
                <span data-tone={r.status === 'sent' ? 'ok' : 'bad'}>
                  {r.status === 'sent'
                    ? `надіслано${r.parts && r.parts > 1 ? ` (${r.parts} SMS)` : ''}`
                    : r.error || 'не надіслано'}
                </span>
              </li>
            ))}
          </ul>
          <Link href="/admin/collections/sms-log">Увесь журнал SMS →</Link>
        </details>
      ) : null}
    </div>
  )
}
