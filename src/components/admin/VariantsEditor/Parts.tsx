// Pieces of the variants editor (./index): the options with their values as chips (add on Enter / comma, remove
// with ×, up to three options) and the table of combinations (on sale, price, old price, stock, SKU; an old price
// not above the price and a SKU used twice are marked). Client components; state stays in ./index.
'use client'

import React from 'react'

import { GTIN_WRONG, wrongGtin } from '@/lib/gtin'
import { isDuplicateSku } from '@/lib/variantSku'

import { keyOf, type Cell } from './ReadOnly'

export type Option = { name: string; values: string[] }

/** The options (Об’єм, Колір…) with their values as chips, «прибрати опцію» and «+ Додати опцію». */
export function OptionsEditor({
  options,
  setOptions,
  setOption,
  drafts,
  setDrafts,
  addValue,
}: {
  options: Option[]
  setOptions: React.Dispatch<React.SetStateAction<Option[]>>
  setOption: (i: number, patch: Partial<Option>) => void
  drafts: Record<number, string>
  setDrafts: React.Dispatch<React.SetStateAction<Record<number, string>>>
  addValue: (i: number) => void
}) {
  return (
    <>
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
    </>
  )
}

/** Every combination: on sale, price, old price, stock, barcode and SKU. */
export function VariantsTable({
  rows,
  cell,
  setCell,
  oldNotHigher,
  dups,
}: {
  rows: string[][]
  cell: (values: string[]) => Cell
  setCell: (values: string[], patch: Partial<Cell>) => void
  oldNotHigher: (c: Cell) => boolean
  dups: Set<string>
}) {
  return (
    <div className="variants-editor__scroll">
      <table>
        <thead>
          <tr>
            <th>Продаж</th>
            <th>Варіант</th>
            <th>Ціна, ₴</th>
            <th>Стара ціна, ₴</th>
            <th>Залишок</th>
            <th>Штрихкод</th>
            <th>Артикул</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((values) => {
            const c = cell(values)
            return (
              <tr className={c.active ? '' : 'is-off'} key={keyOf(values)}>
                <td data-label="Продається">
                  <label className="variants-editor__sold">
                    <input
                      aria-label="Продається"
                      checked={c.active}
                      onChange={(e) => setCell(values, { active: e.target.checked })}
                      type="checkbox"
                    />
                    <span>Продається</span>
                  </label>
                </td>
                <td className="variants-editor__label" data-label="Варіант">
                  {values.join(' / ')}
                </td>
                <td data-label="Ціна, ₴">
                  <input
                    aria-label="Ціна, ₴"
                    className="op-input"
                    inputMode="decimal"
                    onChange={(e) => setCell(values, { price: e.target.value })}
                    value={c.price}
                  />
                </td>
                <td data-label="Стара ціна, ₴">
                  <input
                    aria-label="Стара ціна, ₴"
                    className={`op-input${oldNotHigher(c) ? ' is-warn' : ''}`}
                    inputMode="decimal"
                    onChange={(e) => setCell(values, { compareAt: e.target.value })}
                    placeholder="—"
                    title={
                      oldNotHigher(c)
                        ? 'Не більша за ціну — на сайті не покажеться закресленою'
                        : undefined
                    }
                    value={c.compareAt}
                  />
                </td>
                <td data-label="Залишок">
                  <input
                    aria-label="Залишок"
                    className="op-input"
                    inputMode="numeric"
                    onChange={(e) => setCell(values, { inventory: e.target.value })}
                    value={c.inventory}
                  />
                </td>
                <td data-label="Штрихкод">
                  <input
                    aria-label="Штрихкод"
                    aria-invalid={wrongGtin(c.gtin)}
                    className={`op-input${wrongGtin(c.gtin) ? ' is-error' : ''}`}
                    inputMode="numeric"
                    onChange={(e) => setCell(values, { gtin: e.target.value })}
                    placeholder="—"
                    title={wrongGtin(c.gtin) ? GTIN_WRONG : undefined}
                    value={c.gtin}
                  />
                </td>
                <td data-label="Артикул">
                  <input
                    aria-label="Артикул"
                    className={`op-input${isDuplicateSku(dups, c.sku) ? ' is-error' : ''}`}
                    onChange={(e) => setCell(values, { sku: e.target.value })}
                    title={
                      isDuplicateSku(dups, c.sku)
                        ? 'Такий артикул уже є в іншого варіанта'
                        : undefined
                    }
                    value={c.sku}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

type Fill = { price: string; compareAt: string; inventory: string }

/** «Для всіх: ціна · стара ціна · залишок → Застосувати до всіх». */
export function FillRow({
  fill,
  setFill,
  applyFill,
}: {
  fill: Fill
  setFill: React.Dispatch<React.SetStateAction<Fill>>
  applyFill: () => void
}) {
  return (
    <div className="variants-editor__fill">
      <span className="op-muted">Для всіх:</span>
      <input
        aria-label="Ціна для всіх, ₴"
        className="op-input"
        id="variants-fill-price"
        inputMode="decimal"
        onChange={(e) => setFill((f) => ({ ...f, price: e.target.value }))}
        placeholder="ціна, ₴"
        value={fill.price}
      />
      <input
        aria-label="Стара ціна для всіх, ₴"
        className="op-input"
        inputMode="decimal"
        onChange={(e) => setFill((f) => ({ ...f, compareAt: e.target.value }))}
        placeholder="стара ціна, ₴"
        value={fill.compareAt}
      />
      <input
        aria-label="Залишок для всіх"
        className="op-input"
        inputMode="numeric"
        onChange={(e) => setFill((f) => ({ ...f, inventory: e.target.value }))}
        placeholder="залишок, шт."
        value={fill.inventory}
      />
      {/* Always a live button (a pale disabled one read as an empty box): nothing typed → the cursor goes to the price */}
      <button className="op-btn" onClick={applyFill} type="button">
        Застосувати до всіх
      </button>
    </div>
  )
}
