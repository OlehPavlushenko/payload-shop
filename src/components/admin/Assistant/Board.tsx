// The page «Навчання помічника» (client; ./index loads the data):
// - «Перевірити помічника»: a question (and the product page it is asked from) → the answer a buyer would get,
//   whether it hands over to a manager, which knowledge entries it used, the model and cost → «Виправити» opens the
//   editor with that question and answer, saved as a new entry (POST /api/chat-knowledge/try — nothing is sent);
// - «Не допомогло»: answers buyers marked 👎 → «Виправити» the same way, with a link to the conversation;
// - «База знань» (./Knowledge; shared types and helpers in ./kit): the entries with a filter, «+ Додати відповідь», edit, on / off, delete (REST /api/chat-knowledge),
//   then router.refresh(). Styles: ./index.scss and ../ui/controls.scss.
'use client'

import React, { useState } from 'react'

import '../ui/controls.scss'

import { Editor, Knowledge } from './Knowledge'
import { when, withLinks, type Disliked, type Draft, type Entry, type Product } from './kit'

export type { Disliked, Entry } from './kit'

type TryResult = {
  ok: boolean
  message?: string
  answer: { text: string; handoff: boolean; model: string; usd: number } | null
  reason: string | null
  used: { id: number; question: string }[]
  picked: number
  total: number
}

const cost = (n: number) => (n <= 0 ? '$0' : n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`)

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
