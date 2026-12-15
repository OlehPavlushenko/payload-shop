// Above the plain categories table (/admin/collections/categories, «Таблицею»): a switch back to the tree
// «Деревом | Таблицею», so the table is a second view of «Категорії й бренди», not a dead end. The table stays
// for CSV import / export and bulk actions. Server component for the collection's admin.components.beforeList;
// next/link.
import Link from 'next/link'
import React from 'react'

const pill: React.CSSProperties = {
  alignItems: 'center',
  borderRadius: 999,
  display: 'inline-flex',
  fontSize: 13,
  fontWeight: 600,
  height: 32,
  padding: '0 14px',
  textDecoration: 'none',
}

export function CategoryViewSwitch() {
  return (
    <div
      style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}
    >
      <div
        aria-label="Вигляд"
        role="group"
        style={{
          background: 'var(--theme-elevation-50)',
          border: '1px solid var(--theme-elevation-150)',
          borderRadius: 999,
          display: 'inline-flex',
          gap: 2,
          padding: 3,
        }}
      >
        <Link href="/admin/catalog" style={{ ...pill, color: 'var(--theme-elevation-800)' }}>
          Деревом
        </Link>
        <span
          aria-current="page"
          style={{
            ...pill,
            background: 'var(--theme-elevation-900)',
            color: 'var(--theme-elevation-0)',
          }}
        >
          Таблицею
        </span>
      </div>
      <span style={{ color: 'var(--theme-elevation-500)', fontSize: 13 }}>
        Таблиця — для імпорту й експорту CSV («⋮») і масових змін. Порядок і розділи зручніше міняти
        деревом.
      </span>
    </div>
  )
}
