// «Як це виглядатиме в Google» at the end of a product's «Google і соцмережі» tab (a ui field, collections/Products),
// instead of the SEO plugin's preview that showed only the address while the fields were empty: the title and the
// description the product page really sends (app/(app)/products/[slug] generateMetadata: meta.title or the product's
// name; meta.description or «Для чого (вступ)»), each marked when it comes from the fallback, and the page address.
// Client component: @payloadcms/ui useFormFields. Styles: ./index.scss.
'use client'

import { useFormFields } from '@payloadcms/ui'
import React, { useSyncExternalStore } from 'react'

import './index.scss'

const noSubscribe = () => () => {}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

export function SeoPreview() {
  const f = useFormFields(([fields]) => ({
    name: text(fields.title?.value),
    slug: text(fields.slug?.value),
    title: text(fields['meta.title']?.value),
    description: text(fields['meta.description']?.value),
    purpose: text(fields['landing.purpose']?.value),
  }))
  // The site's address: '' on the server render, the browser's host after hydration (no mismatch)
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.host,
    () => '',
  )
  const title = f.title || f.name
  const description = f.description || f.purpose
  const note = [
    !f.title && 'Заголовок — з назви товару.',
    !f.description && f.purpose && 'Опис — з «Для чого (вступ)» у «Блоках сторінки».',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="seo-preview">
      <span className="seo-preview__label">Як це виглядатиме в Google</span>
      <div className="seo-preview__card">
        <span className="seo-preview__url">
          {origin} › products › {f.slug || '…'}
        </span>
        <b className="seo-preview__title">{title || 'Назва товару'}</b>
        <p className="seo-preview__text">
          {description || 'Опису немає — Google сам візьме кілька речень зі сторінки товару.'}
        </p>
      </div>
      {note && <p className="seo-preview__note">{note}</p>}
    </div>
  )
}
