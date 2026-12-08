// Text pieces from «Спільні блоки» on a product page (lib/sharedContent.server): each with its optional heading,
// paragraphs folded with «Читати далі» when long. Nothing without pieces. Server component; uses
// blocks/shared Paragraphs and ReadMore.
import React from 'react'

import { Paragraphs } from '@/blocks/shared/Paragraphs'
import { ReadMore } from '@/blocks/shared/ReadMore'
import type { TextPiece } from '@/lib/sharedContent.server'

export function SharedTexts({ pieces }: { pieces: TextPiece[] }) {
  if (!pieces.length) return null
  return (
    <section aria-label="Корисно знати" className="container py-10 md:py-12">
      <div className="mx-auto max-w-[1120px]">
        <div className="grid max-w-3xl gap-8">
          {pieces.map((p) => (
            <div key={p.id}>
              {p.heading && (
                <h2 className="mb-3 text-xl leading-tight text-heading md:text-2xl">{p.heading}</h2>
              )}
              <ReadMore>
                <Paragraphs
                  className="space-y-3 text-[15px] leading-6 text-muted-foreground"
                  text={p.text}
                />
              </ReadMore>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
