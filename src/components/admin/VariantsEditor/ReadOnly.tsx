'use client'
// «Варіанти» for read-only staff and a deleted product (./index.tsx renders it): the variants as text — what sells, at
// what price and how many are left; on phones the same cards as the editor (./index.scss). Client component.
import React from 'react'

export type Cell = {
  price: string
  compareAt: string
  inventory: string
  sku: string
  gtin: string
  active: boolean
}
export const keyOf = (values: string[]) => values.map((v) => v.trim().toLowerCase()).join(' / ')

/** Read-only staff: the variants as text — what sells, at what price and how many are left. */
export function VariantsReadOnly({
  rows,
  cell,
}: {
  rows: string[][]
  cell: (v: string[]) => Cell
}) {
  const uah = (s: string) => (s ? `${s} ₴` : '—')
  return (
    <div className="variants-editor variants-editor--readonly">
      <div className="variants-editor__head">
        <h3>Варіанти</h3>
        <p className="op-muted">
          {rows.length
            ? 'Тут лише перегляд — варіанти змінює контент-менеджер.'
            : 'У товару немає варіантів: діють ціна й залишок вище.'}
        </p>
      </div>
      {rows.length > 0 && (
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
                    <td data-label="Продається">{c.active ? 'Продається' : 'Не продається'}</td>
                    <td className="variants-editor__label" data-label="Варіант">
                      {values.join(' / ')}
                    </td>
                    <td data-label="Ціна, ₴">{uah(c.price)}</td>
                    <td data-label="Стара ціна, ₴">{uah(c.compareAt)}</td>
                    <td data-label="Залишок">{c.inventory}</td>
                    <td data-label="Штрихкод">{c.gtin || '—'}</td>
                    <td data-label="Артикул">{c.sku || '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
