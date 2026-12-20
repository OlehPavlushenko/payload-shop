// Multi-paragraph text from a textarea: blank lines split paragraphs, **words** become <strong>
// (utilities/emphasis), numbers and short words kept whole (utilities/tieNumbers); a paragraph starting with «## » opens with a small subheading (h3: its first line). Used by the image + text, rich text and page header blocks.
import React from 'react'

import { renderEmphasis } from '@/utilities/emphasis'
import { tieNumbers } from '@/utilities/tieNumbers'

export function Paragraphs({ text, className }: { text?: string | null; className?: string }) {
  const parts = (text ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (!parts.length) return null
  return (
    <div className={className}>
      {parts.map((p, i) => {
        if (!p.startsWith('## ')) return <p key={i}>{renderEmphasis(tieNumbers(p))}</p>
        // «## Heading» line, the text may follow on the next lines of the same paragraph
        const [head, ...rest] = p.slice(3).split('\n')
        const body = tieNumbers(rest.join('\n').trim())
        return (
          <React.Fragment key={i}>
            <h3>{renderEmphasis(head!.trim())}</h3>
            {body && <p>{renderEmphasis(body)}</p>}
          </React.Fragment>
        )
      })}
    </div>
  )
}
