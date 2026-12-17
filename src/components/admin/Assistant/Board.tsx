// The page «Навчання помічника» (client; ./index loads the data):
// - «Перевірити помічника»: a question (and the product page it is asked from) → the answer a buyer would get,
//   whether it hands over to a manager, which knowledge entries it used, the model and cost → «Виправити» opens the
//   editor with that question and answer, saved as a new entry (POST /api/chat-knowledge/try — nothing is sent);
// - «Не допомогло»: answers buyers marked 👎 → «Виправити» the same way, with a link to the conversation;
// - «База знань»: the entries with a filter, «+ Додати відповідь», edit, on / off, delete (REST /api/chat-knowledge),
//   then router.refresh(). Styles: ./index.scss and ../ui/controls.scss.
'use client'

import { KYIV_TZ } from '@/lib/dates'
import { useRouter } from 'next/navigation'
import React, { useMemo, useState } from 'react'

import '../ui/controls.scss'
import { askConfirm } from '@/components/admin/ui/askConfirm'

export type Entry = {
  id: number
  question: string
  answer: string
  product: number | null
  productTitle: string
  active: boolean
  source: string
  authorName: string
  updatedAt: string
}
export type Disliked = {
  key: string
  thread: number
  name: string
  at: string
  question: string
  answer: string
  productTitle: string
}
type Product = { id: number; title: string }
type Draft = {
  id?: number
  question: string
  answer: string
  product: number | null
  active: boolean
  source: string
}
type TryResult = {
  ok: boolean
  message?: string
  answer: { text: string; handoff: boolean; model: string; usd: number } | null
  reason: string | null
  used: { id: number; question: string }[]
  picked: number
  total: number
}

const SOURCES: Record<string, string> = {
  manual: 'вручну',
  chat: 'з чату',
  telegram: 'з Telegram',
  test: 'з перевірки',
}
const when = (iso: string) =>
  new Date(iso).toLocaleString('uk-UA', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: KYIV_TZ,
  })
