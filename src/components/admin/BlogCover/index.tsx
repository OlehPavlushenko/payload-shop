// «Обкладинка з товарів статті» in the blog post form (UI field above the pictures): colour swatches (the home page's
// category tiles + a few calm ones; «Як у розділі» = the tile of the first product's section) and «Зробити».
// POST /api/posts/:id/cover (collections/Posts/coverEndpoint → lib/blog/cover.server) draws the wide main picture
// and the 4:3 list cover from the saved article's products; they are put into «Головне фото» and «Обкладинка для
// списків» here, to be saved with the post. Shows the new list cover. Uses @payloadcms/ui and ui/controls.scss.
'use client'

import { toast, useDocumentInfo, useField } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import '../ui/controls.scss'
import './index.scss'

type Tint = { tint: string; label: string }
type Options = { tints: Tint[] }

export const BlogCover: React.FC = () => {
  const { id } = useDocumentInfo()
  const hero = useField<number | null>({ path: 'heroImage' })
  const cover = useField<number | null>({ path: 'coverImage' })
  const [options, setOptions] = useState<Options | null>(null)
  const [tint, setTint] = useState('')
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/posts/cover-options', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => d.ok && setOptions(d))
      .catch(() => {})
  }, [])

  async function make() {
    setBusy(true)
    try {
      const r = await fetch(`/api/posts/${id}/cover`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tint: tint || undefined }),
      })
      const d = await r.json().catch(() => ({ ok: false, message: 'Немає звʼязку із сервером' }))
      if (!d.ok) throw new Error(d.message || 'Не вдалося')
      hero.setValue(d.hero.id)
      cover.setValue(d.cover.id)
      setPreview(d.cover.url)
      toast.success('Готово: обидві картинки підставлено — збережіть статтю')
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="blog-cover op-card">
      <div className="blog-cover__body">
        <h3>Обкладинка з товарів статті</h3>
        <p className="op-muted">
          Товари зі статті (блок «Товари» або посилання) великим планом на кольорі розділу — як
          плитки категорій на головній. Робить одразу головне фото (широке) й обкладинку для списків
          (4:3). Товари беруться зі збереженої статті.
        </p>
        <div aria-label="Колір" className="blog-cover__tints" role="radiogroup">
          <button
            aria-checked={tint === ''}
            className="blog-cover__auto"
            onClick={() => setTint('')}
            role="radio"
            type="button"
          >
            Як у розділі
          </button>
          {options?.tints.map((t) => (
            <button
              aria-checked={tint === t.tint}
              aria-label={t.label || t.tint}
              className="blog-cover__swatch"
              key={t.tint}
              onClick={() => setTint(t.tint)}
              role="radio"
              style={{ background: t.tint }}
              title={t.label || t.tint}
              type="button"
            />
          ))}
        </div>
        <div className="op-row">
          <button
            className="op-btn op-btn--primary"
            disabled={busy || !id}
            onClick={make}
            type="button"
          >
            <span className="op-swap">
              <span style={{ visibility: busy ? 'hidden' : 'visible' }}>Зробити обкладинку</span>
              <span style={{ visibility: busy ? 'visible' : 'hidden' }}>Малюємо…</span>
            </span>
          </button>
        </div>
      </div>
      {/* The new list cover; the space is kept so the card doesn't jump */}
      <div className="blog-cover__preview">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" src={preview} />
        ) : (
          <span className="op-muted">Тут зʼявиться обкладинка</span>
        )}
      </div>
    </div>
  )
}
