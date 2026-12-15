// «Характеристики» on the product page: the product's own name / value rows (Products.specs — the shop's
// metafields for managers) as a two-column table, rows grouped under their «Група» headings in the order they
// first appear (two groups side by side on desktop; the section lines up with the description, 1120 px); rows
// without a value are skipped, nothing renders without any. Server component.
import type { Product } from '@/payload-types'
import React from 'react'

export function ProductSpecs({ specs }: { specs: Product['specs'] }) {
  const rows = (specs ?? []).filter((r) => r.name?.trim() && r.value?.trim())
  if (!rows.length) return null
  const groups: { name: string; rows: typeof rows }[] = []
  for (const r of rows) {
    const g = r.group?.trim() || ''
    const at = groups.find((x) => x.name === g) ?? groups[groups.push({ name: g, rows: [] }) - 1]
    at.rows.push(r)
  }
  return (
    <section aria-labelledby="specs-title" className="container py-12 md:py-16">
      <div className="mx-auto max-w-280">
        <h2
          className="mb-6 text-[22px] leading-[1.15] text-heading md:text-[28px]"
          id="specs-title"
        >
          Характеристики
        </h2>
        <div
          className={
            groups.length > 1 ? 'grid gap-8 lg:grid-cols-2 lg:gap-x-12' : 'grid max-w-3xl gap-8'
          }
        >
          {groups.map((g) => (
            <div key={g.name || '_'}>
              {g.name && (
                <h3 className="mb-2 font-sans text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                  {g.name}
                </h3>
              )}
              <dl className="divide-y divide-border border-y border-border text-[15px]">
                {g.rows.map((r, i) => (
                  <div
                    className="grid grid-cols-[minmax(9.5rem,2fr)_minmax(0,3fr)] gap-4 py-3"
                    key={r.id ?? i}
                  >
                    <dt className="text-muted-foreground">{r.name}</dt>
                    <dd className="text-heading">
                      {r.value}
                      {r.unit ? ` ${r.unit}` : ''}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
