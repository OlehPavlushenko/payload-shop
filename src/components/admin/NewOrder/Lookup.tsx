// A text field with suggestions for the admin's «Нове замовлення» (./NewOrderForm): products, the carrier's cities
// and branches. Typing asks `load` (debounced 250 ms; the last answer wins), the list drops over the page (absolute,
// nothing moves), arrows + Enter pick, Esc closes; minChars 0 lists on focus. ARIA combobox. Styles in ./index.scss
// and ../ui/controls.scss (.op-input).
'use client'

import React, { useEffect, useId, useRef, useState } from 'react'

export type Option<T> = { key: string; label: string; hint?: string; value: T }

type Props<T> = {
  value: string
  onChange: (text: string) => void
  onPick: (o: Option<T>) => void
  load: (q: string) => Promise<Option<T>[]>
  minChars?: number
  placeholder?: string
  disabled?: boolean
  empty?: string
  /** Rendered for each option instead of the label (product rows with a photo). */
  render?: (o: Option<T>) => React.ReactNode
  id?: string
}

export function Lookup<T>({
  value,
  onChange,
  onPick,
  load,
  minChars = 2,
  placeholder,
  disabled,
  empty = 'Нічого не знайшли',
  render,
  id,
}: Props<T>) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Option<T>[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [active, setActive] = useState(0)
  const [query, setQuery] = useState<string | null>(null)
  const seq = useRef(0)

  // Ask when the typed text (or a focus with minChars 0) says so
  useEffect(() => {
    if (query === null || query.trim().length < minChars) return
    const n = ++seq.current
    const t = setTimeout(() => {
      setBusy(true)
      load(query.trim())
        .then((list) => {
          if (n !== seq.current) return
          setItems(list)
          setActive(0)
          setError('')
        })
        .catch(() => n === seq.current && setError('Не вдалося завантажити. Спробуйте ще раз.'))
        .finally(() => n === seq.current && setBusy(false))
    }, 250)
    return () => clearTimeout(t)
  }, [query, minChars, load])

  const pick = (o: Option<T>) => {
    onPick(o)
    setOpen(false)
    setQuery(null)
  }
  const show = open && (query ?? '').trim().length >= minChars

  return (
    <div className="no-lookup">
      <input
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={show}
        autoComplete="off"
        className="op-input op-input--wide"
        disabled={disabled}
        id={id}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          onChange(e.target.value)
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => {
          setOpen(true)
          if (minChars === 0) setQuery(value)
        }}
        onKeyDown={(e) => {
          if (!show) return
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(items.length - 1, a + 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(0, a - 1))
          } else if (e.key === 'Enter' && items[active]) {
            e.preventDefault()
            pick(items[active])
          } else if (e.key === 'Escape') setOpen(false)
        }}
        placeholder={placeholder}
        role="combobox"
        value={value}
      />
      {show && (
        <ul className="no-lookup__list" id={listId} role="listbox">
          {busy && !items.length && <li className="no-lookup__state">Шукаємо…</li>}
          {error && <li className="no-lookup__state">{error}</li>}
          {!busy && !error && !items.length && <li className="no-lookup__state">{empty}</li>}
          {items.map((o, i) => (
            <li
              aria-selected={i === active}
              className={i === active ? 'is-active' : undefined}
              key={o.key}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(o)
              }}
              onMouseEnter={() => setActive(i)}
              role="option"
            >
              {render ? (
                render(o)
              ) : (
                <>
                  <span>{o.label}</span>
                  {o.hint && <small>{o.hint}</small>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
