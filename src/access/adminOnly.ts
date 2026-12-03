// Access rule: only admins (Users with the «admin» role). Uses access/utilities checkRole.
import type { Access } from 'payload'

import { checkRole } from '@/access/utilities'

export const adminOnly: Access = ({ req: { user } }) => {
  if (user) return checkRole(['admin'], user)

  return false
}
