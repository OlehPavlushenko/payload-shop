// Role checks shared by access rules and custom endpoints: checkRole (any of the roles) and isAdminUser (req.user
// of any auth collection is an admin). Uses the generated User type.
import type { User } from '@/payload-types'

export const checkRole = (allRoles: User['roles'] = [], user?: User | null): boolean => {
  if (user && allRoles) {
    return allRoles.some((role) => {
      return user?.roles?.some((individualRole) => {
        return individualRole === role
      })
    })
  }

  return false
}

/** Is this user (req.user of any auth collection, or nothing) an admin? */
export const isAdminUser = (user: unknown): boolean => !!user && checkRole(['admin'], user as User)
