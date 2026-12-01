// Multi-paragraph text from a textarea: blank lines split paragraphs, **words** become <strong>
// (utilities/emphasis). Used by the image + text, rich text and page header blocks.
import React from 'react'

import { renderEmphasis } from '@/utilities/emphasis'

export function Paragraphs({ text, className }: { text?: string | null; className?: string }) {
  const parts = (text ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (!parts.length) return null
  return (
    <div className={className}>
      {parts.map((p, i) => (
        <p key={i}>{renderEmphasis(p)}</p>
      ))}
    </div>
  )
}
