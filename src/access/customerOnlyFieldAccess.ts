// Field access rule: only users with the «customer» role. Uses access/utilities checkRole.
import type { FieldAccess } from 'payload'

import { checkRole } from '@/access/utilities'

export const customerOnlyFieldAccess: FieldAccess = ({ req: { user } }) => {
  if (user) return checkRole(['customer'], user)

  return false
}
