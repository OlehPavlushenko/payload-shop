// A product's rating in the admin form's sidebar: one line «★ 4,8 · 4 відгуки» linking to this product's reviews
// (instead of two grey read-only boxes «Оцінка» / «Відгуків»). Shown only when the product has approved reviews (the
// row's own condition); the numbers are the form's ratingAvg / ratingCount, recounted by lib/reviewHooks.server.
// Client component for a ui field; @payloadcms/ui useFormFields / useDocumentInfo, lib/plural. Styles: ./index.scss.
'use client'

import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import React from 'react'

import { pluralUk } from '@/lib/plural'

import './index.scss'

export function ProductRating() {
  const { id } = useDocumentInfo()
  const avg = useFormFields(([f]) => f.ratingAvg?.value as number | null | undefined)
  const count = useFormFields(([f]) => f.ratingCount?.value as number | null | undefined)
  if (!count) return null
  const score = (avg ?? 0).toFixed(1).replace('.', ',')
  return (
    <div className="product-rating">
      <span className="product-rating__label">Відгуки покупців</span>
      <a
        className="product-rating__link"
        href={`/admin/collections/reviews?where[product][equals]=${id}`}
      >
        <span aria-hidden className="product-rating__star">
          ★
        </span>{' '}
        {score} · {count} {pluralUk(count, ['відгук', 'відгуки', 'відгуків'])}
      </a>
    </div>
  )
}
