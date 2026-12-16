// The header of a page / category / product block in the admin: Payload's number and block-type pill, the editable
// «Назва блоку» (blockName — anchors use it; with the pill in one column of a fixed least width), then the block's
// own heading in grey, lined up from block to block (on phones on a line of its own), so folded blocks read «03 Цифри ·
// Коротко про нас» instead of three alike «Фото / відео з текстом · Без назви». An empty «Назва блоку» shows no
// «Без назви» (the hint appears on focus). A section hidden in the page builder (the doc's hiddenSections, a hidden
// json field) is marked «Сховано в конструкторі» — in the form nothing else says why it isn't on the site. Set on every
// block by lib/admin/blockTitles (clientProps.label = the block type). Client component on Payload's useRowLabel and
// useFormFields; ./index.scss.
'use client'

import { Pill, SectionTitle, useDocumentInfo, useFormFields, useRowLabel } from '@payloadcms/ui'
import React from 'react'

import './index.scss'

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
  const hidden = useFormFields(([fields]) => fields.hiddenSections?.value)
  const isHidden = Array.isArray(hidden) && typeof data?.id === 'string' && hidden.includes(data.id)
  return (
    <>
      <span className="blocks-field__block-number">
        {String((rowNumber ?? 0) + 1).padStart(2, '0')}
      </span>
      {/* The pill and the name in one column of a fixed least width: the grey headings line up */}
      <span className="block-title__lead">
        <Pill className="blocks-field__block-pill" pillStyle="white" size="small">
          {label ?? 'Блок'}
        </Pill>
        <span className={`block-title__name${data?.blockName ? '' : ' is-empty'}`}>
          <SectionTitle path={`${path}.blockName`} readOnly={!docPermissions?.update} />
        </span>
      </span>
      {isHidden ? <span className="block-title__hidden">Сховано в конструкторі</span> : null}
      {heading ? <span className="block-title__heading">{heading}</span> : null}
    </>
  )
}
