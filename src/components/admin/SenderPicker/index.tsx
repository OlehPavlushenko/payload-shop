// «Звідки відправляємо» in the admin (a UI field in the CheckoutSettings global's novaPoshta group): pick the
// shop's Nova Poshta city, then its branch, from the carrier directory (/next/delivery); the choice is written
// into the group's city / point / cityRef / pointRef fields, saved with the global. Also shows the API key's
// sender account. Uses @payloadcms/ui useField and the shared admin controls (ui/controls.scss).
'use client'

import { useField } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import '../ui/controls.scss'

type Place = { id: string; name: string; hint?: string }

function Search({
  label,
  url,
  onPick,
  placeholder,
}: {
  label: string
  url: (q: string) => string | null
  onPick: (p: Place) => void
  placeholder: string
}) {
  const [q, setQ] = useState('')
  const [list, setList] = useState<Place[]>([])
  // Too short to ask: the old matches go (adjusted while rendering, not in an effect)
  if (!url(q.trim()) && list.length) setList([])
  useEffect(() => {
    const target = url(q.trim())
    if (!target) return
    const t = setTimeout(async () => {
      try {
        const r = await fetch(target)
        const d = await r.json()
        setList(Array.isArray(d) ? d.slice(0, 12) : [])
      } catch {
        setList([])
      }
    }, 250)
    return () => clearTimeout(t)
  }, [q, url])
  return (
    <label className="sender-picker__search">
      {label}
      <input
        className="op-input"
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        value={q}
      />
      {list.length > 0 && (
        <ul className="sender-picker__list">
          {list.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => {
                  onPick(p)
                  setQ('')
                  setList([])
                }}
                type="button"
              >
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </label>
  )
}

export const SenderPicker: React.FC = () => {
  const city = useField<string>({ path: 'novaPoshta.city' })
  const cityRef = useField<string>({ path: 'novaPoshta.cityRef' })
  const point = useField<string>({ path: 'novaPoshta.point' })
  const pointRef = useField<string>({ path: 'novaPoshta.pointRef' })
  const [editing, setEditing] = useState(false)
  const [pickedCity, setPickedCity] = useState<Place | null>(null)

  const cityUrl = React.useCallback(
    (q: string) =>
      q.length >= 2 ? `/next/delivery?carrier=np&list=cities&q=${encodeURIComponent(q)}` : null,
    [],
  )
  const pointUrl = React.useCallback(
    (q: string) =>
      pickedCity
        ? `/next/delivery?carrier=np&list=points&city=${pickedCity.id}&type=branch&q=${encodeURIComponent(q)}`
        : null,
    [pickedCity],
  )

  return (
    <div className="sender-picker">
      {!editing ? (
        <p className="op-row">
          <span>
            {point.value
              ? `${city.value}, ${point.value}`
              : 'Відділення відправлення ще не обрано.'}
          </span>
          <button className="op-btn" onClick={() => setEditing(true)} type="button">
            {point.value ? 'Змінити' : 'Обрати відділення'}
          </button>
        </p>
      ) : !pickedCity ? (
        <Search
          label="Місто відправлення"
          onPick={setPickedCity}
          placeholder="Почніть вводити"
          url={cityUrl}
        />
      ) : (
        <div>
          <p className="op-muted">
            {pickedCity.name} ·{' '}
            <button className="op-mini" onClick={() => setPickedCity(null)} type="button">
              інше місто
            </button>
          </p>
          <Search
            label="Відділення"
            onPick={(p) => {
              city.setValue(pickedCity.name)
              cityRef.setValue(pickedCity.id)
              point.setValue(p.name)
              pointRef.setValue(p.id)
              setEditing(false)
              setPickedCity(null)
            }}
            placeholder="Номер або вулиця"
            url={pointUrl}
          />
        </div>
      )}
      <style>{`
        .sender-picker { margin-bottom: 16px; }
        .sender-picker__search { display: grid; gap: 6px; position: relative; max-width: 520px; font-size: 13px; }
        .sender-picker__list { position: absolute; top: 100%; left: 0; right: 0; z-index: 10; margin: 4px 0 0; padding: 4px; list-style: none; background: var(--theme-elevation-0); border: 1px solid var(--theme-elevation-150); border-radius: 8px; box-shadow: 0 10px 30px rgb(0 0 0 / .15); max-height: 280px; overflow: auto; }
        .sender-picker__list button { width: 100%; text-align: left; border: 0; background: none; padding: 8px 10px; border-radius: 6px; cursor: pointer; color: var(--theme-text); font: inherit; }
        .sender-picker__list button:hover { background: var(--theme-elevation-100); }
      `}</style>
    </div>
  )
}
