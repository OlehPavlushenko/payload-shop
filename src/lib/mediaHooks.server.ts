// Hooks of «Медіа» (collections/Media): limitVideoSize refuses a video over 50 MB before the upload is stored;
// fillAltFromFile fills an empty alt text from the file name («shopify-2956-krem.jpg» → «shopify 2956 krem»).
// Uses Payload's APIError.
import type { CollectionBeforeChangeHook, CollectionBeforeOperationHook } from 'payload'
import { APIError } from 'payload'

import type { Media } from '@/payload-types'

const VIDEO_MAX = 50 * 1024 * 1024

/** «shopify-2956-krem_age-control.jpg» → «shopify 2956 krem age control» */
const altFromFile = (name?: string | null) =>
  (name ?? '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim() || 'Зображення'

export const limitVideoSize: CollectionBeforeOperationHook = ({ operation, req }) => {
  const file = req.file
  if (
    (operation === 'create' || operation === 'update') &&
    file?.mimetype?.startsWith('video/') &&
    file.size > VIDEO_MAX
  )
    throw new APIError(
      'Відео завелике: до 50 МБ. Стисніть його або вкоротіть до 30\u00a0с.',
      400,
      null,
      true,
    )
}

export const fillAltFromFile: CollectionBeforeChangeHook<Media> = ({ data, req }) => {
  if (!data.alt?.trim()) data.alt = altFromFile(data.filename ?? req.file?.name)
  return data
}
