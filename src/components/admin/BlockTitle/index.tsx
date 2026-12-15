// The header of a page / category / product block in the admin: Payload's number and block-type pill, the editable
// «Назва блоку» (blockName — anchors use it), then the block's own heading in grey, so folded blocks read «03 Цифри ·
// Коротко про нас» instead of three alike «Фото / відео з текстом · Без назви». Set on every block by
// lib/admin/blockTitles (clientProps.label = the block type). Client component on Payload's useRowLabel.
'use client'

import { Pill, SectionTitle, useDocumentInfo, useRowLabel } from '@payloadcms/ui'
import React from 'react'

type Data = Record<string, unknown> & { blockName?: string | null }

// The first non-empty of these is the block's heading; asterisks (accent words) and extra spaces dropped
const KEYS = ['heading', 'title', 'eyebrow', 'subheading', 'text', 'label']

const headingOf = (d: Data | undefined) => {
  for (const k of KEYS) {
    const v = d?.[k]
    if (typeof v === 'string' && v.trim()) {
      const t = v.replace(/\*/g, '').replace(/\s+/g, ' ').trim()
      return t.length > 70 ? `${t.slice(0, 68).trimEnd()}…` : t
    }
  }
  return ''
}

export function BlockTitle({ label }: { label?: string }) {
  const { data, path, rowNumber } = useRowLabel<Data>()
  const heading = headingOf(data)
  const { docPermissions } = useDocumentInfo()
  return (
    <>
      <span className="blocks-field__block-number">
        {String((rowNumber ?? 0) + 1).padStart(2, '0')}
      </span>
      <Pill className="blocks-field__block-pill" pillStyle="white" size="small">
        {label ?? 'Блок'}
      </Pill>
      <SectionTitle path={`${path}.blockName`} readOnly={!docPermissions?.update} />
      {heading ? (
        <span
          style={{
            opacity: 0.6,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            minWidth: 0,
          }}
        >
          {heading}
        </span>
      ) : null}
    </>
  )
}
