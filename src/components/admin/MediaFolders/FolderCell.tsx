// The «Папка» column of Media (set as the folder field's Cell in payload.config folderFieldsInUkrainian): Payload's own
// FolderTableCell (a «Немає папки / <папка>» button that moves the photo) for the content staff, the folder's name as
// plain text for the rest (MediaFolderGate in ./Rights). Uses @payloadcms/ui/rsc FolderTableCell; the name of a folder
// given as an id is read with the Local API (one small read per row of a 10–50 row page).
import type { DefaultServerCellComponentProps } from 'payload'
import { FolderTableCell } from '@payloadcms/ui/rsc'
import React from 'react'

import { MediaFolderGate } from './Rights'

async function folderName(props: DefaultServerCellComponentProps): Promise<string> {
  const value = props.rowData?.folder as unknown
  if (value && typeof value === 'object' && 'name' in value) return String(value.name)
  if (typeof value !== 'number' && typeof value !== 'string') return 'Немає папки'
  const folder = await props.payload
    .findByID({ collection: 'payload-folders', id: value, depth: 0, select: { name: true } })
    .catch(() => null)
  return folder?.name ?? 'Немає папки'
}

export async function MediaFolderCell(props: DefaultServerCellComponentProps) {
  return (
    <MediaFolderGate name={await folderName(props)}>
      <FolderTableCell {...props} />
    </MediaFolderGate>
  )
}
