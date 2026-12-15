// The order panel's Nova Poshta branch picker: shown in «Доставка» when the order's address isn't from the carrier's
// directory (typed by hand, an old or a phone order), so a ТТН can't be made. City search → branch (or postomat)
// search through the checkout's directory API (GET /next/delivery), then «Зберегти відділення» → the manage action
// setBranch (collections/Orders/endpoints/manage). Uses ./shared Label.
'use client'

import React, { useEffect, useState } from 'react'

import { Label, type Act } from './shared'

type Item = { id: string; name: string; hint?: string }

/** Directory lookups, debounced; [] while the query is short. */
function useLookup(url: string | null) {
  const [list, setList] = useState<Item[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    if (!url) return
    const t = window.setTimeout(async () => {
      try {
        const r = await fetch(url, { cache: 'no-store' })
        const d = await r.json()
        if (Array.isArray(d)) {
          setList(d.slice(0, 8))
          setError('')
        } else setError(d?.error ?? 'Нова Пошта не відповіла')
      } catch {
        setError('Нова Пошта не відповіла')
      }
    }, 300)
    return () => window.clearTimeout(t)
  }, [url])
  return { list: url ? list : [], error }
}

export function BranchPicker({
  act,
  busy,
  postomat,
}: {
  act: Act
  busy: string
  postomat: boolean
}) {
  const [cityQ, setCityQ] = useState('')
  const [city, setCity] = useState<Item | null>(null)
  const [pointQ, setPointQ] = useState('')
  const [point, setPoint] = useState<Item | null>(null)
  const cities = useLookup(
    !city && cityQ.trim().length >= 2
      ? `/next/delivery?carrier=np&list=cities&q=${encodeURIComponent(cityQ.trim())}`
      : null,
  )
  const points = useLookup(
    city && !point
      ? `/next/delivery?carrier=np&list=points&city=${encodeURIComponent(city.id)}&type=${postomat ? 'postomat' : 'branch'}&q=${encodeURIComponent(pointQ.trim())}`
      : null,
  )
  const pick = (items: Item[], onPick: (i: Item) => void) => (
    <ul className="op-picker">
      {items.map((i) => (
        <li key={i.id}>
          <button onClick={() => onPick(i)} type="button">
            {i.name}
            {i.hint && <small> · {i.hint}</small>}
          </button>
        </li>
      ))}
    </ul>
  )
  return (
    <div className="op-ttn op-branch">
      <p className="op-note op-note--warn">
        Адресу в замовленні вписано вручну, а не вибрано з довідника Нової Пошти — ТТН так не
        створити. Оберіть місто й {postomat ? 'поштомат' : 'відділення'}:
      </p>
      <div className="op-fields">
        <label>
          Місто
          <input
            className="op-input"
            onChange={(e) => {
              setCityQ(e.target.value)
              setCity(null)
              setPoint(null)
            }}
            placeholder="Почніть вводити назву"
            value={city ? city.name : cityQ}
          />
        </label>
        {city && (
          <label>
            {postomat ? 'Поштомат' : 'Відділення'}
            <input
              className="op-input"
              onChange={(e) => {
                setPointQ(e.target.value)
                setPoint(null)
              }}
              placeholder="Номер або вулиця"
              value={point ? point.name : pointQ}
            />
          </label>
        )}
      </div>
      {!city && pick(cities.list, (i) => setCity(i))}
      {city && !point && pick(points.list, (i) => setPoint(i))}
      {(cities.error || points.error) && <p className="op-muted">{cities.error || points.error}</p>}
      <div className="op-row">
        <button
          className="op-btn op-btn--primary"
          disabled={!!busy || !city || !point}
          onClick={() =>
            city &&
            point &&
            act(
              'setBranch',
              { cityRef: city.id, city: city.name, pointRef: point.id, point: point.name },
              true,
              'Відділення збережено',
            )
          }
          type="button"
        >
          <Label busy={busy === 'setBranch'} idle="Зберегти відділення" working="Зберігаємо…" />
        </button>
      </div>
    </div>
  )
}
