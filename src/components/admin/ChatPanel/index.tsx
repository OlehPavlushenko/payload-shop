// The conversation on a «Чати» thread page (a ui field on collections/ChatThreads): who wrote (name, phone or
// e-mail with a link to «Покупці» by that contact, the page and product, the cart then), the messages as bubbles,
// a reply box (Enter sends; the answer reaches the visitor's window and is mirrored to the managers' Telegram) and
// «Закрити / Відновити розмову». Opening the thread marks it answered-seen. Reloads every 8 s. Client component
// on Payload's useDocumentInfo and toast; POST /api/chat-threads/:id/manage.
'use client'

import { toast, useDocumentInfo } from '@payloadcms/ui'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import '../OrderPanel/index.scss'
import './index.scss'

type Msg = { from: 'buyer' | 'manager' | 'system'; text: string; at: string; by?: string | null }
type Thread = { name: string; contact: string; status: 'open' | 'closed'; page?: string | null; productTitle?: string | null; cart?: string | null; messages?: Msg[]; needsReply?: boolean }

const when = (s: string) => new Date(s).toLocaleString('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const ChatPanel: React.FC = () => {
  const { id } = useDocumentInfo()
  const [t, setT] = useState<Thread | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef<HTMLDivElement>(null)

  // The thread is stored when the answer arrives (a callback, so an effect may start the load)
  const load = useCallback((): Promise<void> => {
    if (!id) return Promise.resolve()
    return fetch(`/api/chat-threads/${id}?depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? (r.json() as Promise<Thread>) : null))
      .then((thread) => {
        if (thread) setT(thread)
      })
  }, [id])

  const act = useCallback(
    async (body: object) => {
      const r = await fetch(`/api/chat-threads/${id}/manage`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const d = await r.json().catch(() => ({}))
      if (!d.ok) toast.error(d.message || 'Не вдалося')
      return !!d.ok
    },
    [id],
  )

  useEffect(() => {
    if (!id) return
    void load().then(() => act({ action: 'seen' }))
    const tick = window.setInterval(() => document.visibilityState === 'visible' && void load(), 8000)
    return () => window.clearInterval(tick)
  }, [id, load, act])

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [t?.messages?.length])

  if (!id) return null
  if (!t) return <div className="chat-panel chat-panel--loading" />

  const phone = t.contact.startsWith('+') ? t.contact : null
  async function reply() {
    if (!text.trim() || busy) return
    setBusy(true)
    if (await act({ action: 'reply', text })) {
      setText('')
      await load()
    }
    setBusy(false)
  }

  return (
    <div className="chat-panel">
      <header className="chat-panel__head">
        <div>
          <h2>{t.name}</h2>
          <p>
            {phone ? <a href={`tel:${phone}`}>{phone}</a> : <a href={`mailto:${t.contact}`}>{t.contact}</a>}
            {' · '}
            <a href={`/admin/customers?q=${encodeURIComponent(phone ? phone.slice(-9) : t.contact)}`}>знайти серед покупців</a>
          </p>
          {(t.page || t.productTitle) && (
            <p className="chat-panel__meta">
              {t.productTitle ? `Товар: ${t.productTitle}` : ''}
              {t.page ? (
                <>
                  {t.productTitle ? ' · ' : ''}
                  <a href={t.page} rel="noreferrer" target="_blank">
                    сторінка
                  </a>
                </>
              ) : null}
            </p>
          )}
          {t.cart && <p className="chat-panel__meta">Кошик: {t.cart}</p>}
        </div>
        <button className="op-btn op-btn--ghost" onClick={async () => (await act({ action: t.status === 'open' ? 'close' : 'reopen' })) && load()} type="button">
          {t.status === 'open' ? 'Закрити розмову' : 'Відновити розмову'}
        </button>
      </header>
      <div className="chat-panel__list" ref={list}>
        {(t.messages ?? []).map((m, i) =>
          m.from === 'system' ? (
            <p className="chat-panel__sys" key={i}>
              {m.text}
            </p>
          ) : (
            <div className={`chat-panel__msg chat-panel__msg--${m.from}`} key={i}>
              <span className="chat-panel__by">
                {m.from === 'buyer' ? t.name : m.by || 'Менеджер'} · {when(m.at)}
              </span>
              <p>{m.text}</p>
            </div>
          ),
        )}
      </div>
      <div className="chat-panel__reply">
        <textarea
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void reply()
            }
          }}
          placeholder="Відповідь покупцю… (Enter — надіслати, Shift+Enter — новий рядок)"
          rows={2}
          value={text}
        />
        <button className="op-btn op-btn--primary" disabled={busy || !text.trim()} onClick={() => void reply()} type="button">
          Надіслати
        </button>
      </div>
      <p className="chat-panel__hint">Відповісти можна й у Telegram — реплаєм на повідомлення бота про цей чат.</p>
    </div>
  )
}
