// Row titles for the marketing arrays (admin pass 2026-12-14: «Сектор 01», «сходинку 01», «конструктор 02» said
// nothing): a wheel sector «● −10% · SPIN10 · шанс 15%» (its colour, the chance counted from all the weights), a quiz
// question with its type, an answer «Втома → Енергія, Імунітет», a set builder «Детокс · /bundle/detox · 3 → −10% …»,
// a tier «від 3 шт → −10%», a ready set, a search quick link. Client components on Payload's useRowLabel / useFormFields;
// option labels from lib/productFilters.
'use client'

import { useFormFields, useRowLabel } from '@payloadcms/ui'
import React from 'react'

import { FEATURE_OPTIONS, FORM_OPTIONS, PURPOSE_OPTIONS } from '@/lib/productFilters'

const muted: React.CSSProperties = { opacity: 0.55 }
const labelOf = (options: { label: string; value: string }[], v: string) =>
  options.find((o) => o.value === v)?.label ?? v
const n = (rowNumber?: number) => (rowNumber ?? 0) + 1

/** The weights of every sector of the wheel (the form state), for the chance in % */
function useWheelWeights(segmentsPath: string): number[] {
  return useFormFields(([fields]) => {
    const out: number[] = []
    for (const [path, f] of Object.entries(fields)) {
      const m = path.startsWith(segmentsPath + '.') && path.match(/\.(\d+)\.weight$/)
      if (m) out[Number(m[1])] = Number(f?.value) || 0
    }
    return out
  })
}

export function WheelSegmentRow() {
  const { data, path, rowNumber } = useRowLabel<{
    label?: string
    code?: string
    weight?: number
    empty?: boolean
    color?: string
  }>()
  const weights = useWheelWeights(path.replace(/\.\d+$/, ''))
  const sum = weights.reduce((s, w) => s + (w || 0), 0)
  const chance = sum > 0 ? Math.round(((Number(data?.weight) || 0) / sum) * 1000) / 10 : 0
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <span
        aria-hidden
        style={{
          width: 14,
          height: 14,
          borderRadius: 999,
          background: data?.color || '#ccc',
          border: '1px solid rgb(0 0 0 / 0.15)',
          flex: 'none',
        }}
      />
      <b style={{ fontWeight: 600 }}>{data?.label || `Сектор ${n(rowNumber)}`}</b>
      <span style={muted}>
        {data?.empty ? 'без призу' : data?.code || 'код не вказано'} · шанс {chance}%
      </span>
    </span>
  )
}

export const QUIZ_KINDS: Record<string, string> = {
  need: 'Потреба',
  form: 'Формат',
  budget: 'Бюджет',
}

export function QuizQuestionRow() {
  const { data, rowNumber } = useRowLabel<{
    question?: string
    kind?: string
    answers?: unknown[]
  }>()
  const count = Array.isArray(data?.answers) ? data.answers.length : 0
  return (
    <span>
      <b style={{ fontWeight: 600 }}>{data?.question || `Питання ${n(rowNumber)}`}</b>
      <span style={muted}>
        {data?.kind && QUIZ_KINDS[data.kind] ? ` · ${QUIZ_KINDS[data.kind]}` : ''} · відповідей:{' '}
        {count}
      </span>
    </span>
  )
}

export function QuizAnswerRow() {
  const { data, rowNumber } = useRowLabel<{
    label?: string
    purposes?: string[]
    forms?: string[]
    features?: string[]
    maxPrice?: number
  }>()
  const picks = [
    ...(data?.purposes ?? []).map((v) => labelOf(PURPOSE_OPTIONS, v)),
    ...(data?.forms ?? []).map((v) => labelOf(FORM_OPTIONS, v)),
    ...(data?.features ?? []).map((v) => labelOf(FEATURE_OPTIONS, v)),
  ]
  if (typeof data?.maxPrice === 'number') picks.push(`до ${data.maxPrice} ₴`)
  return (
    <span>
      {data?.label || `Відповідь ${n(rowNumber)}`}
      <span style={muted}>{picks.length ? ` → ${picks.join(', ')}` : ' → будь-які товари'}</span>
    </span>
  )
}

export function BuilderRow() {
  const { data, rowNumber } = useRowLabel<{
    title?: string
    slug?: string
    enabled?: boolean
    tiers?: { count?: number; percent?: number }[]
  }>()
  const tiers = (data?.tiers ?? [])
    .filter((t) => t?.count && t?.percent)
    .map((t) => `${t.count} → −${t.percent}%`)
  return (
    <span>
      <b style={{ fontWeight: 600 }}>{data?.title || `Набір ${n(rowNumber)}`}</b>
      <span style={muted}>
        {data?.slug ? ` · /bundle/${data.slug}` : ''}
        {tiers.length ? ` · ${tiers.join(', ')}` : ''}
        {data?.enabled === false ? ' · вимкнено' : ''}
      </span>
    </span>
  )
}

export function TierRow() {
  // count: the set builders' tiers; quantity: «Більше — вигідніше» (products, checkout settings)
  const { data, rowNumber } = useRowLabel<{ count?: number; quantity?: number; percent?: number }>()
  const count = data?.count ?? data?.quantity
  return (
    <span>
      {count && data?.percent != null
        ? `від ${count} шт → ${data.percent ? `−${data.percent}%` : 'без знижки'}`
        : `Сходинка ${n(rowNumber)}`}
    </span>
  )
}

export function PresetRow() {
  const { data, rowNumber } = useRowLabel<{ title?: string; products?: unknown[] }>()
  const count = Array.isArray(data?.products) ? data.products.length : 0
  return (
    <span>
      {data?.title || `Готовий набір ${n(rowNumber)}`}
      <span style={muted}> · товарів: {count}</span>
    </span>
  )
}

export function LinkRow() {
  const { data, rowNumber } = useRowLabel<{ label?: string; url?: string }>()
  return (
    <span>
      {data?.label || `Посилання ${n(rowNumber)}`}
      {data?.url ? <span style={muted}>{` · ${data.url}`}</span> : null}
    </span>
  )
}

/** A set builder's page on the site, under its address (the hint used to say «detox → /bundle/detox» on every set) */
export function BundleLink({ path }: { path?: string }) {
  const slug = useFormFields(
    ([fields]) => fields[String(path ?? '').replace(/[^.]+$/, 'slug')]?.value,
  )
  if (typeof slug !== 'string' || !/^[a-z0-9-]{2,40}$/.test(slug)) return null
  return (
    <p style={{ margin: '-8px 0 16px', fontSize: 13 }}>
      Сторінка набору:{' '}
      <a href={`/bundle/${slug}`} rel="noreferrer" target="_blank">
        /bundle/{slug} ↗
      </a>
    </p>
  )
}
