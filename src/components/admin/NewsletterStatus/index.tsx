// «Розсилка (SendPulse)» in the Promo global (a UI field): whether SendPulse is connected, the address book and how
// many contacts it holds, «Надіслати всіх підписників» (those not yet there) and a link to write a campaign in
// SendPulse. Without the keys it says where to get them. Talks to /api/subscribers/newsletter(/sync)
// (collections/Subscribers). Uses @payloadcms/ui toast and the shared admin controls (ui/controls.scss).
'use client'

import { toast } from '@payloadcms/ui'
import React, { useCallback, useEffect, useState } from 'react'

import '../ui/controls.scss'

type State = { configured: boolean; ok?: boolean; error?: string; name?: string; total?: number; active?: number }

export const NewsletterStatus: React.FC = () => {
  const [s, setS] = useState<State | null>(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => {
    fetch('/api/subscribers/newsletter', { credentials: 'include' })
      .then((r) => r.json())
      .then(setS)
      .catch(() => setS({ configured: true, ok: false, error: 'Немає зв’язку із сервером' }))
  }, [])
  useEffect(load, [load])

  async function sync() {
    setBusy(true)
    try {
      const d = await (await fetch('/api/subscribers/newsletter/sync', { method: 'POST', credentials: 'include' })).json()
      if (!d.ok) throw new Error(d.message)
      toast.success(d.sent ? `Надіслано в SendPulse: ${d.sent}` : 'Усі підписники вже в SendPulse')
      load()
    } catch (e) {
      toast.error((e as Error).message || 'Не вдалося')
    } finally {
      setBusy(false)
    }
  }

  if (!s) return <p className="op-muted">Перевіряємо SendPulse…</p>
  if (!s.configured) {
    return (
      <p className="op-note" style={{ marginBottom: 16 }}>
        SendPulse ще не підключено. У SendPulse відкрийте «Налаштування акаунта → API», увімкніть REST API й додайте
        ID та Secret у змінні сервера SENDPULSE_CLIENT_ID і SENDPULSE_CLIENT_SECRET. Підписники вже збираються — вони
        потраплять у SendPulse кнопкою «Надіслати всіх», щойно ключі з’являться.
      </p>
    )
  }
  return (
    <div style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
      {s.ok ? (
        <p className="op-row">
          <span className="op-badge op-badge--good">Підключено</span>
          Книга «{s.name}»: {s.active ?? 0} активних із {s.total ?? 0}
        </p>
      ) : (
        <p className="op-note">SendPulse відповів помилкою: {s.error}</p>
      )}
      <p className="op-row">
        <button className="op-btn op-btn--primary" disabled={busy} onClick={sync} type="button">
          {busy ? 'Надсилаємо…' : 'Надіслати всіх підписників'}
        </button>
        <a className="op-btn" href="https://login.sendpulse.com/emailservice/campaigns/" rel="noreferrer" target="_blank">
          Створити розсилку в SendPulse
        </a>
      </p>
    </div>
  )
}
