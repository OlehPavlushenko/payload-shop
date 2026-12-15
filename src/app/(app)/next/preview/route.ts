// Draft preview route: checks the preview secret (utilities/generatePreviewPath, never empty) and that a staff member is signed in
// (access/roles isStaff), enables Next draft mode, redirects to the page (a relative path only).
import type { PayloadRequest } from 'payload'
import { getPayload } from 'payload'
import { getSafeRedirect } from 'payload/shared'

import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { NextRequest } from 'next/server'

import configPromise from '@payload-config'

import { isStaff } from '@/access/roles'
import { previewSecret as expectedSecret } from '@/utilities/generatePreviewPath'

export type PreviewSearchParams = {
  path: string
  previewSecret: string
}

export async function GET(req: NextRequest): Promise<Response> {
  const payload = await getPayload({ config: configPromise })

  const { searchParams } = new URL(req.url)

  const path = searchParams.get('path')
  const previewSecret = searchParams.get('previewSecret')

  if (previewSecret !== expectedSecret()) {
    return new Response('У вас немає доступу до попереднього перегляду цієї сторінки', {
      status: 403,
    })
  }

  if (!path) {
    return new Response('Бракує параметрів запиту', { status: 404 })
  }

  const safePath = getSafeRedirect({ fallbackTo: '', redirectTo: path })

  if (!safePath) {
    return new Response('Цей маршрут працює лише з відносними шляхами', { status: 500 })
  }

  let user

  try {
    ;({ user } = await payload.auth({
      req: req as unknown as PayloadRequest,
      headers: req.headers,
    }))
  } catch (error) {
    payload.logger.error({ err: error }, 'Error verifying token for live preview')
    return new Response('У вас немає доступу до попереднього перегляду цієї сторінки', {
      status: 403,
    })
  }

  const draft = await draftMode()

  if (!isStaff(user)) {
    draft.disable()
    return new Response('У вас немає доступу до попереднього перегляду цієї сторінки', {
      status: 403,
    })
  }

  draft.enable()

  redirect(safePath)
}
