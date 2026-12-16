// The quick search's window (opened by ./index on Ctrl+K / ⌘K or the nav's «Пошук…» button): a modal <dialog>
// (the browser keeps the focus inside and closes it on Esc) with a search field and the rows in groups — Замовлення,
// Товари, Покупці, Розділи, Дії. ↑ / ↓ move, Enter opens, a click opens, a click outside closes. The list area has a
// fixed height and the line under it always holds the state («Шукаю…», the keys), so nothing jumps; on phones it is a
// full-width sheet at the bottom (a shorter placeholder there). Logic: ./usePalette. Styles: ./index.scss. Uses next/navigation, lucide-react.
'use client'

import { Search } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useSyncExternalStore } from 'react'

import { usePalette } from './usePalette'

const optionId = (i: number) => `cp-option-${i}`

// Phones (the sheet, ≤ 640 px) get a placeholder that fits their width
const PHONE = '(max-width: 640px)'
const onWidth = (cb: () => void) => {
  const m = window.matchMedia(PHONE)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
const isPhone = () => window.matchMedia(PHONE).matches

export function Palette({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const p = usePalette()
  const phone = useSyncExternalStore(onWidth, isPhone, () => false)

  // Opened as a modal on mount (the browser's top layer: focus trapped, the page under it inert)
  useEffect(() => {
    const d = dialog.current
    if (d && !d.open) d.showModal()
    return () => d?.close()
  }, [])

  // The highlighted row stays in view while ↑ / ↓ walk the list
  useEffect(() => {
    if (p.active >= 0)
      document.getElementById(optionId(p.active))?.scrollIntoView({ block: 'nearest' })
  }, [p.active])

  const open = (href: string) => {
    onClose()
    router.push(href)
  }

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      p.move(e.key === 'ArrowDown' ? 1 : -1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (p.enterable) open(p.rows[p.active].href)
    }
  }

  return (
    <dialog
      aria-label="Швидкий пошук"
      className="cp"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      ref={dialog}
    >
      <div className="cp__box">
        <label className="cp__field">
          <Search aria-hidden size={18} strokeWidth={1.8} />
          <input
            aria-activedescendant={p.active >= 0 ? optionId(p.active) : undefined}
            aria-autocomplete="list"
            aria-controls="cp-list"
            aria-expanded
            aria-label="Пошук в адмінці"
            autoComplete="off"
            autoFocus
            onChange={(e) => p.setQuery(e.target.value)}
            onKeyDown={onKey}
            placeholder={
              phone ? 'Номер, телефон, товар…' : 'Замовлення, телефон, ТТН, товар, розділ…'
            }
            role="combobox"
            spellCheck={false}
            type="search"
            value={p.query}
          />
          <button className="cp__esc" onClick={onClose} type="button">
            Esc
          </button>
        </label>

        <div aria-busy={p.waiting} className="cp__list" id="cp-list" role="listbox">
          {p.state === 'rows' &&
            p.groups.map((g) => (
              <div aria-label={g.title} className="cp__group" key={g.key} role="group">
                <div aria-hidden className="cp__group-title">
                  {g.title}
                </div>
                {g.rows.map((r) => {
                  const i = r.i
                  return (
                    <Link
                      aria-selected={i === p.active}
                      className={`cp__row${i === p.active ? ' is-active' : ''}`}
                      href={r.href}
                      id={optionId(i)}
                      key={r.key}
                      onClick={onClose}
                      onMouseMove={() => i !== p.active && p.choose(i)}
                      role="option"
                      tabIndex={-1}
                    >
                      <span className="cp__main">
                        <span className="cp__title">{r.title}</span>
                        {r.meta && <span className="cp__meta">{r.meta}</span>}
                      </span>
                      {r.badge && (
                        <span className={`cp__badge is-${r.badge.tone}`}>{r.badge.label}</span>
                      )}
                      {r.side && (
                        <span className="cp__side">
                          {r.sideNote && <small>{r.sideNote}</small>} {r.side}
                        </span>
                      )}
                    </Link>
                  )
                })}
              </div>
            ))}
          {p.state === 'loading' && <p className="cp__state">Шукаю…</p>}
          {p.state === 'empty' && (
            <p className="cp__state">
              Нічого не знайдено
              <small>Спробуйте номер замовлення, телефон, ТТН або назву товару</small>
            </p>
          )}
          {p.state === 'error' && <p className="cp__state is-error">{p.error}</p>}
        </div>

        <div aria-live="polite" className="cp__foot">
          {p.waiting && p.state === 'rows' ? (
            <span>Шукаю…</span>
          ) : p.state !== 'rows' ? (
            <span>
              <kbd>Esc</kbd> закрити
            </span>
          ) : (
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> вибрати · <kbd>Enter</kbd> відкрити · <kbd>Esc</kbd> закрити
            </span>
          )}
        </div>
      </div>
    </dialog>
  )
}
