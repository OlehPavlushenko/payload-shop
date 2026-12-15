// «Варіанти» in the product form, the Shopify way (a UI field of products): up to three options with their values
// as chips (Об’єм: 250 мл · 500 мл; Колір: Білий · Чорний), and a table of every combination — on sale or not,
// price, old (crossed-out) price, stock and SKU — with «Ціна для всіх» / «Залишок для всіх» to fill the column.
// «Зберегти варіанти» stores it all at once through /api/products/:id/variant-matrix (collections/Products/
// variantsEndpoint: the plugin's variant types, options and variants behind) and reloads the form. The stock column
// counts as a change to what was loaded (an order placed meanwhile isn't undone). A new product
// must be saved first. Uses @payloadcms/ui (useDocumentInfo, toast) and the shared admin controls (ui/controls.scss).
'use client'

import { toast, useDocumentInfo } from '@payloadcms/ui'
import React, { useEffect, useMemo, useState } from 'react'

import '../ui/controls.scss'
import './index.scss'

type Option = { name: string; values: string[] }
type Cell = { price: string; compareAt: string; inventory: string; sku: string; active: boolean }
type Variant = {
  values: string[]
  price: number
  compareAt: number | null
  inventory: number
  sku: string
  active: boolean
}

const keyOf = (values: string[]) => values.map((v) => v.trim().toLowerCase()).join(' / ')
const toUah = (kop?: number | null) => (kop ? String(kop / 100).replace('.', ',') : '')
const toKop = (s: string) =>
  Math.round(
    Number(
      String(s)
        .replace(',', '.')
        .replace(/[^\d.]/g, ''),
    ) * 100,
  ) || 0

function combos(options: Option[]): string[][] {
  return options
    .reduce<string[][]>((acc, o) => acc.flatMap((c) => o.values.map((v) => [...c, v])), [[]])
    .filter((c) => c.length === options.length && c.length > 0)
}

