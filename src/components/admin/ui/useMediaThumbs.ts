// Thumbnails of Media docs for admin tiles (the product gallery, «Картинка для соцмереж»): one REST request to
// /api/media for the ids not loaded yet; a failed id is marked `failed` so a tile can say so instead of waiting.
// Client hook: React state + fetch with the admin session.
'use client'

import { useEffect, useState } from 'react'

export type MediaThumb = {
  id: number
  /** the request for it failed */
  failed?: boolean
  url?: string
  filename?: string
  mimeType?: string
  alt?: string
  sizes?: { thumbnail?: { url?: string } }
}

/** A media id from an upload field's value (an id or a populated doc). */
export const mediaIdOf = (v: unknown): number | null =>
  typeof v === 'number' ? v : typeof v === 'object' && v ? ((v as MediaThumb).id ?? null) : null

/** The thumbnail (or the file) URL of a loaded doc. */
export const thumbSrc = (m?: MediaThumb) => m?.sizes?.thumbnail?.url || m?.url

export function useMediaThumbs(ids: (number | null)[]): Record<number, MediaThumb> {
  const [media, setMedia] = useState<Record<number, MediaThumb>>({})
  const missingKey = [...new Set(ids.filter((id): id is number => id != null && !media[id]))].join(
    ',',
  )

  useEffect(() => {
    if (!missingKey) return
    let live = true
    const wanted = missingKey.split(',').map(Number)
    const markFailed = (m: Record<number, MediaThumb>) => {
      const next = { ...m }
      for (const id of wanted) if (!next[id]) next[id] = { id, failed: true }
      return next
    }
    fetch(
      `/api/media?depth=0&limit=100&where[id][in]=${missingKey}&select[url]=true&select[filename]=true&select[mimeType]=true&select[alt]=true&select[sizes][thumbnail][url]=true`,
      { credentials: 'include' },
    )
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { docs?: MediaThumb[] }) => {
        if (!live) return
        setMedia((m) => {
          const next = { ...m }
          for (const doc of d.docs ?? []) next[doc.id] = doc
          return markFailed(next)
        })
      })
      .catch(() => live && setMedia(markFailed))
    return () => {
      live = false
    }
  }, [missingKey])

  return media
}
