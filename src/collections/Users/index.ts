// Users collection: staff (Власник / Менеджер / Контент-менеджер, access/roles) and buyers, plus joins to their orders,
// carts and addresses (admin labels in Ukrainian). Any staff role may open /admin; the owner manages accounts and
// roles, a manager reads accounts (buyers behind orders), everyone else sees and edits only their own account. The password-reset letter sends buyers to the storefront's /reset-password, admins to /admin/reset.
// New accounts confirm their e-mail (auth.verify): the letter leads to the storefront's /verify-email, which also
// moves the buyer's guest orders into the cabinet (lib/linkGuestOrders.server). Unverified accounts can't log in.
// Nobody but the owner (or the server itself) sets «verified»; a buyer who changes their e-mail confirms the new one
// again (a fresh letter), so nobody can claim someone else's address and its guest orders.
import { randomBytes } from 'node:crypto'
import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { publicAccess } from '@/access/publicAccess'
import { adminOrSelf } from '@/access/adminOrSelf'
import { allowField, can, isStaff, ROLE_OPTIONS, STAFF_ROLES } from '@/access/roles'

import { ensureFirstUserIsAdmin } from './hooks/ensureFirstUserIsAdmin'
import { getServerSideURL } from '@/utilities/getURL'
import { VERIFY_SUBJECT, verifyEmailHTML } from '@/lib/verifyEmail'
import { esc } from '@/lib/html'

