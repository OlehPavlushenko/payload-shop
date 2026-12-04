// Access rule for drafts-enabled collections (the ecommerce plugin's products and variants): any staff role sees
// drafts too, everyone else only published documents. Uses access/roles.
import type { Access } from 'payload'

import { isStaff } from '@/access/roles'

export const adminOrPublishedStatus: Access = ({ req: { user } }) => {
  if (isStaff(user)) {
    return true
  }

  return {
    _status: {
      equals: 'published',
    },
  }
}
