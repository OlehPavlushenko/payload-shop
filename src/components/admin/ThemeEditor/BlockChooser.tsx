// The page builder's block chooser (client, over the section list of ./PageBuilder), and where the new section goes.
// Two tabs: «Новий блок» — every block the page can take as a picture card, under group headings («Перший екран»,
// «Товари»…, lib/admin/sections.server blockCatalog; the template's twin blocks — `legacy` — are not offered; a block
// without a picture gets a neutral sketch); «Готові секції» — the sections of the other pages and landings (with
// their texts, photos and products), a copy of one goes here. A search line filters both by name and title.
// Styles in ./index.scss (.page-builder__chooser).
'use client'

import React, { useEffect, useRef, useState } from 'react'

import type { BlockInfo } from '@/lib/admin/sections.server'

import type { BuilderTarget } from './builderKit'

const norm = (s: string) => s.toLocaleLowerCase('uk').replace(/[’'ʼ]/g, '')

export function BlockChooser({
  catalog,
  place,
  others,
  onPick,
  onTake,
  onClose,
}: {
  catalog: BlockInfo[]
  /** Where the section goes, for the heading: «у кінці сторінки» / «перед «…»» */
  place: string
  /** The other pages and landings, for «Готові секції» */
  others: BuilderTarget[]
  onPick: (slug: string) => void
  /** Copy this section of that page here */
  onTake: (from: BuilderTarget, id: string) => void
  onClose: () => void
}) {
  const [tab, setTab] = useState<'new' | 'ready'>('new')
  const [q, setQ] = useState('')
  const search = useRef<HTMLInputElement>(null)
  // A mouse: straight into the search (a phone would open its keyboard over the cards)
  useEffect(() => {
    if (window.matchMedia('(hover: hover)').matches) search.current?.focus()
  }, [])
  const want = norm(q.trim())
  const fits = (...texts: (string | undefined)[]) =>
    !want || texts.some((t) => t && norm(t).includes(want))
  const label = (type: string) => catalog.find((c) => c.slug === type)?.label ?? type

  const blocks = catalog.filter((c) => !c.legacy && fits(c.label, c.group))
  const groups = [...new Set(blocks.map((c) => c.group))]
  const ready = others
    .map((t) => ({
      t,
      rows: t.sections.filter(
        (s) => catalog.some((c) => c.slug === s.type) && fits(label(s.type), s.title, t.label),
      ),
    }))
    .filter((x) => x.rows.length)

  return (
    <div aria-label="Нова секція" className="page-builder__chooser" role="dialog">
      <div className="page-builder__chooser-head">
        <b>
          Нова секція
          <small>{place}</small>
        </b>
        <button className="theme-editor__link" onClick={onClose} type="button">
          Закрити
        </button>
      </div>
      <div className="page-builder__chooser-tools">
        <div className="page-builder__tabs" role="tablist">
          <button
            aria-selected={tab === 'new'}
            onClick={() => setTab('new')}
            role="tab"
            type="button"
          >
            Новий блок
          </button>
          <button
            aria-selected={tab === 'ready'}
            onClick={() => setTab('ready')}
            role="tab"
            type="button"
          >
            Готові секції
          </button>
        </div>
        <input
          aria-label="Знайти блок"
          className="page-builder__chooser-search"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && (q ? setQ('') : onClose())}
          placeholder={tab === 'new' ? 'Знайти блок: відгуки, товари…' : 'Знайти секцію за назвою…'}
          enterKeyHint="search"
          ref={search}
          type="text"
          value={q}
        />
      </div>
      <div className="page-builder__chooser-body">
        {tab === 'new' ? (
          groups.length ? (
            groups.map((g) => (
              <section className="page-builder__chooser-group" key={g}>
                <h4>{g}</h4>
                <div className="page-builder__grid">
                  {blocks
                    .filter((c) => c.group === g)
                    .map((c) => (
                      <BlockCard c={c} key={c.slug} onPick={onPick} />
                    ))}
                </div>
              </section>
            ))
          ) : (
            <p className="page-builder__chooser-empty">
              Такого блоку немає — спробуйте інше слово.
            </p>
          )
        ) : ready.length ? (
          <>
            <p className="page-builder__hint">
              Копія секції з іншої сторінки — з її текстами, фото й товарами. Там вона лишиться як
              є.
            </p>
            {ready.map(({ t, rows }) => (
              <section className="page-builder__chooser-group" key={`${t.kind}:${t.id}`}>
                <h4>{t.kind === 'categories' ? `Лендинг: ${t.label}` : t.label}</h4>
                <div className="page-builder__ready">
                  {rows.map((s) => (
                    <button key={s.id} onClick={() => onTake(t, s.id)} type="button">
                      <b>{label(s.type)}</b>
                      {s.title ? <span>{s.title}</span> : null}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </>
        ) : (
          <p className="page-builder__chooser-empty">
            {q
              ? 'Нічого не знайшли — спробуйте інше слово.'
              : 'На інших сторінках поки немає секцій, які сюди підходять.'}
          </p>
        )}
      </div>
    </div>
  )
}

function BlockCard({ c, onPick }: { c: BlockInfo; onPick: (slug: string) => void }) {
  return (
    <button onClick={() => onPick(c.slug)} type="button">
      <span className={`page-builder__pic${c.image ? '' : ' is-blank'}`}>
        {c.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- small static previews in the admin
          <img alt="" src={c.image} />
        ) : (
          // No picture yet: a neutral «section» sketch instead of an empty grey box
          <svg aria-hidden height="28" viewBox="0 0 24 24" width="28">
            <rect
              fill="none"
              height="16"
              rx="2"
              stroke="currentColor"
              strokeWidth="1.5"
              width="18"
              x="3"
              y="4"
            />
            <path
              d="M6 9h12M6 13h8M6 17h5"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.5"
            />
          </svg>
        )}
      </span>
      <span>{c.label}</span>
    </button>
  )
}
