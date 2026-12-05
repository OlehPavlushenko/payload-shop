// The accent word of a heading: the editor wraps it in asterisks («Фаворити *клієнтів*») and it is shown in the
// serif italic (Cormorant Garamond, the .accent rule in globals.css); without asterisks the text is unchanged.
// plainText() drops the asterisks where a heading is used as plain text (aria-label, page titles). Works in server
// and client components; no dependencies.
import React from 'react'

const ACCENT = /\*([^*\n]+)\*/

export function Accent({ text }: { text?: string | null }) {
  if (!text) return null
  if (!ACCENT.test(text)) return <>{text}</>
  const parts = text.split(/\*([^*\n]+)\*/)
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <em className="accent" key={i}>
            {part}
          </em>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  )
}

export const plainText = (text?: string | null) => (text ?? '').replace(/\*([^*\n]+)\*/g, '$1')
