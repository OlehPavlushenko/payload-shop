// Shared pieces of «Навчання помічника»: a knowledge entry, a 👎 answer, a product, the editor's draft, a Kyiv
// date-time and «[Назва](/products/slug)» links as the chat window shows them. Used by ./Board and ./Knowledge.
import { KYIV_TZ } from '@/lib/dates'
import React from 'react'

export type Entry = {
  id: number
  question: string
  answer: string
  product: number | null
  productTitle: string
  active: boolean
  source: string
  authorName: string
  updatedAt: string
}
export type Disliked = {
  key: string
  thread: number
  name: string
  at: string
  question: string
  answer: string
  productTitle: string
}
export type Product = { id: number; title: string }
export type Draft = {
  id?: number
  question: string
  answer: string
  product: number | null
  active: boolean
  source: string
}

export const when = (iso: string) =>
  new Date(iso).toLocaleString('uk-UA', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: KYIV_TZ,
  })

/** «[Назва](/products/slug)» → a link to the storefront, as the chat window shows it. */
export function withLinks(text: string): React.ReactNode {
  return text.split(/(\[[^\]\n]{1,120}\]\(\/(?!\/)[a-z0-9/_-]{1,120}\))/gi).map((p, i) => {
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(p)
    return m ? (
      <a href={m[2]} key={i} rel="noreferrer" target="_blank">
        {m[1]}
      </a>
    ) : (
      p
    )
  })
}
