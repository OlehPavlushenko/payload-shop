// The accent word of a heading: the editor wraps it in asterisks («Фаворити *клієнтів*») and it is shown in the
// serif italic (Cormorant Garamond, the .accent rule in globals.css); without asterisks the text is unchanged.
// plainText() drops the asterisks where a heading is used as plain text (aria-label, page titles). Headings also get
// Ukrainian typography (nbsp()): a dash never starts a line and a short word («з», «і», «та»…) never ends one, a number keeps its unit (utilities/tieNumbers) — wide
// heading fonts of other theme presets made such breaks visible. Works in server and client components; no
// dependencies.
import React from 'react'

import { tieNumbers } from '@/utilities/tieNumbers'

const ACCENT = /\*([^*\n]+)\*/
const SHORT = /(^|[\s(«„"])([зійвуаоЗІЙВУАО]|та|не|до|на|за|по|що|як|Та|Не|До|На|За|По|Що|Як) /g

/** Non-breaking spaces before a dash and after short words, so a heading never breaks there. */
export const nbsp = (text: string) => {
  let out = tieNumbers(text).replace(/ ([—–]) /g, ' $1 ')
  // Twice: «і з ...» has two short words in a row (the first match eats the space the second needs)
  for (let i = 0; i < 2; i++) out = out.replace(SHORT, '$1$2 ')
  return out
}

export function Accent({ text }: { text?: string | null }) {
  if (!text) return null
  if (!ACCENT.test(text)) return <>{nbsp(text)}</>
  const parts = nbsp(text).split(/\*([^*\n]+)\*/)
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
