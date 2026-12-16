// Hooks of «Експерименти» (collections/AbTests): before a save, a sections test needs a page or a category and a
// theme test needs what B changes (a ValidationError on the field otherwise). Uses Payload's ValidationError.
import { ValidationError, type CollectionBeforeChangeHook } from 'payload'

import type { AbTest } from '@/payload-types'

export const abTestBeforeChange: CollectionBeforeChangeHook<AbTest> = async ({
  data,
  req,
  originalDoc,
}) => {
  const kind = data.kind ?? originalDoc?.kind
  if (kind === 'sections' && !data.page && !data.category) {
    throw new ValidationError(
      {
        errors: [
          {
            path: 'page',
            message: 'Оберіть сторінку або категорію, на якій перевіряєте секції.',
          },
        ],
      },
      req.t,
    )
  }
  if (kind === 'theme' && !data.themeB) {
    throw new ValidationError(
      { errors: [{ path: 'themeB', message: 'Оберіть, що змінює варіант B.' }] },
      req.t,
    )
  }
  return data
}
