// «База знань» of «Навчання помічника»: the entries with a filter, «+ Додати відповідь», edit, on / off, delete
// (REST /api/chat-knowledge, then router.refresh()) and the entry editor (also opened by «Виправити» in ./Board).
'use client'

import { useRouter } from 'next/navigation'
import React, { useMemo, useState } from 'react'

import { askConfirm } from '@/components/admin/ui/askConfirm'
import { when, withLinks, type Draft, type Entry, type Product } from './kit'

const SOURCES: Record<string, string> = {
  manual: 'вручну',
  chat: 'з чату',
  telegram: 'з Telegram',
  test: 'з перевірки',
}

export function Editor({
  draft,
  products,
  onDone,
}: {
  draft: Draft
  products: Product[]
  onDone: () => void
}) {
  const router = useRouter()
  const [d, setD] = useState(draft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (d.question.trim().length < 3 || d.answer.trim().length < 3)
      return setError('Напишіть питання й відповідь.')
    setBusy(true)
    setError('')
    const body = {
      question: d.question.trim(),
      answer: d.answer.trim(),
      product: d.product,
      active: d.active,
      ...(d.id ? {} : { source: d.source }),
    }
    const r = await fetch(d.id ? `/api/chat-knowledge/${d.id}` : '/api/chat-knowledge', {
      method: d.id ? 'PATCH' : 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null)
    setBusy(false)
    if (!r?.ok) return setError('Не вдалося зберегти. Спробуйте ще раз.')
    onDone()
    router.refresh()
  }

  return (
    <form
      className="op-card assistant__card assistant__editor"
      id="assistant-editor"
      onSubmit={save}
    >
      <h2>{d.id ? `Відповідь №${d.id}` : 'Нова відповідь у базу знань'}</h2>
      <label>
        <span>Питання покупця</span>
        <input
          className="op-input op-input--wide"
          maxLength={500}
          onChange={(e) => setD({ ...d, question: e.target.value })}
          value={d.question}
        />
      </label>
      <label>
        <span>Відповідь магазину</span>
        <textarea
          className="op-textarea"
          maxLength={2000}
          onChange={(e) => setD({ ...d, answer: e.target.value })}
          rows={5}
          value={d.answer}
        />
        <small className="op-muted">
          Факти й умови так, як вони є. Товар — посиланням: [Назва](/products/адреса).
        </small>
      </label>
      <label>
        <span>Про товар</span>
        <select
          className="op-input op-input--wide"
          onChange={(e) => setD({ ...d, product: Number(e.target.value) || null })}
          value={d.product ?? ''}
        >
          <option value="">— загальне питання</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </label>
      <label className="op-check">
        <input
          checked={d.active}
          onChange={(e) => setD({ ...d, active: e.target.checked })}
          type="checkbox"
        />
        <span>Використовувати</span>
      </label>
      {error && <p className="assistant__error">{error}</p>}
      <div className="op-row">
        <button className="op-btn op-btn--primary op-btn--lg" disabled={busy} type="submit">
          {busy ? 'Зберігаємо…' : 'Зберегти'}
        </button>
        <button className="op-btn op-btn--lg" onClick={onDone} type="button">
          Скасувати
        </button>
      </div>
    </form>
  )
}

export function Knowledge({ entries, edit }: { entries: Entry[]; edit: (d: Draft) => void }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s
      ? entries.filter((e) =>
          `${e.question} ${e.answer} ${e.productTitle}`.toLowerCase().includes(s),
        )
      : entries
  }, [entries, q])

  async function call(id: number, method: 'PATCH' | 'DELETE', body?: object) {
    if (
      method === 'DELETE' &&
      !(await askConfirm({
        title: 'Видалити відповідь?',
        text: 'Її більше не буде в базі знань чату.',
        ok: 'Видалити',
        danger: true,
      }))
    )
      return
    setBusy(id)
    await fetch(`/api/chat-knowledge/${id}`, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null)
    setBusy(null)
    router.refresh()
  }

  return (
    <section className="op-card assistant__card">
      <div className="assistant__head">
        <h2>
          База знань <span className="op-muted">{entries.length}</span>
        </h2>
        <button
          className="op-btn op-btn--primary"
          onClick={() =>
            edit({ question: '', answer: '', product: null, active: true, source: 'manual' })
          }
          type="button"
        >
          + Додати відповідь
        </button>
      </div>
      <p className="op-muted">
        Помічник читає ці відповіді першими й тримається їх. Додавайте те, про що питають
        найчастіше: повернення, як приймати, протипоказання, терміни. З Telegram: відповідайте{' '}
        <b>/kb</b> на відповідь у чаті (або <b>/kb текст</b> на питання покупця).
      </p>
      {entries.length > 5 && (
        <input
          aria-label="Пошук у базі знань"
          className="op-input op-input--wide"
          onChange={(e) => setQ(e.target.value)}
          placeholder="Пошук…"
          value={q}
        />
      )}
      {shown.length ? (
        <ul className="assistant__list">
          {shown.map((e) => (
            <li className="assistant__item" data-off={!e.active || undefined} key={e.id}>
              <p className="assistant__q">{e.question}</p>
              <p className="assistant__a">{withLinks(e.answer)}</p>
              <p className="op-muted">
                {e.productTitle ? `Про «${e.productTitle}» · ` : ''}
                {SOURCES[e.source] ?? e.source}
                {e.authorName ? `, ${e.authorName}` : ''} · {when(e.updatedAt)}
                {!e.active && ' · не використовується'}
              </p>
              <div className="op-row op-row--tight">
                <button
                  className="op-btn"
                  disabled={busy === e.id}
                  onClick={() =>
                    edit({
                      id: e.id,
                      question: e.question,
                      answer: e.answer,
                      product: e.product,
                      active: e.active,
                      source: e.source,
                    })
                  }
                  type="button"
                >
                  Змінити
                </button>
                <button
                  className="op-btn"
                  disabled={busy === e.id}
                  onClick={() => call(e.id, 'PATCH', { active: !e.active })}
                  type="button"
                >
                  {e.active ? 'Вимкнути' : 'Увімкнути'}
                </button>
                <button
                  className="op-mini"
                  disabled={busy === e.id}
                  onClick={() => call(e.id, 'DELETE')}
                  type="button"
                >
                  видалити
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="assistant__empty">
          {entries.length
            ? 'Нічого не знайдено.'
            : 'Поки порожньо. Перевірте помічника зліва й виправте першу відповідь — вона з’явиться тут.'}
        </p>
      )}
    </section>
  )
}
