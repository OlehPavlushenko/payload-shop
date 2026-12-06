// «Характеристики» on the product page: the product's own name / value rows (Products.specs — the shop's
// metafields for managers) as a two-column table, rows grouped under their «Група» headings in the order they
// first appear; rows without a value are skipped, nothing renders without any. Server component.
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
      <div className="mx-auto max-w-3xl">
        <h2 className="mb-6 text-2xl leading-tight text-heading md:text-[32px]" id="specs-title">
          Характеристики
        </h2>
        <div className="grid gap-8">
          {groups.map((g) => (
            <div key={g.name || '_'}>
              {g.name && <h3 className="mb-2 font-sans text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">{g.name}</h3>}
              <dl className="divide-y divide-border border-y border-border text-[15px]">
                {g.rows.map((r, i) => (
                  <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-3" key={r.id ?? i}>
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
