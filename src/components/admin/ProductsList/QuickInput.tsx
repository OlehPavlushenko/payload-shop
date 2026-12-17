// A price, old price or stock box in a products list row (ProductsTable; an empty old price clears it): the value as typed text, saved on Enter or when the
// box loses focus through POST /api/products/:id/quick (collections/Products/endpoints); Esc puts the old value back.
// «Зберігаємо…» / «Збережено» / the error show in a line of fixed height and the box's width under it (no layout jump;
// a long server error is cut with «…», whole in its title and a toast). Stock 0 / low is tinted red / amber. Stock is sent with the number the row showed (stockBase), so an order placed meanwhile is not undone;
// the answer's stock (after that merge) becomes the shown one. Uses lib/products/quickPrice, utilities/api, @payloadcms/ui.
'use client'

import { toast } from '@payloadcms/ui'
import React, { useRef, useState } from 'react'

import { OLD_PRICE_MESSAGE, parseHryvnias, parseStock } from '@/lib/products/quickPrice'
import { LOW_STOCK } from '@/lib/stock'
import { api } from '@/utilities/api'

type Kind = 'price' | 'compareAt' | 'stock'
type Props = { id: number; kind: Kind; value: number; label: string }
type State = 'idle' | 'saving' | 'saved' | 'error'

/** Kopecks as the box shows them: «912», «912,50». */
const priceText = (kop: number) =>
  kop % 100 ? (kop / 100).toFixed(2).replace('.', ',') : String(kop / 100)

const textOf = (kind: Kind, v: number) =>
  kind === 'stock' ? String(v) : kind === 'compareAt' && !v ? '' : priceText(v)

/** The typed text as the value to send (kopecks / pieces; an empty old price = 0, none), null when wrong. */
const parse = (kind: Kind, text: string) =>
  kind === 'stock'
    ? parseStock(text)
    : kind === 'compareAt' && !text.trim()
      ? 0
      : parseHryvnias(text)

/** A wrong value: a short line under the box (it is as wide as the box), the full hint in its title. */
const INVALID = {
  price: { short: 'Напр. 912', full: 'Ціна в гривнях, напр. 912 або 912,50' },
  compareAt: { short: 'Напр. 1200', full: 'Стара ціна в гривнях або порожньо — без старої ціни' },
  stock: { short: 'Ціле, від 0', full: 'Залишок — ціле число від 0' },
}

export function QuickInput({ id, kind, value, label }: Props) {
  const [saved, setSaved] = useState(value)
  const [text, setText] = useState(() => textOf(kind, value))
  const [state, setState] = useState<State>('idle')
  const [message, setMessage] = useState({ short: '', full: '' })
  // Esc blurs the box too: its blur must not save the text typed before Esc (state isn't updated yet then)
  const cancelled = useRef(false)

  async function save() {
    if (cancelled.current) {
      cancelled.current = false
      return
    }
    const next = parse(kind, text)
    if (next === saved) {
      setText(textOf(kind, saved))
      return
    }
    if (next == null) {
      setState('error')
      setMessage(INVALID[kind])
      return
    }
    setState('saving')
    try {
      const r = await api<{ price: number; compareAt: number | null; stock: number }>(
        `/api/products/${id}/quick`,
        kind === 'price'
          ? { price: next }
          : kind === 'compareAt'
            ? { compareAt: next }
            : { stock: next, stockBase: saved },
      )
      const v = kind === 'price' ? r.price : kind === 'compareAt' ? (r.compareAt ?? 0) : r.stock
      setSaved(v)
      setText(textOf(kind, v))
      setState('saved')
      setMessage({ short: '', full: '' })
    } catch (e) {
      const m = (e as Error).message || 'Не вдалося зберегти'
      setState('error')
      // the old price box is narrow: its rule in two words under it, whole in the title
      setMessage({ short: m === OLD_PRICE_MESSAGE ? 'Не вище ціни' : m, full: m })
      // the old price rule is said under the box already (whole in its title): no second message
      if (m !== OLD_PRICE_MESSAGE) toast.error(m)
    }
  }

  const tone =
    kind === 'stock' ? (saved <= 0 ? ' is-bad' : saved <= LOW_STOCK ? ' is-warn' : '') : ''
  return (
    <span className={`products-list__quick is-${kind}`} onClick={(e) => e.stopPropagation()}>
      <input
        aria-invalid={state === 'error' || undefined}
        aria-label={label}
        className={`op-input${tone}`}
        disabled={state === 'saving'}
        inputMode={kind === 'stock' ? 'numeric' : 'decimal'}
        onBlur={save}
        onChange={(e) => {
          setText(e.target.value)
          if (state !== 'saving') setState('idle')
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            cancelled.current = true
            setText(textOf(kind, saved))
            setState('idle')
            e.currentTarget.blur()
          }
        }}
        placeholder={kind === 'compareAt' ? '—' : undefined}
        value={text}
      />
      {kind !== 'stock' && <span aria-hidden>₴</span>}
      <small
        aria-live="polite"
        className={`products-list__state is-${state}`}
        title={state === 'error' ? message.full : undefined}
      >
        {state === 'saving'
          ? 'Зберігаємо…'
          : state === 'saved'
            ? 'Збережено'
            : state === 'error'
              ? message.short
              : ''}
      </small>
    </span>
  )
}
