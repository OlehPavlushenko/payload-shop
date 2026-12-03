// Access rule for drafts-enabled collections: admins see everything, everyone else only published documents.
// Uses access/utilities checkRole.
import type { Access } from 'payload'

import { checkRole } from '@/access/utilities'

export const adminOrPublishedStatus: Access = ({ req: { user } }) => {
  if (user && checkRole(['admin'], user)) {
    return true
  }

  return {
    _status: {
      equals: 'published',
    },
  }
}