const cost = (n: number) => (n <= 0 ? '$0' : n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`)

/** «[Назва](/products/slug)» → a link to the storefront, as the chat window shows it. */
function withLinks(text: string): React.ReactNode {
  return text.split(/(\[[^\]\n]{1,120}\]\(\/(?!\/)[a-z0-9/_-]{1,120}\))/gi).map((p, i) => {
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(p)
    return m ? (
      <a href={m[2]} key={i} rel="noreferrer" target="_blank">
        {m[1]}
      </a>
    ) : (
      p
    )
  })
}

export function Board({
  entries,
  disliked,
  products,
  state,
}: {
  entries: Entry[]
  disliked: Disliked[]
  products: Product[]
  state: { tone: 'good' | 'warn' | 'bad'; text: string }
}) {
  const [draft, setDraft] = useState<Draft | null>(null)
  // Each «Виправити» / «Змінити» opens a fresh editor (a new key), even while one is open
  const [opened, setOpened] = useState(0)
  const productId = (title: string) => products.find((p) => p.title === title)?.id ?? null
  const edit = (d: Draft) => {
    setDraft(d)
    setOpened((n) => n + 1)
    window.setTimeout(
      () =>
        document
          .getElementById('assistant-editor')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      30,
    )
  }

  return (
    <div className="assistant__grid">
      <p className={`assistant__state op-badge op-badge--${state.tone}`}>{state.text}</p>
      <div className="assistant__col">
        <TryBox edit={edit} products={products} />
        <section className="op-card assistant__card">
          <h2>Не допомогло</h2>
          <p className="op-muted">
            Відповіді помічника, які покупці позначили 👎 за 30 днів. Виправте — і наступного разу
            він відповість так, як треба.
          </p>
          {disliked.length ? (
            <ul className="assistant__list">
              {disliked.map((d) => (
                <li className="assistant__item" key={d.key}>
                  <p className="assistant__q">{d.question || '—'}</p>
                  <p className="assistant__a assistant__a--bad">{withLinks(d.answer)}</p>
                  <div className="op-row op-row--tight">
                    <button
                      className="op-btn"
                      onClick={() =>
                        edit({
                          question: d.question,
                          answer: d.answer,
                          product: productId(d.productTitle),
                          active: true,
                          source: 'chat',
                        })
                      }
                      type="button"
                    >
                      Виправити
                    </button>
                    <a className="op-mini" href={`/admin/collections/chat-threads/${d.thread}`}>
                      розмова з {d.name}, {when(d.at)}
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="assistant__empty">Тут порожньо — усе виправлено.</p>
          )}
        </section>
      </div>
      <div className="assistant__col">
        {draft && (
          <Editor draft={draft} key={opened} onDone={() => setDraft(null)} products={products} />
        )}
        <Knowledge edit={edit} entries={entries} />
      </div>
    </div>
  )
}

function TryBox({ products, edit }: { products: Product[]; edit: (d: Draft) => void }) {
  const [question, setQuestion] = useState('')
  const [product, setProduct] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<TryResult | null>(null)
  const [error, setError] = useState('')

  async function ask(e: React.FormEvent) {
    e.preventDefault()
    if (question.trim().length < 2 || busy) return
    setBusy(true)
    setError('')
    const r = await fetch('/api/chat-knowledge/try', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, product }),
    }).catch(() => null)
    const d = (await r?.json().catch(() => null)) as TryResult | null
    setBusy(false)
    if (!d?.ok) return setError(d?.message || 'Не вдалося перевірити. Спробуйте ще раз.')
    setRes(d)
  }

  return (
    <section className="op-card assistant__card">
      <h2>Перевірити помічника</h2>
      <form className="assistant__try" onSubmit={ask}>
        <label>
          <span>Питання, як написав би покупець</span>
          <textarea
            className="op-textarea"
            maxLength={1000}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Напр.: Чи можна пити колаген під час вагітності?"
            rows={3}
            value={question}
          />
        </label>
        <label>
          <span>Зі сторінки товару</span>
          <select
            className="op-input op-input--wide"
            onChange={(e) => setProduct(Number(e.target.value) || null)}
            value={product ?? ''}
          >
            <option value="">— не з товару (загальне питання)</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <div className="op-row">
          <button
            className="op-btn op-btn--primary op-btn--lg"
            disabled={busy || question.trim().length < 2}
            type="submit"
          >
            {busy ? 'Думає…' : 'Запитати'}
          </button>
          <span className="op-muted">
            Відповідь бачите лише ви — покупцям нічого не надсилається.
          </span>
        </div>
      </form>
      {error && <p className="assistant__error">{error}</p>}
      {res && (
        <div aria-live="polite" className="assistant__result">
          {res.answer ? (
            <>
              <p className="assistant__a">{withLinks(res.answer.text)}</p>
              <p className="op-muted">
                {res.answer.handoff ? 'Передає менеджеру · ' : ''}
                {res.answer.model
                  .replace('claude-', 'Claude ')
                  .replace(/-(\d)-(\d)$/, ' $1.$2')} · {cost(res.answer.usd)}
              </p>
            </>
          ) : (
            <p className="assistant__error">Помічник не відповів: {res.reason}</p>
          )}
          <p className="op-muted">
            {res.used.length
              ? `${res.answer ? 'Узяв із бази знань' : 'Найближче в базі знань'}: ${res.used.map((u) => `№${u.id} «${u.question}»`).join(', ')}`
              : res.total
                ? `Із бази знань нічого не взяв (переглянув ${res.picked} з ${res.total}).`
                : 'База знань порожня — відповідає лише з товарів і сторінок магазину.'}
          </p>
          <div className="op-row">
            <button
              className="op-btn"
              onClick={() =>
                edit({
                  question,
                  answer: res.answer?.text ?? '',
                  product,
                  active: true,
                  source: 'test',
                })
              }
              type="button"
            >
              {res.answer ? 'Виправити й зберегти' : 'Написати відповідь'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function Editor({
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

function Knowledge({ entries, edit }: { entries: Entry[]; edit: (d: Draft) => void }) {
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
