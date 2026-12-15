// «Сповіщення менеджерам» in the admin (a UI field of the CheckoutSettings global's notify group): the connected
// Telegram chats with «Відключити», «Підключити Telegram» (opens the bot link; the page asks every 3 s until the
// manager presses Start) and «Надіслати тестове». Without the bot token it says how to set the bot up.
// MyTelegram is the same block for a staff member's own profile (a UI field of Users, own account only): only
// their chats, «/notify/mine…». Talks to /api/globals/checkout-settings/notify… (globals/notifyEndpoints). Uses
// @payloadcms/ui toast and the shared admin controls (ui/controls.scss). ManagerEmails (below): the managers e-mail list.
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

  const load = useCallback(
    () =>
      call(base)
        .then(setS)
        .catch((e) => toast.error(e.message)),
    [base],
  )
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
  if (!s)
    return (
      <p className="op-muted" style={{ minHeight: 86, marginBottom: 16 }}>
        Завантаження…
      </p>
    )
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
              <button
                className="op-mini"
                onClick={() => call(`${base}/unlink`, { id: c.id }).then(load)}
                type="button"
              >
                відключити
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="op-row">
        <button
          className="op-btn op-btn--primary"
          disabled={waiting}
          onClick={connect}
          type="button"
        >
          {waiting
            ? 'Чекаємо, поки натиснете Start у Telegram…'
            : mine && s.chats.length
              ? 'Підключити ще один'
              : 'Підключити Telegram'}
        </button>
        {s.chats.length > 0 && (
          <button
            className="op-btn"
            onClick={() => call(`${base}/test`, {}).then(() => toast.success('Надіслано'))}
            type="button"
          >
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

type EmailsState = {
  list: { email: string; name: string | null }[]
  pending: { email: string; at: string }[]
  staff: { email: string; name: string }[]
  smtp: boolean
}

/** «Email менеджерів» (a UI field after the hidden notify.emails): the confirmed addresses with «Тестовий лист» /
 *  «Прибрати», the ones waiting for their confirmation letter, the staff accounts to add in one click and a box for
 *  any other address (it gets «Підтвердіть адресу» first). /api/globals/checkout-settings/notify/emails… */
export const ManagerEmails: React.FC = () => {
  const [s, setS] = useState<EmailsState | null>(null)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(
    () =>
      call('/emails')
        .then(setS)
        .catch((e) => toast.error(e.message)),
    [],
  )
  useEffect(() => {
    void load()
  }, [load])

  const run = async (
    path: string,
    value: string,
    done?: (d: { added?: boolean; pending?: boolean }) => void,
  ) => {
    setBusy(true)
    try {
      const d = await call(path, { email: value })
      done?.(d)
      await load()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const add = (value: string) =>
    run('/emails/add', value, (d) => {
      setEmail('')
      toast.success(d.pending ? `Лист підтвердження надіслано на ${value}` : `Додано: ${value}`)
    })

  return (
    <div
      className="field-type manager-emails"
      style={{ display: 'grid', gap: 10, marginBottom: 'var(--spacing-field)' }}
    >
      <FieldLabel label="Листи про нові замовлення на пошту" />
      <p className="op-muted" style={{ margin: 0 }}>
        Кому приходить лист про кожне нове замовлення (товари, сума, покупець). Порожньо — лише
        Telegram. Чужа адреса спершу отримує лист «Підтвердіть адресу» — так листи з даними покупців
        не підуть не туди через описку.
      </p>
      {!s ? (
        <p className="op-muted" style={{ minHeight: 72, margin: 0 }}>
          Завантаження…
        </p>
      ) : (
        <>
          {(s.list.length > 0 || s.pending.length > 0) && (
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
              {s.list.map((x) => (
                <li className="op-row" key={x.email}>
                  <span className="op-badge op-badge--good">отримує</span>
                  <span className="op-strong">{x.email}</span>
                  {x.name && <span className="op-muted">{x.name}</span>}
                  <button
                    className="op-mini"
                    disabled={busy}
                    onClick={() =>
                      run('/emails/test', x.email, () => toast.success('Тестовий лист надіслано'))
                    }
                    type="button"
                  >
                    тестовий лист
                  </button>
                  <button
                    className="op-mini"
                    disabled={busy}
                    onClick={() => run('/emails/remove', x.email)}
                    type="button"
                  >
                    прибрати
                  </button>
                </li>
              ))}
              {s.pending.map((x) => (
                <li className="op-row" key={x.email}>
                  <span className="op-badge op-badge--warn">чекає підтвердження</span>
                  <span className="op-strong">{x.email}</span>
                  <button
                    className="op-mini"
                    disabled={busy}
                    onClick={() => add(x.email)}
                    type="button"
                  >
                    надіслати лист ще раз
                  </button>
                  <button
                    className="op-mini"
                    disabled={busy}
                    onClick={() => run('/emails/remove', x.email)}
                    type="button"
                  >
                    прибрати
                  </button>
                </li>
              ))}
            </ul>
          )}
          {s.staff.length > 0 && (
            <div className="op-row">
              <span className="op-muted">Власник і менеджери:</span>
              {s.staff.map((u) => (
                <button
                  className="op-btn"
                  disabled={busy}
                  key={u.email}
                  onClick={() => add(u.email)}
                  title="Додати без підтвердження: це адреса входу в адмінку"
                  type="button"
                >
                  + {u.name ? `${u.name} · ` : ''}
                  {u.email}
                </button>
              ))}
            </div>
          )}
          {/* Not a <form>: this block lives inside the settings form (Enter adds instead of saving the page) */}
          <div className="op-row">
            <input
              aria-label="Нова адреса"
              autoComplete="off"
              className="op-input"
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                if (email.trim() && !busy) void add(email.trim())
              }}
              placeholder="інша адреса, напр. sklad@example.com"
              style={{ minWidth: 340 }}
              type="email"
              value={email}
            />
            <button
              className="op-btn op-btn--primary"
              disabled={busy || !email.trim()}
              onClick={() => add(email.trim())}
              type="button"
            >
              Додати
            </button>
          </div>
          {!s.smtp && (
            <p className="op-note op-note--warn" style={{ margin: 0 }}>
              Пошта магазину (SMTP) ще не налаштована: листи йдуть у тестову скриньку й не доходять
              до людей. Налаштовує розробник.
            </p>
          )}
        </>
      )}
    </div>
  )
}