// A buyer's orders, carts and addresses: not on staff profiles (they don't buy from this account)
// Only a saved buyer's form lists their orders, carts and addresses (a new account has none)
const buyerOnly = (data: Partial<{ id: number; roles: string[] | null }>) =>
  !!data?.id && !(data?.roles ?? []).some((r) => r !== 'customer')

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: 'Користувач',
    plural: 'Користувачі',
  },
  access: {
    admin: ({ req: { user } }) => isStaff(user),
    create: publicAccess,
    delete: adminOnly,
    // Managers see the buyers behind orders; the rest only themselves
    read: ({ req: { user } }) =>
      can(user, 'orders') ? true : user ? { id: { equals: user.id } } : false,
    unlock: adminOnly,
    update: adminOrSelf,
  },
  hooks: {
    // A staff account made by the owner in the admin needs no confirmation letter: the owner vouches for the address,
    // and a mail server that is down must not leave a half-made account («Something went wrong»). «Покупець» is
    // dropped when a staff role is picked.
    beforeOperation: [
      // «Verified» and its token come only from the confirmation link, the owner or the server's own calls
      ({ args, req }) => {
        const data = (args as { data?: Record<string, unknown> }).data
        if (data && req.payloadAPI !== 'local' && !can(req.user, 'owner')) {
          delete data._verified
          delete data._verificationToken
        }
        return args
      },
      ({ args, operation, req }) => {
        const data = (args as { data?: { roles?: string[] } }).data
        if (
          operation !== 'create' ||
          !can(req.user, 'owner') ||
          !data?.roles?.some((r) => STAFF_ROLES.includes(r as never))
        )
          return args
        data.roles = data.roles.filter((r) => r !== 'customer')
        return { ...args, disableVerificationEmail: true }
      },
    ],
    // A new e-mail typed by the buyer (account page, REST): unconfirmed until the letter's link is opened
    beforeChange: [
      ({ data, originalDoc, operation, req }) => {
        const before = String(originalDoc?.email ?? '').toLowerCase()
        const after = typeof data.email === 'string' ? data.email.toLowerCase() : before
        if (
          operation !== 'update' ||
          after === before ||
          req.payloadAPI === 'local' ||
          can(req.user, 'owner')
        )
          return data
        data._verified = false
        data._verificationToken = randomBytes(20).toString('hex')
        req.context.verifyNewEmail = data._verificationToken
        return data
      },
    ],
    afterChange: [
      async ({ doc, req }) => {
        const token = req.context.verifyNewEmail
        if (typeof token !== 'string') return doc
        delete req.context.verifyNewEmail
        await req.payload
          .sendEmail({ to: doc.email, subject: VERIFY_SUBJECT, html: verifyEmailHTML(token, doc) })
          .catch((e: unknown) =>
            req.payload.logger.error({ err: e }, 'verify letter for a new e-mail failed'),
          )
        return doc
      },
      async ({ doc, operation, req }) => {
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
      },
    ],
  },
  admin: {
    group: 'Користувачі',
    defaultColumns: ['name', 'email', 'roles'],
    useAsTitle: 'name',
    // «Команда · Покупці з кабінетом · Усі» above the table (components/admin/UserTabs)
    components: { beforeListTable: ['@/components/admin/UserTabs#UserTabs'] },
  },
  auth: {
    tokenExpiration: 1209600,
    // The login cookie: HTTPS-only on a real domain, not sent with other sites' requests (SameSite=Lax is what
    // protects the admin from cross-site forms; Payload's csrf list would also refuse API clients without Origin)
    cookies: {
      secure: (process.env.NEXT_PUBLIC_SERVER_URL ?? '').startsWith('https://'),
      sameSite: 'Lax',
    },
    // Confirm the e-mail before the first login (so orders by that address can join the cabinet safely)
    verify: {
      generateEmailSubject: () => VERIFY_SUBJECT,
      generateEmailHTML: (args) =>
        verifyEmailHTML(
          args?.token ?? '',
          args?.user as { name?: string | null; roles?: string[] | null } | undefined,
        ),
    },
    // The reset letter: buyers go to the storefront's /reset-password, admins to the admin's own reset page
    forgotPassword: {
      // The link lives an hour. A new letter cancels the previous link, so «Надіслати повторно» waits a minute
      // (Payload's 15 s countdown read like «15 seconds to reset the password»)
      expiration: 3600_000,
      minRequestInterval: 60_000,
      generateEmailSubject: () => 'Відновлення пароля',
      generateEmailHTML: (args) => {
        const token = args?.token ?? ''
        const user = args?.user as { name?: string | null; roles?: string[] | null } | undefined
        const admin = isStaff(user)
        const url = admin
          ? `${getServerSideURL()}/admin/reset/${token}`
          : `${getServerSideURL()}/reset-password?token=${encodeURIComponent(token)}`
        const hi = user?.name ? `Вітаємо, ${esc(user.name)}!` : 'Вітаємо!'
        return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c2a1d">
<p>${hi}</p><p>Ви попросили новий пароль. Натисніть кнопку — посилання діє годину:</p>
<p><a href="${url}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#4a8a42;color:#fff;text-decoration:none;font-weight:600">Створити новий пароль</a></p>
<p style="color:#5c685a;font-size:13px">Якщо це були не ви, просто проігноруйте лист — пароль не зміниться.</p></div>`
      },
    },
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Ім’я',
      maxLength: 80,
    },
    // The buyer's «Обране» kept with the account, so it survives cleared browser storage and other devices:
    // [{ id, slug, title?, image? }], newest first, at most 100. Written only by /next/wishlist (overrideAccess).
    {
      name: 'wishlist',
      type: 'json',
      label: 'Обране',
      access: { update: () => false },
      admin: { hidden: true },
    },
    {
      name: 'roles',
      type: 'select',
      label: 'Ролі',
      access: {
        create: adminOnlyFieldAccess,
        read: allowField('staff'),
        update: adminOnlyFieldAccess,
      },
      defaultValue: ['customer'],
      hasMany: true,
      hooks: {
        beforeChange: [ensureFirstUserIsAdmin],
      },
      admin: {
        // Full role names in the chosen pills (custom.scss .user-roles; Payload cuts them at 150 px)
        className: 'user-roles',
        description:
          'Власник — усе, зокрема акаунти й налаштування оплати. Менеджер — замовлення, покупці, чати, відгуки. Контент-менеджер — товари, сторінки, блог, маркетинг (без даних покупців). Тестувальник — лише зауваження на сторінках сайту.',
      },
      options: ROLE_OPTIONS,
    },
    {
      // A staff member connects their own Telegram for the shop's alerts (own account only; a UI field, no column)
      name: 'myTelegram',
      type: 'ui',
      admin: {
        condition: (data, _sibling, { user }) => !!user && data?.id === user.id && isStaff(user),
        components: { Field: '@/components/admin/NotifySettings#MyTelegram' },
      },
    },
    {
      name: 'orders',
      type: 'join',
      label: 'Замовлення',
      collection: 'orders',
      on: 'customer',
      admin: {
        allowCreate: false,
        condition: buyerOnly,
        defaultColumns: ['orderNumber', 'createdAt', 'amount', 'status'],
      },
    },
    {
      name: 'cart',
      type: 'join',
      label: 'Кошики',
      collection: 'carts',
      on: 'customer',
      admin: {
        allowCreate: false,
        condition: buyerOnly,
        defaultColumns: ['id', 'createdAt', 'items'],
      },
    },
    {
      name: 'addresses',
      type: 'join',
      label: 'Адреси',
      collection: 'addresses',
      on: 'customer',
      admin: {
        allowCreate: false,
        condition: buyerOnly,
        defaultColumns: ['id'],
      },
    },
  ],
}
