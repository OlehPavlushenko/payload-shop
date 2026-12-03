// Label of Media's «Альтернативний текст» without the required asterisk: the field is NOT NULL in the database, but an
// empty value is filled from the file name (collections/Media). Client component; @payloadcms/ui FieldLabel.
'use client'

import { FieldLabel } from '@payloadcms/ui'
import React from 'react'

export const MediaAltLabel: React.FC<{ path?: string }> = ({ path }) => (
  <FieldLabel label="Альтернативний текст" path={path} required={false} />
)
