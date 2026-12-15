// A/B test fields shown only for their kind of test (collections/AbTests): «Сторінка» / «Категорія» for «Секції
// сторінки», «Варіант B» for «Вигляд сайту». Payload's own field components rendered while the form's `kind` matches
// (admin.condition would make the columns nullable and rebuild the table, see CLAUDE.md). Client components.
'use client'

import { RelationshipField, SelectField, useFormFields } from '@payloadcms/ui'
import type { RelationshipFieldClientComponent, SelectFieldClientComponent } from 'payload'
import React from 'react'

const useKind = () =>
  useFormFields(([fields]) => fields.kind?.value as string | undefined) ?? 'sections'

export const AbSectionsTarget: RelationshipFieldClientComponent = (props) =>
  useKind() === 'sections' ? <RelationshipField {...props} /> : null

export const AbThemeB: SelectFieldClientComponent = (props) =>
  useKind() === 'theme' ? <SelectField {...props} /> : null
