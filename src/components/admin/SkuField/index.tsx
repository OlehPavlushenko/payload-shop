// A product's top «Артикул (SKU)» in the admin form: hidden while the product has variants (each variant has its own
// article in the variants table, an empty top box only confused), Payload's own text field otherwise.
// Client component for the field's admin Field; @payloadcms/ui TextField and useFormFields (the form's enableVariants).
'use client'

import { TextField, useFormFields } from '@payloadcms/ui'
import type { TextFieldClientProps } from 'payload'
import React from 'react'

export function SkuField(props: TextFieldClientProps) {
  const variants = useFormFields(([f]) => !!f.enableVariants?.value)
  return variants ? null : <TextField {...props} />
}
