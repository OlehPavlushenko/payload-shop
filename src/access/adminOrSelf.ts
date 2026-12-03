// Access rule for Users: an admin, or the signed-in user on their own account (a where-query on id).
// Uses access/utilities checkRole.
import type { Access } from 'payload'

import { checkRole } from '@/access/utilities'

/**
 * The ID of the document matches that of the user or the user is an admin.
 *
 * Useful to allow users to manage their own account, but not others.
 */
export const adminOrSelf: Access = ({ req: { user } }) => {
  if (user) {
    if (checkRole(['admin'], user)) {
      return true
    }

    return {
      id: {
        equals: user.id,
      },
    }
  }

  return false
}
