// Media folders for those who may not change them (admin.components.providers + the «Папка» cell of Media): Payload
// shows «Перемістити», «⋮ Редагувати / Видалити папку» and «Додати: Папку» to every staff member and the server then
// answers 403 behind a green toast. Marks <html data-media-edit="0|1"> (custom.scss hides those controls on 0) and
// lets MediaFolderGate show the folder's name as plain text. Uses useAuth and can(user, 'content') from access/roles,
// the same job as the Media / folders access.
'use client'

import { useAuth } from '@payloadcms/ui'
import React, { useEffect } from 'react'

import { can } from '@/access/roles'

export function MediaEditFlag({ children }: { children?: React.ReactNode }) {
  const { user } = useAuth()
  const canEdit = can(user, 'content')
  useEffect(() => {
    document.documentElement.dataset.mediaEdit = canEdit ? '1' : '0'
  }, [canEdit])
  return <>{children}</>
}

export function MediaFolderGate({ name, children }: { name: string; children: React.ReactNode }) {
  const { user } = useAuth()
  if (can(user, 'content')) return <>{children}</>
  return <span className="media-folder-name">{name}</span>
}
