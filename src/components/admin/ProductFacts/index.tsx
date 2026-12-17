'use client'
// «Коротко під назвою» and «Обʼєм / фасування» on top of the product form's «Основне» tab (a UI field): the same
// data as landing.subtitle / landing.volume in «Блоки сторінки» (both views edit one form value), shown where a
// manager looks for them first. No schema change. Styles in ./index.scss. Client component: @payloadcms/ui useField + TextInput.
import { TextInput, useDocumentInfo, useField } from '@payloadcms/ui'
import React from 'react'

import './index.scss'

function Fact({
  path,
  label,
  hint,
  wide,
  readOnly,
}: {
  path: string
  label: string
  hint: string
  wide?: boolean
  readOnly?: boolean
}) {
  const { value, setValue, disabled } = useField<string>({ path })
  const { docPermissions } = useDocumentInfo()
  return (
    <div
      className={`field-type text product-facts__field${wide ? ' product-facts__field--wide' : ''}`}
    >
      <TextInput
        description={hint}
        label={label}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value)}
        path={`facts-${path}`}
        readOnly={readOnly || disabled || !docPermissions?.update}
        value={value ?? ''}
      />
    </div>
  )
}

/** readOnly: Payload's own flag for the whole form (a document locked by another manager). */
export function ProductFacts({ readOnly }: { readOnly?: boolean }) {
  return (
    <div className="product-facts">
      <Fact
        hint="Рядок під назвою на сторінці: для чого товар, напр. «зволоження на весь день»."
        label="Коротко під назвою"
        path="landing.subtitle"
        readOnly={readOnly}
        wide
      />
      <Fact
        hint="Напр. «50 мл», «60 капсул»."
        label="Обʼєм / фасування"
        path="landing.volume"
        readOnly={readOnly}
      />
    </div>
  )
}
