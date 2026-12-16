// The «Фото» column of the products list: the main photo as a small square thumbnail (and «+N» for the rest)
// instead of Payload's «2 Фото» («+N» is hidden on phones: (payload)/custom.scss). A populated image with its URL shows at once; a bare id or an image without its URL
// (the list selects only some fields) is looked up once (REST); until then a grey square of the same size (no jump). Client component for Payload's list Cell; utilities/sizedImage.
'use client'

import type { DefaultCellComponentProps } from 'payload'
import React, { useEffect, useState } from 'react'

import { sizedImage } from '@/utilities/sizedImage'

type Row = { image?: number | { id?: number; url?: string | null; alt?: string | null } | null }

export function GalleryCell({ cellData }: DefaultCellComponentProps) {
  const rows = Array.isArray(cellData) ? (cellData as Row[]) : []
  const first = rows[0]?.image
  const given = first && typeof first === 'object' ? first.url : null
  // A bare id, or a populated image the list loaded without its URL
  const id = given
    ? null
    : typeof first === 'number'
      ? first
      : first && typeof first === 'object'
        ? (first.id ?? null)
        : null
  const [fetched, setFetched] = useState<string | null>(null)
  useEffect(() => {
    if (id == null) return
    let live = true
    fetch(`/api/media/${id}?depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { url?: string; filename?: string } | null) => {
        // url is computed on read; the file name is the fallback
        const u = d?.url || (d?.filename ? `/api/media/file/${d.filename}` : null)
        if (live && u) setFetched(u.replace(/^https?:\/\/[^/]+/, ''))
      })
      .catch(() => null)
    return () => {
      live = false
    }
  }, [id])
  const url = given || fetched
  return (
    <span style={{ alignItems: 'center', display: 'inline-flex', gap: 8 }}>
      <span
        style={{
          background: 'var(--theme-elevation-100)',
          borderRadius: 8,
          display: 'block',
          flexShrink: 0,
          height: 44,
          overflow: 'hidden',
          width: 44,
        }}
      >
        {url && (
          // eslint-disable-next-line @next/next/no-img-element -- a 96 px optimised thumbnail
          <img
            alt=""
            height={44}
            src={sizedImage(url, 96)}
            style={{ height: '100%', objectFit: 'cover', width: '100%' }}
            width={44}
          />
        )}
      </span>
      {rows.length > 1 && (
        <span
          className="gallery-cell__more"
          style={{ color: 'var(--theme-elevation-500)', fontSize: 12 }}
        >
          +{rows.length - 1}
        </span>
      )}
    </span>
  )
}
