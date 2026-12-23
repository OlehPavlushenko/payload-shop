// `pnpm owner:link <e-mail> [role] [--no-code]`: a one-time «set your password» link for a shop's owner (or another staff role),
// without e-mail — for handing a new shop to a client. Creates the account if it doesn't exist (role admin «Власник»
// by default, a random password nobody knows), then asks Payload for a reset token (forgotPassword, disableEmail) and
// prints https://<site>/admin/reset/<token>: valid 1 hour, works once.
// --no-code also turns the second step of sign-in off: the owner lost both the phone and the spare codes (lib/twoStep.server). Payload Local API; site from NEXT_PUBLIC_SERVER_URL.
import { randomBytes } from 'node:crypto'

import config from '@payload-config'
import { getPayload } from 'payload'

import { STAFF_ROLES } from '@/access/roles'
import { saveTwoStep } from '@/lib/twoStep.server'

const [email, role = 'admin'] = process.argv
  .slice(2)
  .filter((a) => !a.endsWith('.ts') && a !== '--no-code')
if (
  !email ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
  !(STAFF_ROLES as string[]).includes(role)
) {
  console.log(`pnpm owner:link <e-mail> [${STAFF_ROLES.join('|')}]`)
  process.exit(1)
}

const payload = await getPayload({ config })
const lower = email.toLowerCase()
const found = await payload.find({
  collection: 'users',
  where: { email: { equals: lower } },
  limit: 1,
  depth: 0,
  overrideAccess: true,
})
if (!found.docs.length && process.argv.includes('--no-code')) {
  console.log(`Немає акаунта ${lower}: перевірте адресу.`)
  process.exit(1)
}
if (!found.docs.length) {
  await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    data: {
      email: lower,
      password: randomBytes(24).toString('hex'),
      roles: [role],
      _verified: true,
    } as never,
  })
  console.log(`Створено обліковий запис ${lower} (${role}).`)
}
if (process.argv.includes('--no-code') && found.docs[0]) {
  await saveTwoStep(payload, found.docs[0].id, null)
  console.log('Вхід із кодом вимкнено.')
}
const token = await payload.forgotPassword({
  collection: 'users',
  data: { email: lower },
  disableEmail: true,
})
const site = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
console.log(`\nОдноразове посилання (1 година): ${site}/admin/reset/${token}\n`)
process.exit(0)
