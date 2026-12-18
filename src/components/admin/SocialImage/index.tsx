// «Картинка для соцмереж» in a product's «Google і соцмережі» tab (the Field of meta.image, collections/Products) instead
// of the SEO plugin's upload box with its table of file names: the product's own photos as tiles, the main one chosen
// while the field is empty (the product page then sends the main photo, app/(app)/products/[slug] generateMetadata),
// a click on another photo stores it, «Інша з медіатеки» opens Payload's media list for a picture that is not in the
// gallery. No file names, sizes or types. Same data as before (meta.image, an upload to media) — no schema change.
// Client component: @payloadcms/ui useField, useFormFields, useListDrawer; thumbnails via ../ui/useMediaThumbs.
'use client'

import { useField, useFormFields, useListDrawer } from '@payloadcms/ui'
import type { UploadFieldClientComponent } from 'payload'
import React, { useMemo } from 'react'

import { mediaIdOf, thumbSrc, useMediaThumbs } from '../ui/useMediaThumbs'
import './index.scss'

export const SocialImage: UploadFieldClientComponent = ({ path, readOnly }) => {
  const { value, setValue } = useField<unknown>({ path })
  const chosen = mediaIdOf(value)
  // The gallery's photos (a video row's cover counts: it is what a link preview could show), as one string
  const key = useFormFields(([f]) => {
    const rows = (f.gallery?.rows ?? []) as unknown[]
    return rows
      .map((_, i) => mediaIdOf(f[`gallery.${i}.image`]?.value))
      .filter((id) => id != null)
      .join(',')
  })
  const photos = useMemo(() => (key ? [...new Set(key.split(',').map(Number))] : []), [key])
  const own = chosen != null && !photos.includes(chosen) ? chosen : null
  const media = useMediaThumbs(own != null ? [...photos, own] : photos)
  const [ListDrawer, , { openDrawer, closeDrawer }] = useListDrawer({ collectionSlugs: ['media'] })

  // Empty field = the main photo; choosing the main photo clears the field (it then follows a new main photo)
  const pick = (id: number | null) => {
    if (readOnly) return
    setValue(id === photos[0] ? null : id)
  }
  const index = chosen != null ? photos.indexOf(chosen) : -1
  const now =
    chosen == null || index === 0
      ? photos.length
        ? 'Зараз: головне фото товару — зміниться разом із ним.'
        : 'Зараз нічого: додайте фото товару в «Основне» — головне й піде в соцмережі.'
      : index > 0
        ? `Зараз: фото ${index + 1}.`
        : 'Зараз: окрема картинка з медіатеки.'

  const tile = (id: number, label: string, selected: boolean, onClick: () => void) => {
    const src = thumbSrc(media[id])
    return (
      <li key={id}>
        <button
          aria-checked={selected}
          aria-label={label}
          className={`social-image__tile${selected ? ' is-on' : ''}`}
          disabled={readOnly}
          onClick={onClick}
          role="radio"
          type="button"
        >
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- a 300 px admin thumbnail
            <img alt="" loading="lazy" src={src} />
          ) : (
            <span className="social-image__empty">
              {media[id]?.failed ? 'Не завантажилось' : '…'}
            </span>
          )}
          {selected && (
            <span aria-hidden className="social-image__check">
              ✓
            </span>
          )}
        </button>
      </li>
    )
  }

  return (
    <div className="field-type social-image">
      <span className="field-label">Картинка для соцмереж</span>
      <p className="social-image__hint">
        Її показують Facebook, Telegram і Viber, коли діляться посиланням на товар.
      </p>
      <ul aria-label="Картинка для соцмереж" className="social-image__tiles" role="radiogroup">
        {photos.map((id, i) =>
          tile(
            id,
            i === 0 ? 'Головне фото' : `Фото ${i + 1}`,
            i === 0 ? chosen == null || chosen === id : chosen === id,
            () => pick(id),
          ),
        )}
        {own != null && tile(own, 'Окрема картинка з медіатеки', true, () => {})}
      </ul>
      <p className="social-image__now">
        {now}
        {!readOnly && (
          <>
            {' '}
            <button className="social-image__link" onClick={openDrawer} type="button">
              Інша з медіатеки
            </button>
            {own != null && (
              <>
                {' · '}
                <button className="social-image__link" onClick={() => setValue(null)} type="button">
                  Повернути головне фото
                </button>
              </>
            )}
          </>
        )}
      </p>
      <ListDrawer
        onSelect={({ doc }) => {
          pick(Number(doc.id))
          closeDrawer()
        }}
      />
    </div>
  )
}
