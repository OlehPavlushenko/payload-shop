// A text field with suggestions from a carrier directory (/next/delivery): the checkout's «Місто» and
// «Відділення / Поштомат». Typing asks the server (debounced; the last answer wins), the list drops over the
// page (absolute, so nothing moves), arrows + Enter pick, Esc closes. Picking sets both the text and the
// directory id; typing again clears the id until something is picked. minChars = 0 lists on focus (branches of
// a city). When the directory fails, «Спробувати ще раз» asks again. ARIA combobox pattern. Uses ui/input and cn.
'use client'

import { Loader2 } from 'lucide-react'
import React, { useEffect, useId, useRef, useState } from 'react'

import { Input } from '@/components/ui/input'
import { cn } from '@/utilities/cn'

export type Suggestion = { id: string; name: string; hint?: string }

type Props = {
  id: string
  value: string
  onChange: (text: string) => void
  onPick: (s: Suggestion) => void
  /** Builds the directory URL for what was typed; null = nothing to ask yet. */
  url: (q: string) => string | null
  minChars?: number
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  empty?: string
}

export function Lookup({
  id,
  value,
  onChange,
  onPick,
  url,
  minChars = 2,
  placeholder,
  disabled,
  invalid,
  describedBy,
  empty = 'Нічого не знайдено',
}: Props) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Suggestion[]>([])
  // The address whose answer came last (loading while the one for the typed text isn't it)
  const [doneFor, setDoneFor] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  // «Спробувати ще раз» after the carrier's directory failed: the same text is asked again
  const [attempt, setAttempt] = useState(0)
  const [active, setActive] = useState(-1)
  const [query, setQuery] = useState<string | null>(null)
  const listId = useId()
  const run = useRef(0)
  const box = useRef<HTMLDivElement>(null)

  // Ask when the typed text (query) changes; null = not typed since the last pick
  const target = query !== null && query.trim().length >= minChars ? url(query.trim()) : null
  const loading = target !== null && doneFor !== target
  // Too short to ask: no suggestions (adjusted while rendering, not in an effect)
  if (query !== null && !target && items.length) setItems([])
  useEffect(() => {
    if (!target) return
    const n = ++run.current
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(target)
        const data = await res.json()
        if (n !== run.current) return
        if (!res.ok || !Array.isArray(data)) throw new Error()
        setItems(data)
        setFailed(false)
        setActive(data.length ? 0 : -1)
      } catch {
        if (n === run.current) {
          setItems([])
          setFailed(true)
        }
      } finally {
        if (n === run.current) setDoneFor(target)
      }
    }, 250)
    return () => window.clearTimeout(t)
  }, [target, attempt])

  // Close on a click outside
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const pick = (s: Suggestion) => {
    onPick(s)
    setQuery(null)
    setOpen(false)
  }

  const showList =
    open &&
    !disabled &&
    (loading || items.length > 0 || failed || (query !== null && query.trim().length >= minChars))

  return (
    <div className="relative" ref={box}>
      <Input
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-describedby={describedBy}
        aria-expanded={!!showList}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        className="h-12 bg-card pr-10"
        disabled={disabled}
        id={id}
        onChange={(e) => {
          onChange(e.target.value)
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => {
          setOpen(true)
          if (minChars === 0 && query === null) setQuery('')
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setOpen(true)
            if (!items.length) return
            setActive((a) =>
              e.key === 'ArrowDown'
                ? (a + 1) % items.length
                : (a - 1 + items.length) % items.length,
            )
          } else if (e.key === 'Enter' && showList && items[active]) {
            e.preventDefault()
            pick(items[active])
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
        placeholder={placeholder}
        role="combobox"
        // Street names aren't typos: no red squiggles under «вул. Пирогівського»; a long branch shows whole on hover
        spellCheck={false}
        title={value || undefined}
        value={value}
      />
      {loading && (
        <Loader2
          aria-hidden
          className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
        />
      )}
      {showList && (
        <ul
          className="absolute inset-x-0 top-[calc(100%+4px)] z-30 max-h-75 overflow-auto rounded-xl border border-border bg-card p-1.5 shadow-[0_16px_40px_rgb(0_0_0/0.14)]"
          id={listId}
          role="listbox"
        >
          {items.map((s, i) => (
            <li
              aria-selected={i === active}
              className={cn(
                'cursor-pointer rounded-lg px-3 py-2.5 text-sm leading-snug text-heading',
                i === active && 'bg-muted',
              )}
              id={`${listId}-${i}`}
              key={s.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
              onMouseEnter={() => setActive(i)}
              role="option"
            >
              {s.name}
              {s.hint && <span className="block text-xs text-muted-foreground">{s.hint}</span>}
            </li>
          ))}
          {!items.length && (
            <li className="px-3 py-2.5 text-sm text-muted-foreground" role="presentation">
              {loading ? (
                'Шукаємо…'
              ) : failed ? (
                <span className="grid justify-items-start gap-1.5">
                  <span>
                    Довідник перевізника зараз не відповідає. Спробуйте ще раз або оберіть іншого
                    перевізника.
                  </span>
                  <button
                    className="font-medium text-primary underline underline-offset-4"
                    onClick={() => {
                      setDoneFor(null)
                      setAttempt((a) => a + 1)
                    }}
                    onMouseDown={(e) => e.preventDefault()}
                    type="button"
                  >
                    Спробувати ще раз
                  </button>
                </span>
              ) : (
                empty
              )}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
