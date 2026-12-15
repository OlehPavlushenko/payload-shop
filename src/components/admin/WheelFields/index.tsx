// Fields of the fortune wheel's sectors (globals/Promo, admin pass 2026-12-14): ColorField — a colour picked from a
// swatch (the hex code stays editable beside it) instead of typing «#6a9a5f»; SectorCodeField — the discount code,
// greyed «без призу» when the sector gives nothing (the hook in Promo fills a placeholder code, so no fake MISS1…5);
// WheelPreview — the wheel drawn from the form as it is being edited, each sector with its chance in %.
// Client components on @payloadcms/ui useField / useFormFields / FieldLabel.
'use client'

import { FieldLabel, useField, useFormFields } from '@payloadcms/ui'
import type { TextFieldClientComponent, UIFieldClientComponent } from 'payload'
import React from 'react'

import { EMPTY_CODE } from './emptyCode'

const HEX = /^#[0-9a-f]{6}$/i

export const ColorField: TextFieldClientComponent = ({ field, path, readOnly }) => {
  const { value, setValue } = useField<string>({ path: path ?? field.name })
  const label = typeof field.label === 'string' ? field.label : field.name
  const id = `field-${path}`
  return (
    <div className="field-type text" style={{ flex: '1 1 auto' }}>
      <FieldLabel htmlFor={id} label={label} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          aria-label={`${label}: обрати`}
          disabled={readOnly}
          onChange={(e) => setValue(e.target.value)}
          style={{
            width: 40,
            height: 40,
            padding: 2,
            border: '1px solid var(--theme-elevation-150)',
            borderRadius: 8,
            background: 'none',
            cursor: 'pointer',
            flex: 'none',
          }}
          type="color"
          value={HEX.test(value ?? '') ? value : '#cccccc'}
        />
        <input
          disabled={readOnly}
          id={id}
          onChange={(e) => setValue(e.target.value)}
          type="text"
          value={value ?? ''}
        />
      </div>
    </div>
  )
}

export const SectorCodeField: TextFieldClientComponent = ({ field, path, readOnly }) => {
  const p = path ?? field.name
  const { value, setValue, showError, errorMessage } = useField<string>({ path: p })
  const empty = useFormFields(([fields]) => Boolean(fields[p.replace(/code$/, 'empty')]?.value))
  const id = `field-${p}`
  return (
    <div
      className={`field-type text${showError && !empty ? ' error' : ''}`}
      style={{ flex: '1 1 auto' }}
    >
      <FieldLabel htmlFor={id} label="Код знижки" required={!empty} />
      {empty ? (
        <input disabled id={id} type="text" value="без призу" />
      ) : (
        <input
          disabled={readOnly}
          id={id}
          onChange={(e) => setValue(e.target.value.toUpperCase())}
          placeholder="Напр. SPIN10"
          type="text"
          value={value && value !== EMPTY_CODE ? value : ''}
        />
      )}
      {showError && !empty && <div className="field-error">{errorMessage}</div>}
    </div>
  )
}

type Seg = { label: string; weight: number; color: string; textColor: string; empty: boolean }

export const WheelPreview: UIFieldClientComponent = () => {
  const segs = useFormFields(([fields]) => {
    const out: Seg[] = []
    for (const [path, f] of Object.entries(fields)) {
      const m = path.match(/^wheel\.segments\.(\d+)\.(label|weight|color|textColor|empty)$/)
      if (!m) continue
      const i = Number(m[1])
      out[i] ??= { label: '', weight: 0, color: '#ccc', textColor: '#fff', empty: false }
      const v = f?.value
      if (m[2] === 'weight') out[i].weight = Number(v) || 0
      else if (m[2] === 'empty') out[i].empty = Boolean(v)
      else if (typeof v === 'string' && v) out[i][m[2] as 'label' | 'color' | 'textColor'] = v
    }
    return out.filter(Boolean)
  })
  if (segs.length < 2) return null
  const sum = segs.reduce((s, x) => s + x.weight, 0) || 1
  const prize = segs.filter((s) => !s.empty).reduce((s, x) => s + x.weight, 0)
  const R = 100
  const step = (2 * Math.PI) / segs.length
  const pt = (a: number, r = R) => [R + r * Math.sin(a), R - r * Math.cos(a)]
  return (
    <div
      style={{
        display: 'flex',
        gap: 24,
        alignItems: 'center',
        margin: '8px 0 20px',
        flexWrap: 'wrap',
      }}
    >
      <svg
        aria-label="Як виглядає колесо"
        height={200}
        role="img"
        viewBox="0 0 200 200"
        width={200}
      >
        {segs.map((s, i) => {
          const [x1, y1] = pt(i * step)
          const [x2, y2] = pt((i + 1) * step)
          const [tx, ty] = pt((i + 0.5) * step, 64)
          const rot = ((i + 0.5) * step * 180) / Math.PI
          // Text along the radius, never upside down (the left half turns it over)
          const turn = rot - 90 + (rot > 180 ? 180 : 0)
          return (
            <g key={i}>
              <path
                d={`M${R},${R} L${x1},${y1} A${R},${R} 0 0 1 ${x2},${y2} Z`}
                fill={s.color}
                stroke="#fff"
                strokeWidth={1.5}
              />
              <text
                dominantBaseline="middle"
                fill={s.textColor}
                fontSize={10}
                fontWeight={600}
                textAnchor="middle"
                transform={`rotate(${turn} ${tx} ${ty})`}
                x={tx}
                y={ty}
              >
                {s.label.length > 11 ? s.label.slice(0, 10) + '…' : s.label}
              </text>
            </g>
          )
        })}
        <circle cx={R} cy={R} fill="#fff" r={14} stroke="rgb(0 0 0 / 0.1)" />
      </svg>
      <div style={{ fontSize: 13, lineHeight: 1.6 }}>
        <b>Так виглядає колесо</b> (сектори за годинниковою стрілкою від верху).
        <br />
        Шанс виграти будь-який приз: <b>{Math.round((prize / sum) * 100)}%</b>.
        <br />
        <span style={{ opacity: 0.65 }}>
          Шанс сектора = його вага ÷ сума всіх ваг; видно в назві кожного рядка нижче.
        </span>
      </div>
    </div>
  )
}
