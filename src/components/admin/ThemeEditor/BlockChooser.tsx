// The page builder's block chooser (client, over the section list of ./PageBuilder): every block the page can take
// as a picture card (the template's twin blocks — `legacy` — are not offered; a block without a picture gets a neutral
// sketch), and where the new section goes. Styles in ./index.scss (.page-builder__chooser).
'use client'

import React from 'react'

import type { BlockInfo } from '@/lib/admin/sections.server'

export function BlockChooser({
  catalog,
  place,
  onPick,
  onClose,
}: {
  catalog: BlockInfo[]
  /** Where the section goes, for the heading: «у кінці сторінки» / «перед «…»» */
  place: string
  onPick: (slug: string) => void
  onClose: () => void
}) {
  return (
    <div aria-label="Нова секція" className="page-builder__chooser" role="dialog">
      <div className="page-builder__chooser-head">
        <b>
          Нова секція
          <small>{place}</small>
        </b>
        <button className="theme-editor__link" onClick={onClose} type="button">
          Закрити
        </button>
      </div>
      <div className="page-builder__grid">
        {catalog
          .filter((c) => !c.legacy)
          .map((c) => (
            <button key={c.slug} onClick={() => onPick(c.slug)} type="button">
              <span className={`page-builder__pic${c.image ? '' : ' is-blank'}`}>
                {c.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- small static previews in the admin
                  <img alt="" src={c.image} />
                ) : (
                  // No picture yet: a neutral «section» sketch instead of an empty grey box
                  <svg aria-hidden height="28" viewBox="0 0 24 24" width="28">
                    <rect
                      fill="none"
                      height="16"
                      rx="2"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      width="18"
                      x="3"
                      y="4"
                    />
                    <path
                      d="M6 9h12M6 13h8M6 17h5"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeWidth="1.5"
                    />
                  </svg>
                )}
              </span>
              <span>{c.label}</span>
            </button>
          ))}
      </div>
    </div>
  )
}
