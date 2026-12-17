// A product photo's row in the admin gallery, collapsed: a small thumbnail, «Фото N» (or «Відео N» with a ▶ badge
// when the row carries a video; the thumbnail is then its cover) and the file name, instead of «Gallery 01» (the
// rows open on click to change the photo or tie it to a variant). Client component; reads the row with
// @payloadcms/ui useRowLabel and the files from /api/media/<id>.
'use client'

import { useRowLabel } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

type Media = { url?: string; filename?: string; sizes?: { thumbnail?: { url?: string } } }
type Ref = number | Media | null | undefined

/** The media doc of a row field: populated already, or fetched by id. */
function useMedia(ref: Ref) {
  // The last file fetched by id; a populated row needs no fetch
  const [fetched, setFetched] = useState<Media | null>(null)
  useEffect(() => {
    if (typeof ref !== 'number') return
    let live = true
    fetch(`/api/media/${ref}?depth=0`, { credentials: 'include' })
      .then((r) => r.json())
      .then((m: Media) => live && setFetched(m))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [ref])
  return typeof ref === 'object' ? ref : fetched
}

export const GalleryRowLabel: React.FC = () => {
  const { data, rowNumber } = useRowLabel<{ image?: Ref; video?: Ref }>()
  const image = useMedia(data?.image)
  const video = useMedia(data?.video)
  const isVideo = data?.video != null

  const src = image?.sizes?.thumbnail?.url || image?.url
  const name = (isVideo ? video?.filename : null) ?? image?.filename
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        minWidth: 0,
        maxWidth: '100%',
      }}
    >
      <span style={{ position: 'relative', width: 32, height: 32, flexShrink: 0 }}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            src={src}
            style={{
              width: 32,
              height: 32,
              objectFit: 'cover',
              borderRadius: 6,
              background: 'var(--theme-elevation-100)',
              display: 'block',
            }}
          />
        ) : (
          <span
            style={{
              display: 'block',
              width: 32,
              height: 32,
              borderRadius: 6,
              background: 'var(--theme-elevation-100)',
            }}
          />
        )}
        {isVideo && (
          <span
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              borderRadius: 6,
              background: 'rgb(0 0 0 / 0.35)',
              color: '#fff',
              fontSize: 11,
            }}
          >
            ▶
          </span>
        )}
      </span>
      {/* one line: a long file name ends with «…» instead of breaking mid-word */}
      <span
        style={{
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {isVideo ? 'Відео' : 'Фото'} {(rowNumber ?? 0) + 1}
        {name && (
          <span style={{ color: 'var(--theme-elevation-500)', marginLeft: 8, fontSize: 12 }}>
            {name}
          </span>
        )}
      </span>
    </span>
  )
}
