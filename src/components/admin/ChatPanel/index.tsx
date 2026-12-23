// The conversation on a «Чати» thread page (a ui field on collections/ChatThreads): who wrote (name, phone or
// e-mail with a link to «Покупці» by that contact, the page and product, the cart then), the messages as bubbles,
// a reply box (Enter sends; the answer reaches the visitor's window and is mirrored to the managers' Telegram) and
// «Закрити / Відновити розмову». Opening the thread marks it answered-seen. Reloads every 8 s. The assistant's
// answers show the buyer's 👍 / 👎; every answer (a manager's or the assistant's) has «У базу знань»: the buyer's
// question before it and the answer, editable, → POST /api/chat-knowledge (the assistant's «База знань»,
// /admin/assistant). Client component on Payload's useDocumentInfo and toast; POST /api/chat-threads/:id/manage.
'use client'

import { toast, useDocumentInfo } from '@payloadcms/ui'
import Link from 'next/link'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import '../ui/controls.scss'
import './index.scss'
import { kyivTime } from '@/lib/admin/format'

type Msg = {
  from: 'buyer' | 'manager' | 'system'
  text: string
  at: string
  by?: string | null
  rating?: 'up' | 'down' | null
}
type Thread = {
  name: string
  contact: string
  status: 'open' | 'closed'
  page?: string | null
  productTitle?: string | null
  cart?: string | null
  messages?: Msg[]
  needsReply?: boolean
}

const when = (s: string) => kyivTime(s)

export const ChatPanel: React.FC = () => {
  const { id } = useDocumentInfo()
  const [t, setT] = useState<Thread | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  // «У базу знань» open under the answer with this index
  const [kb, setKb] = useState<{ i: number; question: string; answer: string } | null>(null)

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
    async (body: object, quiet = false) => {
      const r = await fetch(`/api/chat-threads/${id}/manage`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const d = await r.json().catch(() => ({}))
      if (!d.ok && !(quiet && r.status === 403)) toast.error(d.message || 'Не вдалося')
      return !!d.ok
    },
    [id],
  )

  useEffect(() => {
    if (!id) return
    // Marking it read is the page's own doing: a refusal (the guest copy) needs no message, a failure does
    void load().then(() => act({ action: 'seen' }, true))
    const tick = window.setInterval(
      () => document.visibilityState === 'visible' && void load(),
      8000,
    )
    return () => window.clearInterval(tick)
  }, [id, load, act])

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [t?.messages?.length])

  if (!id) return null
  if (!t) return <div className="chat-panel chat-panel--loading" />

  const phone = t.contact.startsWith('+') ? t.contact : null
  const msgs = t.messages ?? []
  const openKb = (i: number) =>
    setKb({
      i,
      answer: msgs[i].text,
      question: [...msgs.slice(0, i)].reverse().find((m) => m.from === 'buyer')?.text ?? '',
    })
  async function saveKb() {
    if (!kb || kb.question.trim().length < 3 || kb.answer.trim().length < 3)
      return toast.error('Потрібні питання й відповідь')
    const r = await fetch('/api/chat-knowledge', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: kb.question.trim(),
        answer: kb.answer.trim(),
        source: 'chat',
        active: true,
      }),
    }).catch(() => null)
    if (!r?.ok) return toast.error('Не вдалося зберегти')
    toast.success('Додано в базу знань помічника')
    setKb(null)
  }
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
            {phone ? (
              <a href={`tel:${phone}`}>{phone}</a>
            ) : (
              <a href={`mailto:${t.contact}`}>{t.contact}</a>
            )}
            {' · '}
            <a
              href={`/admin/customers?q=${encodeURIComponent(phone ? phone.slice(-9) : t.contact)}`}
            >
              знайти серед покупців
            </a>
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
        <button
          className="op-btn op-btn--ghost"
          onClick={async () =>
            (await act({ action: t.status === 'open' ? 'close' : 'reopen' })) && load()
          }
          type="button"
        >
          {t.status === 'open' ? 'Закрити розмову' : 'Відновити розмову'}
        </button>
      </header>
      <div className="chat-panel__list" ref={list}>
        {msgs.map((m, i) =>
          m.from === 'system' ? (
            <p className="chat-panel__sys" key={i}>
              {m.text}
            </p>
          ) : (
            <div className={`chat-panel__msg chat-panel__msg--${m.from}`} key={i}>
              <span className="chat-panel__by">
                {m.from === 'buyer' ? t.name : m.by || 'Менеджер'} · {when(m.at)}
                {m.rating === 'up' && ' · 👍 допомогло'}
                {m.rating === 'down' && ' · 👎 не допомогло'}
              </span>
              <p>{m.text}</p>
              {m.from === 'manager' && kb?.i !== i && (
                <button className="op-mini chat-panel__kb" onClick={() => openKb(i)} type="button">
                  {m.rating === 'down' ? 'Виправити й додати в базу знань' : 'У базу знань'}
                </button>
              )}
              {kb?.i === i && (
                <div className="chat-panel__kbform">
                  <label>
                    Питання покупця
                    <input
                      className="op-input op-input--wide"
                      onChange={(e) => setKb({ ...kb, question: e.target.value })}
                      value={kb.question}
                    />
                  </label>
                  <label>
                    Відповідь, якою помічник відповідатиме
                    <textarea
                      className="op-textarea"
                      onChange={(e) => setKb({ ...kb, answer: e.target.value })}
                      rows={3}
                      value={kb.answer}
                    />
                  </label>
                  <div className="op-row op-row--tight">
                    <button
                      className="op-btn op-btn--primary"
                      onClick={() => void saveKb()}
                      type="button"
                    >
                      Зберегти
                    </button>
                    <button className="op-btn" onClick={() => setKb(null)} type="button">
                      Скасувати
                    </button>
                  </div>
                </div>
              )}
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
        <button
          className="op-btn op-btn--primary"
          disabled={busy || !text.trim()}
          onClick={() => void reply()}
          type="button"
        >
          Надіслати
        </button>
      </div>
      <p className="chat-panel__hint">
        Відповісти можна й у Telegram — реплаєм на повідомлення бота про цей чат; <b>/kb</b> реплаєм
        на відповідь додає її в <Link href="/admin/assistant">базу знань помічника</Link>.
      </p>
    </div>
  )
}
