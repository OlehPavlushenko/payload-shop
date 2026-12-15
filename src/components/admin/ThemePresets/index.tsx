// «Набір» of the «Тема сайту» global (globals/SiteTheme): one card per theme preset (src/themes/presets) with its
// swatches, a sample button in its colours and corner radius, and what it changes; picking a card sets the select
// field. The client's default preset (client.config `theme`) is marked and is what an empty field means. PresetCards
// is the same list for the theme editor (components/admin/ThemeEditor). Uses @payloadcms/ui useField; lib/theme presetOf.
'use client'

import { useField } from '@payloadcms/ui'
import React from 'react'

import { presetOf } from '@/lib/theme'
import { PRESETS, type PresetKey } from '@/themes/presets'

import './index.scss'

export function PresetCards({
  value,
  onChange,
}: {
  value: string | null | undefined
  onChange: (key: PresetKey) => void
}) {
  const fallback = presetOf(null).key
  const current = (value && value in PRESETS ? value : fallback) as PresetKey
  return (
    <div className="theme-presets__grid" role="radiogroup" aria-label="Набір теми">
      {(Object.keys(PRESETS) as PresetKey[]).map((key) => {
        const p = PRESETS[key]
        const [bg, surface, accent, ink] = p.swatches
        const radius = 'radius' in p && p.radius ? p.radius : '0.75rem'
        return (
          <button
            aria-checked={current === key}
            className={`theme-presets__card${current === key ? ' is-on' : ''}`}
            key={key}
            onClick={() => onChange(key)}
            role="radio"
            type="button"
          >
            <span className="theme-presets__sample" style={{ background: bg }}>
              <span style={{ background: surface, borderRadius: radius }}>
                <i style={{ background: ink }} />
                <i style={{ background: ink, opacity: 0.35 }} />
                <em style={{ background: accent, borderRadius: radius }}>Купити</em>
              </span>
            </span>
            <b>
              {p.label}
              {key === fallback && (
                <small className="theme-presets__default">за замовчуванням</small>
              )}
            </b>
            <span className="theme-presets__text">{p.text}</span>
          </button>
        )
      })}
    </div>
  )
}

export const ThemePresets: React.FC<{ path: string }> = ({ path }) => {
  const { value, setValue } = useField<string | null>({ path })
  return (
    <div className="theme-presets">
      <p className="theme-presets__label">Набір</p>
      <PresetCards onChange={setValue} value={value} />
    </div>
  )
}