export const VariantsEditor: React.FC = () => {
  const { id } = useDocumentInfo()
  const [options, setOptions] = useState<Option[]>([])
  const [cells, setCells] = useState<Record<string, Cell>>({})
  const [basePrice, setBasePrice] = useState(0)
  // A product that already sells variants: a new combination starts switched off (no surprise variants on save)
  const [hadVariants, setHadVariants] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [fill, setFill] = useState({ price: '', inventory: '' })
  // The stock each row showed when loaded: sent back, so the server applies the typed number as a change to it
  const [bases, setBases] = useState<Record<string, number>>({})

  useEffect(() => {
    if (!id) return
    fetch(`/api/products/${id}/variant-matrix`, { credentials: 'include' })
      .then((r) => r.json())
      .then((d: { options: Option[]; variants: Variant[]; basePrice: number }) => {
        setOptions(d.options ?? [])
        setBasePrice(d.basePrice ?? 0)
        const c: Record<string, Cell> = {}
        for (const v of d.variants ?? []) {
          c[keyOf(v.values)] = {
            price: toUah(v.price),
            compareAt: toUah(v.compareAt),
            inventory: String(v.inventory ?? 0),
            sku: v.sku ?? '',
            active: v.active,
          }
        }
        setCells(c)
        setBases(
          Object.fromEntries((d.variants ?? []).map((v) => [keyOf(v.values), v.inventory ?? 0])),
        )
        setHadVariants((d.variants ?? []).length > 0)
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
  }, [id])

  const rows = useMemo(() => combos(options), [options])
  const cell = (values: string[]): Cell =>
    cells[keyOf(values)] ?? {
      price: toUah(basePrice),
      compareAt: '',
      inventory: '0',
      sku: '',
      active: !hadVariants,
    }
  const setCell = (values: string[], patch: Partial<Cell>) =>
    setCells((c) => ({ ...c, [keyOf(values)]: { ...cell(values), ...patch } }))

  const setOption = (i: number, patch: Partial<Option>) =>
    setOptions((o) => o.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const addValue = (i: number) => {
    const v = (drafts[i] ?? '').trim()
    if (!v || options[i].values.some((x) => x.toLowerCase() === v.toLowerCase())) return
    setOption(i, { values: [...options[i].values, v] })
    setDrafts((d) => ({ ...d, [i]: '' }))
  }

  async function save() {
    setSaving(true)
    try {
      const body = {
        options,
        rows: rows.map((values) => {
          const c = cell(values)
          return {
            values,
            price: toKop(c.price),
            compareAt: c.compareAt ? toKop(c.compareAt) : null,
            inventory: Number(c.inventory) || 0,
            inventoryBase: bases[keyOf(values)] ?? null,
            sku: c.sku,
            active: c.active,
          }
        }),
      }
      const r = await fetch(`/api/products/${id}/variant-matrix`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const d = await r.json()
      if (!d.ok) throw new Error(d.message)
      toast.success(`Варіанти збережено: ${d.saved}`)
      window.location.reload()
    } catch (e) {
      toast.error((e as Error).message || 'Не вдалося зберегти')
      setSaving(false)
    }
  }

  if (!id)
    return (
      <p className="op-note">
        Збережіть товар — тоді тут можна додати варіанти (розмір, колір, об’єм…).
      </p>
    )
  // While loading, the editor's frame at its empty size holds the place (the fields below don't jump)
  if (!loaded) {
    return (
      <div aria-busy className="variants-editor variants-editor--loading">
        <p className="op-muted">Завантаження варіантів…</p>
      </div>
    )
  }

  return (
    <div className="variants-editor">
      <div className="variants-editor__head">
        <h3>Варіанти</h3>
        <p className="op-muted">
          Якщо товар буває різного розміру, кольору чи об’єму. Без варіантів діють ціна й залишок
          вище.
        </p>
      </div>

      {options.map((o, i) => (
        <div className="variants-editor__option" key={i}>
          <input
            aria-label="Назва опції"
            className="op-input variants-editor__name"
            onChange={(e) => setOption(i, { name: e.target.value })}
            placeholder="Напр. Об’єм"
            value={o.name}
          />
          <div className="variants-editor__values">
            {o.values.map((v) => (
              <span className="variants-editor__chip" key={v}>
                {v}
                <button
                  aria-label={`Прибрати ${v}`}
                  onClick={() => setOption(i, { values: o.values.filter((x) => x !== v) })}
                  type="button"
                >
                  ×
                </button>
              </span>
            ))}
            <input
              aria-label="Нове значення"
              className="op-input variants-editor__add"
              onBlur={() => addValue(i)}
              onChange={(e) => setDrafts((d) => ({ ...d, [i]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault()
                  addValue(i)
                }
              }}
              placeholder="+ значення, Enter"
              value={drafts[i] ?? ''}
            />
          </div>
          <button
            className="op-mini"
            onClick={() => setOptions((x) => x.filter((_, j) => j !== i))}
            type="button"
          >
            прибрати опцію
          </button>
        </div>
      ))}
      {options.length < 3 && (
        <button
          className="op-btn"
          onClick={() => setOptions((x) => [...x, { name: '', values: [] }])}
          type="button"
        >
          + Додати опцію (розмір, колір, об’єм…)
        </button>
      )}

      {rows.length > 0 && (
        <>
          <div className="variants-editor__fill">
            <span className="op-muted">Для всіх:</span>
            <input
              className="op-input"
              onChange={(e) => setFill((f) => ({ ...f, price: e.target.value }))}
              placeholder="ціна, ₴"
              value={fill.price}
            />
            <button
              className="op-btn op-btn--ghost"
              disabled={!fill.price}
              onClick={() => rows.forEach((v) => setCell(v, { price: fill.price }))}
              type="button"
            >
              Ціна для всіх
            </button>
            <input
              className="op-input"
              onChange={(e) => setFill((f) => ({ ...f, inventory: e.target.value }))}
              placeholder="залишок, шт."
              value={fill.inventory}
            />
            <button
              className="op-btn op-btn--ghost"
              disabled={!fill.inventory}
              onClick={() => rows.forEach((v) => setCell(v, { inventory: fill.inventory }))}
              type="button"
            >
              Залишок для всіх
            </button>
          </div>
          <div className="variants-editor__scroll">
            <table>
              <thead>
                <tr>
                  <th>Продається</th>
                  <th>Варіант</th>
                  <th>Ціна, ₴</th>
                  <th>Стара ціна, ₴</th>
                  <th>Залишок</th>
                  <th>Артикул</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((values) => {
                  const c = cell(values)
                  return (
                    <tr className={c.active ? '' : 'is-off'} key={keyOf(values)}>
                      <td>
                        <input
                          aria-label="Продається"
                          checked={c.active}
                          onChange={(e) => setCell(values, { active: e.target.checked })}
                          type="checkbox"
                        />
                      </td>
                      <td className="variants-editor__label">{values.join(' / ')}</td>
                      <td>
                        <input
                          className="op-input"
                          inputMode="decimal"
                          onChange={(e) => setCell(values, { price: e.target.value })}
                          value={c.price}
                        />
                      </td>
                      <td>
                        <input
                          className="op-input"
                          inputMode="decimal"
                          onChange={(e) => setCell(values, { compareAt: e.target.value })}
                          placeholder="—"
                          value={c.compareAt}
                        />
                      </td>
                      <td>
                        <input
                          className="op-input"
                          inputMode="numeric"
                          onChange={(e) => setCell(values, { inventory: e.target.value })}
                          value={c.inventory}
                        />
                      </td>
                      <td>
                        <input
                          className="op-input"
                          onChange={(e) => setCell(values, { sku: e.target.value })}
                          value={c.sku}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {(options.length > 0 || rows.length > 0) && (
        <p className="op-row">
          <button
            className="op-btn op-btn--primary"
            disabled={saving || options.some((o) => !o.name.trim() || !o.values.length)}
            onClick={save}
            type="button"
          >
            {saving ? 'Зберігаємо…' : 'Зберегти варіанти'}
          </button>
          <span className="op-muted">
            {rows.filter((v) => cell(v).active).length} з {rows.length} комбінацій у продажу.
            Зберігаються одразу, окремо від кнопки «Опублікувати».
          </span>
        </p>
      )}
    </div>
  )
}
