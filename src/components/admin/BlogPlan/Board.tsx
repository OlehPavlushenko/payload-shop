// The page «План блогу» (client; ./index loads the data): the automatic writing on / off and how often (global
// blog-plan), «+ Додати тему», «Запропонувати теми» (POST /api/blog-topics/propose), and the topics by state — drafts
// that wait for a person, the queue, ideas, published, skipped — with «Написати зараз» (POST /:id/write, up to a
// minute) and moves between the states (PATCH). After a change router.refresh(). Uses utilities/api, ../ui/controls.
'use client'

import { toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState, useTransition } from 'react'

import { RHYTHMS } from '@/lib/blog/plan'
import { kyivTime } from '@/lib/admin/format'
import { longDate } from '@/lib/dates'
import { pluralUk } from '@/lib/plural'
import { api } from '@/utilities/api'

import '../ui/controls.scss'

type Group = 'idea' | 'queue' | 'draft' | 'published' | 'skipped'
export type Row = {
  id: number
  question: string
  note: string
  category: string
  byAi: boolean
  group: Group
  post: {
    id: number
    title: string
    slug: string
    planned: { at: string; failed: boolean } | null
  } | null
}
type Props = {
  rows: Row[]
  enabled: boolean
  perWeek: string
  nextDay: string
  full: boolean
  jobsOff: boolean
  lastError: string
  blocked: string | null
}

/** What the automatic writing does next, in one line. */
function stateLine(p: Props): { tone: 'good' | 'warn' | 'muted'; text: string } {
  if (!p.enabled)
    return { tone: 'muted', text: 'Вимкнено: чернетки пишуться лише за кнопкою «Написати зараз».' }
  if (p.jobsOff)
    return {
      tone: 'warn',
      text: 'Роботи за розкладом вимкнені на цьому сервері — увімкнути може розробник.',
    }
  if (p.blocked) return { tone: 'warn', text: p.blocked }
  if (p.full)
    return {
      tone: 'warn',
      text: 'Пауза: спершу прочитайте чернетки, що чекають, — тоді напишемо наступну.',
    }
  return { tone: 'good', text: `Наступна чернетка — ${longDate(`${p.nextDay}T12:00:00Z`)}.` }
}

