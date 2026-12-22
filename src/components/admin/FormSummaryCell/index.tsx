// «Хто й що написав» column of «Повідомлення з сайту» (form-submissions): who wrote and what, from the answers of the form
// (submissionData) — the list alone showed only an ID. The name and the contacts first, the message under them, one
// line each. Client component for Payload's list Cell; the row's data comes with the list.
'use client'

import type { DefaultCellComponentProps } from 'payload'
import React from 'react'

type Answer = { field?: string | null; value?: string | null }

const CONTACT = ['name', 'phone', 'email']

export function FormSummaryCell({ rowData }: DefaultCellComponentProps) {
  const answers = (rowData?.submissionData ?? []) as Answer[]
  const of = (name: string) => answers.find((a) => a.field === name)?.value?.trim()
  const who = CONTACT.map(of).filter(Boolean).join(' · ')
  const text = answers
    .filter((a) => a.value?.trim() && !CONTACT.includes(a.field ?? ''))
    .map((a) => a.value!.trim())
    .join(' · ')
  const line: React.CSSProperties = {
    display: 'block',
    maxWidth: 520,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }
  if (!who && !text) return <span style={{ color: 'var(--theme-elevation-400)' }}>—</span>
  return (
    <span title={text}>
      <b style={{ ...line, fontWeight: 600 }}>{who || 'Без контактів'}</b>
      {text && <span style={{ ...line, color: 'var(--theme-elevation-600)' }}>{text}</span>}
    </span>
  )
}

/** The message's own page shows every answer already: the column has no field there. */
export function NoField() {
  return null
}
