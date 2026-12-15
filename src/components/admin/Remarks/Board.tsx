// The cards of «Зауваження» (/admin/remarks, client; ./index loads them): per remark the number, status, text, the
// page (opens the storefront with its pin shown, lib/remarks remarkLink), the screenshot (GET /api/remarks/:id/shot), the place, who / when / which screen, the
// status buttons and the reply thread with a reply box. Changes go through the REST API (PATCH /api/remarks/:id),
// then the page reloads its data (router.refresh). Styles: ./index.scss.
'use client'

import { KYIV_TZ } from '@/lib/dates'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import { REMARK_STATUSES, remarkLink, type RemarkDoc } from '@/lib/remarks'

const when = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('uk-UA', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: KYIV_TZ,
      })
    : ''

export function Board({ docs, empty }: { docs: RemarkDoc[]; empty: string }) {
  if (!docs.length) return <p className="remarks__empty">{empty}</p>
  return (
    <ol className="remarks__list">
      {docs.map((d) => (
        <Card doc={d} key={d.id} />
      ))}
    </ol>
  )
}

function Card({ doc }: { doc: RemarkDoc }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const patch = async (body: Partial<RemarkDoc>) => {
    setBusy(true)
    setError('')
    const res = await fetch(`/api/remarks/${doc.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null)
    setBusy(false)
    if (!res?.ok) {
      setError('Не вдалося зберегти. Спробуйте ще раз.')
      return false
    }
    router.refresh()
    return true
  }

  return (
    <li className="remarks__card" data-status={doc.status}>
      <div className="remarks__top">
        <span className="remarks__num">№{doc.id}</span>
        {doc.path.startsWith('/admin') && <span className="remarks__area">Адмінка</span>}
        <a className="remarks__page" href={remarkLink(doc)} target="_blank">
          {doc.path} ↗
        </a>
        <a
          className="remarks__same"
          href={`/admin/remarks?status=all&page=${encodeURIComponent(doc.path)}`}
        >
          усі з цієї сторінки
        </a>
      </div>
      <p className="remarks__text">{doc.text}</p>
      {doc.hasShot && (
        <a
          className="remarks__shot"
          href={`/api/remarks/${doc.id}/shot`}
          target="_blank"
          title="Знімок екрана: відкрити повністю"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a private picture of the team, not for the optimizer */}
          <img
            alt={`Знімок екрана до зауваження №${doc.id}`}
            loading="lazy"
            src={`/api/remarks/${doc.id}/shot`}
          />
        </a>
      )}
      {doc.pin?.elementText && <p className="remarks__meta">Місце: «{doc.pin.elementText}»</p>}
      {!doc.pin && <p className="remarks__meta">Про всю сторінку</p>}
      <p className="remarks__meta">
        {doc.authorName} · {when(doc.createdAt)}
        {doc.device ? ` · ${doc.device}` : ''}
      </p>
      <div aria-label="Стан" className="remarks__status" role="group">
        {REMARK_STATUSES.map((s) => (
          <button
            aria-pressed={doc.status === s.value}
            data-tone={s.tone}
            disabled={busy}
            key={s.value}
            onClick={() => doc.status !== s.value && patch({ status: s.value })}
            type="button"
          >
            {s.label}
          </button>
        ))}
      </div>
      {!!doc.replies?.length && (
        <ul className="remarks__replies">
          {doc.replies.map((r, i) => (
            <li key={r.id ?? i}>
              <small>
                {r.authorName} · {when(r.at)}
              </small>
              <p>{r.text}</p>
            </li>
          ))}
        </ul>
      )}
      <form
        className="remarks__reply"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!reply.trim()) return
          if (await patch({ replies: [...(doc.replies ?? []), { text: reply.trim() }] }))
            setReply('')
        }}
      >
        <input
          aria-label={`Відповідь на №${doc.id}`}
          onChange={(e) => setReply(e.target.value)}
          placeholder="Відповісти або уточнити…"
          value={reply}
        />
        <button disabled={busy || !reply.trim()} type="submit">
          Відповісти
        </button>
      </form>
      {error && <p className="remarks__error">{error}</p>}
    </li>
  )
}