export function Board(props: Props) {
  const { rows, enabled, perWeek, blocked, lastError } = props
  const router = useRouter()
  const [pending, start] = useTransition()
  const [busy, setBusy] = useState('')
  const [question, setQuestion] = useState('')
  const working = busy !== '' || pending

  /** One request at a time; `key` names the button that shows «…». */
  async function run(key: string, fn: () => Promise<string | void>) {
    setBusy(key)
    try {
      const said = await fn()
      if (said) toast.success(said)
      start(() => router.refresh())
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy('')
    }
  }
  const settings = (data: { enabled?: boolean; perWeek?: string }) =>
    run('settings', async () => {
      await api('/api/globals/blog-plan', data)
    })
  const move = (id: number, status: string) =>
    run(`move-${id}`, async () => {
      await api(`/api/blog-topics/${id}`, { status }, { method: 'PATCH' })
    })
  const write = (id: number) =>
    run(`write-${id}`, async () => {
      const r = await api<{ title: string }>(`/api/blog-topics/${id}/write`, {})
      return `Чернетка готова: «${r.title}»`
    })
  const of = (g: Group) => rows.filter((r) => r.group === g)
  const state = stateLine(props)

  const line = (r: Row) => (
    <li className="blog-plan__item" key={r.id}>
      <div className="blog-plan__text">
        <p className="blog-plan__q">{r.post?.title || r.question}</p>
        {r.group === 'draft' || r.group === 'published' ? (
          r.post?.title !== r.question && <p className="op-muted">Тема: {r.question}</p>
        ) : (
          <>
            {r.note && <p className="blog-plan__note">{r.note}</p>}
            {(r.category || r.byAi) && (
              <p className="op-muted">
                {[r.category, r.byAi && 'запропонував ШІ'].filter(Boolean).join(' · ')}
              </p>
            )}
          </>
        )}
        {r.group === 'draft' && r.post?.planned && (
          <span className={`op-badge op-badge--${r.post.planned.failed ? 'bad' : 'good'}`}>
            {r.post.planned.failed ? 'Не вийшла' : 'Вийде'} {kyivTime(r.post.planned.at, 'long')}
            {r.post.planned.failed && ' — опублікуйте вручну'}
          </span>
        )}
      </div>
      <div className="op-row op-row--tight blog-plan__actions">{actions(r)}</div>
    </li>
  )

  const writeButton = (r: Row, primary = false) => (
    <button
      className={`op-btn${primary ? ' op-btn--primary' : ''}`}
      disabled={working || !!blocked}
      onClick={() => write(r.id)}
      type="button"
    >
      {busy === `write-${r.id}` ? 'Пишемо…' : 'Написати зараз'}
    </button>
  )
  const moveButton = (r: Row, to: string, label: string) => (
    <button className="op-btn" disabled={working} onClick={() => move(r.id, to)} type="button">
      {label}
    </button>
  )
  const edit = (r: Row) => (
    <a className="op-mini" href={`/admin/collections/blog-topics/${r.id}`}>
      Змінити
    </a>
  )
  function actions(r: Row) {
    if (r.group === 'draft')
      return r.post ? (
        <a className="op-btn op-btn--primary" href={`/admin/collections/posts/${r.post.id}`}>
          Прочитати
        </a>
      ) : (
        // The post was deleted
        <>
          {writeButton(r)}
          {moveButton(r, 'skipped', 'Пропустити')}
        </>
      )
    if (r.group === 'published')
      return (
        <a className="op-mini" href={`/blog/${r.post?.slug}`} rel="noreferrer" target="_blank">
          На сайті
        </a>
      )
    if (r.group === 'skipped') return moveButton(r, 'idea', 'Повернути')
    return (
      <>
        {r.group === 'idea' && moveButton(r, 'queue', 'У чергу')}
        {writeButton(r)}
        {r.group === 'queue'
          ? moveButton(r, 'idea', 'Прибрати')
          : moveButton(r, 'skipped', 'Пропустити')}
        {edit(r)}
      </>
    )
  }

  const section = (g: Group, title: string, hint: string, empty: string) => {
    const list = of(g)
    return (
      <section className="op-card blog-plan__card">
        <h2>
          {title} <span className="op-muted">{list.length}</span>
        </h2>
        <p className="op-muted">{hint}</p>
        {list.length ? (
          <ul className="blog-plan__list">{list.map(line)}</ul>
        ) : (
          <p className="blog-plan__empty">{empty}</p>
        )}
      </section>
    )
  }
  const folded = (g: Group, title: string) => {
    const list = of(g)
    return list.length ? (
      <details className="op-card blog-plan__card">
        <summary>
          {title} <span className="op-muted">{list.length}</span>
        </summary>
        <ul className="blog-plan__list">{list.toReversed().map(line)}</ul>
      </details>
    ) : null
  }

  return (
    <div className="blog-plan__grid">
      <section className="op-card blog-plan__card">
        <div className="blog-plan__auto">
          <label className="op-check">
            <input
              checked={enabled}
              disabled={working}
              onChange={(e) =>
                settings({ enabled: e.target.checked, ...(e.target.checked ? { perWeek } : {}) })
              }
              type="checkbox"
            />
            <span>Писати чернетки автоматично</span>
          </label>
          <select
            aria-label="Як часто"
            className="op-input"
            disabled={working || !enabled}
            onChange={(e) => settings({ perWeek: e.target.value })}
            value={perWeek}
          >
            {RHYTHMS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <span className={`op-badge op-badge--${state.tone} blog-plan__state`}>{state.text}</span>
        </div>
        {enabled && lastError && (
          <p className="op-note op-note--warn">Минулого разу не вийшло: {lastError}</p>
        )}
        <form
          className="blog-plan__add"
          onSubmit={(e) => {
            e.preventDefault()
            void run('add', async () => {
              await api('/api/blog-topics', { question: question.trim(), status: 'queue' })
              setQuestion('')
              return 'Тему додано в чергу'
            })
          }}
        >
          <input
            aria-label="Нова тема"
            className="op-input op-input--wide"
            maxLength={300}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Своя тема: питання, яке люди шукають у Google"
            value={question}
          />
          <button
            className="op-btn op-btn--primary"
            disabled={working || question.trim().length < 5}
            type="submit"
          >
            Додати в чергу
          </button>
          <button
            className="op-btn"
            disabled={working || !!blocked}
            onClick={() =>
              run('propose', async () => {
                const { added } = await api<{ added: number }>('/api/blog-topics/propose', {})
                return added
                  ? `Додано ${added} ${pluralUk(added, ['ідею', 'ідеї', 'ідей'])}`
                  : 'Нових тем не знайшлося: усе схоже вже є'
              })
            }
            type="button"
          >
            {busy === 'propose' ? 'Думаємо…' : '✨ Запропонувати теми'}
          </button>
        </form>
        {blocked && !enabled && <p className="op-muted">{blocked}</p>}
      </section>

      {section(
        'draft',
        'Чекають на вас',
        'Перечитайте, виправте й опублікуйте. Щоб стаття вийшла пізніше: стрілка біля «Опублікувати» → «Розклад публікації».',
        'Непрочитаних чернеток немає.',
      )}
      {section(
        'queue',
        'Черга',
        'Пишемо зверху вниз. Коли черга порожня, беремо першу ідею; коли немає й ідей — ШІ придумує нові.',
        'Черга порожня — додайте тему або оберіть з ідей.',
      )}
      {section(
        'idea',
        'Ідеї',
        'Візьміть у чергу те, що пасує магазину. Пропущені більше не пропонуємо.',
        'Ідей поки немає — натисніть «Запропонувати теми».',
      )}
      {folded('published', 'Опубліковані')}
      {folded('skipped', 'Пропущені')}
    </div>
  )
}
