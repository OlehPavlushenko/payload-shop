// A product photo's row in the admin gallery, collapsed: a small thumbnail, «Фото N» and the file name, instead of
// «Gallery 01» (the rows open on click to change the photo or tie it to a variant). Client component; reads the
// row with @payloadcms/ui useRowLabel and the photo from /api/media/<id>.
'use client'

import { useRowLabel } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

type Media = { url?: string; filename?: string; sizes?: { thumbnail?: { url?: string } } }

export const GalleryRowLabel: React.FC = () => {
  const { data, rowNumber } = useRowLabel<{ image?: number | Media | null }>()
  const [media, setMedia] = useState<Media | null>(typeof data?.image === 'object' ? data.image : null)

  useEffect(() => {
    if (typeof data?.image !== 'number') return
    let live = true
    fetch(`/api/media/${data.image}?depth=0`, { credentials: 'include' })
      .then((r) => r.json())
      .then((m: Media) => live && setMedia(m))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [data?.image])

  const src = media?.sizes?.thumbnail?.url || media?.url
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="" src={src} style={{ width: 32, height: 32, objectFit: 'cover', borderRadius: 6, background: 'var(--theme-elevation-100)' }} />
      ) : (
        <span style={{ width: 32, height: 32, borderRadius: 6, background: 'var(--theme-elevation-100)' }} />
      )}
      <span>
        Фото {(rowNumber ?? 0) + 1}
        {media?.filename && <span style={{ color: 'var(--theme-elevation-500)', marginLeft: 8, fontSize: 12 }}>{media.filename}</span>}
      </span>
    </span>
  )
}
