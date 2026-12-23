// Hooks of «Користувачі» (collections/Users), in the order the collection runs them:
// - keepVerifiedServerOnly (beforeOperation): «verified» and its token come only from the confirmation link, the
//   owner or the server's own calls;
// - staffWithoutLetter (beforeOperation): a staff account made by the owner needs no confirmation letter (and
//   «Покупець» is dropped when a staff role is picked);
// - reverifyNewEmail (beforeChange): a new e-mail typed by the buyer (account page, REST) is unconfirmed until the
//   letter's link is opened — a fresh token, passed on in req.context.verifyNewEmail;
// - sendNewEmailLetter (afterChange): sends that letter;
// - verifyStaffByOwner (afterChange): marks the owner's new staff account as verified.
// Uses access/roles, lib/verifyEmail, node:crypto.
import { randomBytes } from 'node:crypto'
import type {
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  CollectionBeforeOperationHook,
} from 'payload'

import { can, STAFF_ROLES } from '@/access/roles'
import { VERIFY_SUBJECT, verifyEmailHTML } from '@/lib/verifyEmail'
import type { User } from '@/payload-types'

export const keepVerifiedServerOnly: CollectionBeforeOperationHook = ({ args, req }) => {
  const data = (args as { data?: Record<string, unknown> }).data
  if (data && req.payloadAPI !== 'local' && !can(req.user, 'owner')) {
    delete data._verified
    delete data._verificationToken
  }
  return args
}

export const staffWithoutLetter: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  const data = (args as { data?: { roles?: string[] } }).data
  if (
    operation !== 'create' ||
    !can(req.user, 'owner') ||
    !data?.roles?.some((r) => STAFF_ROLES.includes(r as never))
  )
    return args
  data.roles = data.roles.filter((r) => r !== 'customer')
  return { ...args, disableVerificationEmail: true }
}

export const reverifyNewEmail: CollectionBeforeChangeHook<User> = ({
  data,
  originalDoc,
  operation,
  req,
}) => {
  const before = String(originalDoc?.email ?? '').toLowerCase()
  const after = typeof data.email === 'string' ? data.email.toLowerCase() : before
  if (operation !== 'update' || after === before) return data
  // Whoever changes it: the Google account belongs to the old address. Left here, it would open the cabinet of the
  // next address's owner, even after they set a new password (security check 2026-12-23)
  data.googleId = null
  if (req.payloadAPI === 'local' || can(req.user, 'owner')) return data
  data._verified = false
  data._verificationToken = randomBytes(20).toString('hex')
  // A reset letter already sent to the old address must not open the account of the new one
  Object.assign(data, { resetPasswordToken: null, resetPasswordExpiration: null })
  req.context.verifyNewEmail = data._verificationToken
  return data
}

export const sendNewEmailLetter: CollectionAfterChangeHook<User> = async ({ doc, req }) => {
  const token = req.context.verifyNewEmail
  if (typeof token !== 'string') return doc
  delete req.context.verifyNewEmail
  await req.payload
    .sendEmail({ to: doc.email, subject: VERIFY_SUBJECT, html: verifyEmailHTML(token, doc) })
    .catch((e: unknown) =>
      req.payload.logger.error({ err: e }, 'verify letter for a new e-mail failed'),
    )
  return doc
}

export const verifyStaffByOwner: CollectionAfterChangeHook<User> = async ({
  doc,
  operation,
  req,
}) => {
  const staff = (doc.roles ?? []).some((r: string) => STAFF_ROLES.includes(r as never))
  if (operation === 'create' && staff && !doc._verified && can(req.user, 'owner')) {
    await req.payload.update({
      collection: 'users',
      id: doc.id,
      data: { _verified: true },
      overrideAccess: true,
      req,
    })
  }
  return doc
}
