// A money field typed in hryvnias for a number stored in kopecks (gift certificates, bonus entries, a product's and a
// variant's price and old price): the manager writes «1000» or «49,90», the document keeps 100000 / 4990 — no schema
// change, no «коп.» and no «.00» on screen («912», not the plugin's «₴ 912.00»). Signed sums («−50») work for the
// bonus journal. clientProps.zeroEmpty shows a stored 0 as an empty field (an old price of 0 means «no sale»).
// clientProps.lockWithVariants (a product's price / old price): read-only while the form's enableVariants is on —
// 'always' (the price is the cheapest variant's, set on save) or 'whenEmpty' (an old price left from before the variants
// can still be cleared, then it locks). clientProps.variantsDescription replaces the field's description while
// enableVariants is on (a simple product's hint says nothing about variants). A product's old price
// (compareAtPriceInUAH) says the discount buyers see («Знижка −21 % — на сайті закреслена.») or that it must be higher.
// Client component for a number field's admin Field; @payloadcms/ui useField and FieldLabel, Payload's own input styles
// and width (mergeFieldStyles: admin.width in a row, like Payload's own fields).
'use client'

import { FieldDescription, FieldLabel, useField, useFormFields } from '@payloadcms/ui'
import { mergeFieldStyles } from '@payloadcms/ui/shared'
import type { NumberFieldClientProps } from 'payload'
import React, { useState } from 'react'

import { discountPercent } from '@/lib/sale'

const toText = (kop: number | null | undefined, zeroEmpty?: boolean) =>
  typeof kop === 'number' && !(zeroEmpty && kop === 0) ? String(kop / 100).replace('.', ',') : ''

export function HryvniaField({
  field,
  path,
  readOnly,
  zeroEmpty,
  lockWithVariants,
  variantsDescription,
}: NumberFieldClientProps & {
  zeroEmpty?: boolean
  lockWithVariants?: 'always' | 'whenEmpty'
  variantsDescription?: string
}) {
  const { value, setValue, showError, errorMessage } = useField<number>({
    path: path ?? field.name,
  })
  const variants = useFormFields(([f]) => !!f.enableVariants?.value)
  // The product's own old price: the discount the shop shows next to it (products/[slug]: a whole percent)
  const isOldPrice = (path ?? field.name) === 'compareAtPriceInUAH'
  const price = useFormFields(([f]) => (isOldPrice ? Number(f.priceInUAH?.value) || 0 : 0))
  const sale =
    isOldPrice && !variants && typeof value === 'number' && value > 0 && price > 0
      ? value > price
        ? `Знижка −${discountPercent(price, value)} % — на сайті закреслена.`
        : 'Має бути вища за ціну — інакше на сайті не показується.'
      : null
  const locked = !!lockWithVariants && variants && (lockWithVariants === 'always' || !value)
  // What the manager is typing (kept while the field has focus, so «49,» doesn't jump)
  const [draft, setDraft] = useState<string | null>(null)
  const label = typeof field.label === 'string' ? field.label : field.name
  const description = sale
    ? sale
    : variants && variantsDescription
      ? variantsDescription
      : typeof field.admin?.description === 'string' && field.admin.description
        ? field.admin.description
        : undefined

  return (
    <div
      className={`field-type number${showError ? ' error' : ''}`}
      style={mergeFieldStyles(field)}
    >
      <FieldLabel htmlFor={`field-${path}`} label={label} required={field.required} />
      <div className="field-type__wrap" style={{ position: 'relative' }}>
        <input
          disabled={readOnly || field.admin?.readOnly || locked}
          id={`field-${path}`}
          inputMode="decimal"
          onBlur={() => setDraft(null)}
          onChange={(e) => {
            const text = e.target.value.replace(/[^\d,.\-−]/g, '')
            setDraft(text)
            const n = Number(text.replace('−', '-').replace(',', '.'))
            setValue(text.trim() === '' || Number.isNaN(n) ? null : Math.round(n * 100))
          }}
          style={{ paddingRight: 36 }}
          type="text"
          value={draft ?? toText(value, zeroEmpty)}
        />
        <span
          aria-hidden
          style={{
            position: 'absolute',
            right: 12,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--theme-elevation-500)',
          }}
        >
          ₴
        </span>
      </div>
      {showError && <div className="field-error">{errorMessage}</div>}
      {description && <FieldDescription description={description} path={path} />}
    </div>
  )
}
