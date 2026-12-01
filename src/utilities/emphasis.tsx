// Renders short admin-entered text where **words** become <strong>. Used by the announcement bar,
// marquee and similar one-line texts that don't need a rich text editor.
import React from 'react'

export function renderEmphasis(text: string | null | undefined): React.ReactNode {
  if (!text) return null
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  )
}
