// A single relationship column in admin lists (e.g. a category's «Розділ»): the related document's title. Payload's
// own cell expects a bare id and showed every row empty when the list came populated (an object); this one takes
// either — an object shows its title at once, an id is looked up once (REST, title only). Empty → «—».
// Client component for Payload's list Cell.
'use client'

import type { DefaultCellComponentProps } from 'payload'
import React, { useEffect, useState } from 'react'

type Doc = { id?: number | string; title?: string | null; name?: string | null }

const titleOf = (d: Doc) => d.title || d.name || (d.id != null ? `#${d.id}` : '—')

export function RelationCell({ cellData, field }: DefaultCellComponentProps) {
  const relationTo =
    'relationTo' in field && typeof field.relationTo === 'string' ? field.relationTo : null
  const id = typeof cellData === 'number' || typeof cellData === 'string' ? cellData : null
  const [loaded, setLoaded] = useState<string | null>(null)

  useEffect(() => {
    if (id == null || !relationTo) return
    let live = true
    fetch(`/api/${relationTo}/${id}?depth=0&select[title]=true&select[name]=true`, {
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Doc | null) => live && setLoaded(d ? titleOf(d) : `#${id}`))
      .catch(() => live && setLoaded(`#${id}`))
    return () => {
      live = false
    }
  }, [id, relationTo])

  if (cellData && typeof cellData === 'object') return <span>{titleOf(cellData as Doc)}</span>
  if (id == null) return <span style={{ color: 'var(--theme-elevation-400)' }}>—</span>
  return <span>{loaded ?? '…'}</span>
}
