// The sign-in form of the admin: e-mail and password, then (only when the account has the second step) the code from the
// app or a spare one, in the same place. Posts to Payload's /api/users/login; the answer `secondStep` means «the
// password is right, now the code». A full page load after it, so the admin starts with the new cookie.
'use client'

import React, { useState } from 'react'

import '../ui/controls.scss'
import './index.scss'

type Answer = { errors?: { message?: string; data?: { secondStep?: boolean } }[] }

export const StaffLoginForm: React.FC<{ to: string }> = ({ to }) => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [asks, setAsks] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/users/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, ...(asks ? { code } : {}) }),
      })
      // Stays «busy» until the admin opens
      if (r.ok) return window.location.assign(to)
      const err = ((await r.json().catch(() => null)) as Answer | null)?.errors?.[0]
      if (err?.data?.secondStep && !asks) setAsks(true)
      else {
        setError(err?.message || 'Не вдалося увійти. Спробуйте ще раз.')
        if (asks) setCode('')
      }
    } catch {
      setError('Немає звʼязку із сайтом. Перевірте інтернет.')
    }
    setBusy(false)
  }

  return (
    <form className="staff-login" onSubmit={send}>
      {asks ? (
        <>
          <p className="staff-login__hint">
            Відкрийте застосунок з кодами на телефоні й введіть шість цифр для цього магазину.
          </p>
          <label htmlFor="field-code">Код із застосунку</label>
          <input
            autoComplete="one-time-code"
            autoFocus
            className="op-input staff-login__code"
            id="field-code"
            inputMode="text"
            maxLength={20}
            name="code"
            onChange={(e) => setCode(e.target.value)}
            required
            value={code}
          />
          <p className="op-muted">Телефону немає поруч? Введіть один із запасних кодів.</p>
        </>
      ) : (
        <>
          <label htmlFor="field-email">Електронна пошта</label>
          <input
            autoComplete="username"
            autoFocus
            className="op-input"
            id="field-email"
            name="email"
            onChange={(e) => setEmail(e.target.value)}
            required
            type="email"
            value={email}
          />
          <label htmlFor="field-password">Пароль</label>
          <input
            autoComplete="current-password"
            className="op-input"
            id="field-password"
            name="password"
            onChange={(e) => setPassword(e.target.value)}
            required
            type="password"
            value={password}
          />
        </>
      )}
      <p aria-live="polite" className="staff-login__error" role="alert">
        {error}
      </p>
      <button className="op-btn op-btn--primary op-btn--lg" disabled={busy} type="submit">
        {busy ? 'Входимо…' : asks ? 'Підтвердити' : 'Увійти'}
      </button>
      {asks ? (
        <button
          className="staff-login__link"
          onClick={() => {
            setAsks(false)
            setCode('')
            setError('')
          }}
          type="button"
        >
          Увійти в інший акаунт
        </button>
      ) : (
        // eslint-disable-next-line @next/next/no-html-link-for-pages -- a page of Payload's admin, not of this app
        <a className="staff-login__link" href="/admin/forgot">
          Забули пароль?
        </a>
      )}
    </form>
  )
}
