// «Сповіщення менеджерам» in the admin (a UI field of the CheckoutSettings global's notify group): the connected
// Telegram chats with «Відключити», «Підключити Telegram» (opens the bot link; the page asks every 3 s until the
// manager presses Start) and «Надіслати тестове». Without the bot token it says how to set the bot up.
// MyTelegram is the same block for a staff member's own profile (a UI field of Users, own account only): only
// their chats, «/notify/mine…». Talks to /api/globals/checkout-settings/notify… (globals/notifyEndpoints). Uses
// @payloadcms/ui toast and the shared admin controls (ui/controls.scss).
'use client'

import { FieldLabel, toast } from '@payloadcms/ui'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import '../ui/controls.scss'

type State = { bot: string | null; hasToken: boolean; chats: { id: number; name: string }[] }
const API = '/api/globals/checkout-settings/notify'
const call = async (path: string, data?: object) => {
  const r = await fetch(API + path.replace(/^mine/, '/mine'), {
    method: data ? 'POST' : 'GET',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...(data ? { body: JSON.stringify(data) } : {}),
  })
  const d = await r.json()
  if (!d.ok) throw new Error(d.message)
  return d
}

export const NotifySettings: React.FC<{ mine?: boolean }> = ({ mine = false }) => {
  const base = mine ? 'mine' : ''
  const [s, setS] = useState<State | null>(null)
  const [waiting, setWaiting] = useState(false)
  const timer = useRef<number | null>(null)

  const load = useCallback(() => call(base).then(setS).catch((e) => toast.error(e.message)), [base])
  useEffect(() => {
    void load()
    return () => {
      if (timer.current) window.clearInterval(timer.current)
    }
  }, [load])

  async function connect() {
    try {
      const { url, code } = await call(`${base}/link`, {})
      window.open(url, '_blank', 'noopener')
      setWaiting(true)
      let tries = 0
      timer.current = window.setInterval(async () => {
        tries++
        const { chat } = await call(`${base}/check`, { code }).catch(() => ({ chat: null }))
        if (chat || tries > 60) {
          if (timer.current) window.clearInterval(timer.current)
          setWaiting(false)
          if (chat) {
            toast.success(`Підключено: ${chat.name}`)
            void load()
          }
        }
      }, 3000)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  // While loading, keep about the size of the loaded block (bot line + button), so the form below stays put
  if (!s) return <p className="op-muted" style={{ minHeight: 86, marginBottom: 16 }}>Завантаження…</p>
  if (!s.hasToken) {
    return (
      <p className="op-note" style={{ marginBottom: 16 }}>
        {mine
          ? 'Telegram-бот магазину ще не налаштований — попросіть власника.'
          : 'Telegram-бот ще не налаштований. Створіть бота в @BotFather і передайте його токен розробнику — після цього тут з’явиться кнопка «Підключити Telegram».'}
      </p>
    )
  }
  return (
    <div style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
      <p className="op-muted">
        {mine
          ? s.chats.length
            ? `Сповіщення магазину приходять вам у Telegram (бот @${s.bot}).`
            : `Нові замовлення, «Передзвоніть мені», невдалі оплати й чати — одразу у ваш Telegram (бот @${s.bot}).`
          : `Бот @${s.bot}: кожен менеджер може підключити свій Telegram сам — у «Мій профіль».`}
      </p>
      {s.chats.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {s.chats.map((c) => (
            <li key={c.id}>
              {c.name}{' '}
              <button className="op-mini" onClick={() => call(`${base}/unlink`, { id: c.id }).then(load)} type="button">
                відключити
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="op-row">
        <button className="op-btn op-btn--primary" disabled={waiting} onClick={connect} type="button">
          {waiting ? 'Чекаємо, поки натиснете Start у Telegram…' : mine && s.chats.length ? 'Підключити ще один' : 'Підключити Telegram'}
        </button>
        {s.chats.length > 0 && (
          <button className="op-btn" onClick={() => call(`${base}/test`, {}).then(() => toast.success('Надіслано'))} type="button">
            Надіслати тестове
          </button>
        )}
      </p>
    </div>
  )
}

/** The profile's «Мій Telegram» (Users UI field). */
export const MyTelegram: React.FC = () => (
  <div className="field-type" style={{ marginBottom: 'var(--spacing-field)' }}>
    <FieldLabel label="Сповіщення в Telegram" />
    <NotifySettings mine />
  </div>
)
