// Who may do what in the admin: three staff roles (plus buyers) and the jobs they cover. One table here, used by
// collection/global access, the shop's own endpoints, the admin menu (components/admin/ShopNav) and the admin views.
//   admin   «Власник»          — everything: accounts and roles, checkout/payment/fiscal settings, store access;
//   manager «Менеджер»         — orders, unfinished checkouts, buyers, chats, subscribers, site messages, bonuses,
//                                 gift cards, reviews; sees products but doesn't change them;
//   editor  «Контент-менеджер» — products and categories, reviews, pages, blog, media, header/footer, marketing
//                                 (discounts, popups, quiz, sets), catalogue filters, redirects; no buyers' data.
//   developer «Розробник»      — the shop's developer (us): what a content manager does without reviews, plus setting
//                                 the shop up — which apps the shop is offered («Додатки»), integrations (ads, Google
//                                 Merchant), the move from another platform, the version; never orders, buyers, money,
//                                 analytics, staff accounts or the technical tables with buyers' data.
//   tester «Тестувальник»      — someone the owner gives the site to check: leaves remarks on the storefront pages
//                                 (components/Remarks) and follows them in «Зауваження»; sees drafts, nothing else.
//                                 Together with another role (e.g. manager) they check that part of the admin too:
//                                 every staff member gets the remarks layer on admin pages (components/Remarks/Admin).
// A user may have several roles (their jobs add up). Uses Payload's Access / FieldAccess types.
import type { Access, FieldAccess } from 'payload'

export type Role = 'admin' | 'manager' | 'editor' | 'developer' | 'tester' | 'customer'
/** setup = setting the shop up (apps, integrations, the move); develop = offering apps to this shop (developer only). */
export type Job =
  | 'owner'
  | 'orders'
  | 'content'
  | 'reviews'
  | 'staff'
  | 'analytics'
  | 'setup'
  | 'develop'
  | 'remarks'

export const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'admin', label: 'Власник (усе)' },
  { value: 'manager', label: 'Менеджер (замовлення й клієнти)' },
  { value: 'editor', label: 'Контент-менеджер (товари, контент, маркетинг)' },
  { value: 'developer', label: 'Розробник (налаштування й додатки, без замовлень і клієнтів)' },
  { value: 'tester', label: 'Тестувальник (зауваження на сайті; з іншою роллю — і в адмінці)' },
  { value: 'customer', label: 'Покупець' },
]

export const STAFF_ROLES: Role[] = ['admin', 'manager', 'editor', 'developer', 'tester']

/** Which roles do each job. */
export const JOBS: Record<Job, Role[]> = {
  owner: ['admin'],
  orders: ['admin', 'manager'],
  content: ['admin', 'editor', 'developer'],
  reviews: ['admin', 'manager', 'editor'],
  analytics: ['admin', 'manager', 'editor'],
  staff: STAFF_ROLES,
  setup: ['admin', 'developer'],
  develop: ['developer'],
  remarks: STAFF_ROLES,
}

const rolesOf = (user: unknown): string[] => {
  const r = (user as { roles?: unknown } | null | undefined)?.roles
  return Array.isArray(r) ? (r as string[]) : []
}

/** May this user (req.user of any kind, or nothing) do the job? */
export function can(user: unknown, job: Job): boolean {
  // A visitor of the read-only guest copy (lib/guest) can't leave remarks: no layer, no menu item
  if (job === 'remarks' && (user as { _strategy?: string } | null)?._strategy === 'guest')
    return false
  const roles = rolesOf(user)
  return JOBS[job].some((r) => roles.includes(r))
}

/** Is this user one of the shop's staff (may open /admin)? */
export const isStaff = (user: unknown) => can(user, 'staff')

/** Collection/global access: the job's roles only. */
export const allow =
  (job: Job): Access =>
  ({ req: { user } }) =>
    can(user, job)

/** Field access: the job's roles only. */
export const allowField =
  (job: Job): FieldAccess =>
  ({ req: { user } }) =>
    can(user, job)

/** Read access for drafts-enabled content: the job's roles see drafts too, everyone else only published. */
export const allowOrPublished =
  (job: Job): Access =>
  ({ req: { user } }) =>
    can(user, job) ? true : { _status: { equals: 'published' } }
