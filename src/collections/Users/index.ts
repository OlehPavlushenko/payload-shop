// Users collection: staff (Власник / Менеджер / Контент-менеджер, access/roles) and buyers, plus joins to their orders,
// carts and addresses (admin labels in Ukrainian). Any staff role may open /admin; the owner manages accounts and
// roles, a manager reads accounts (buyers behind orders), everyone else sees and edits only their own account. The password-reset letter sends buyers to the storefront's /reset-password, admins to /admin/reset.
// New accounts confirm their e-mail (auth.verify): the letter leads to the storefront's /verify-email, which also
// moves the buyer's guest orders into the cabinet (lib/linkGuestOrders.server). Unverified accounts can't log in.
import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { publicAccess } from '@/access/publicAccess'
import { adminOrSelf } from '@/access/adminOrSelf'
import { allowField, can, isStaff, ROLE_OPTIONS } from '@/access/roles'

import { ensureFirstUserIsAdmin } from './hooks/ensureFirstUserIsAdmin'
import { getServerSideURL } from '@/utilities/getURL'
import { VERIFY_SUBJECT, verifyEmailHTML } from '@/lib/verifyEmail'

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
    read: ({ req: { user } }) => (can(user, 'orders') ? true : user ? { id: { equals: user.id } } : false),
    unlock: adminOnly,
    update: adminOrSelf,
  },
  admin: {
    group: 'Користувачі',
    defaultColumns: ['name', 'email', 'roles'],
    useAsTitle: 'name',
  },
  auth: {
    tokenExpiration: 1209600,
    // Confirm the e-mail before the first login (so orders by that address can join the cabinet safely)
    verify: {
      generateEmailSubject: () => VERIFY_SUBJECT,
      generateEmailHTML: (args) => verifyEmailHTML(args?.token ?? '', args?.user as { name?: string | null; roles?: string[] | null } | undefined),
    },
    // The reset letter: buyers go to the storefront's /reset-password, admins to the admin's own reset page
    forgotPassword: {
      expiration: 3600_000,
      generateEmailSubject: () => 'Відновлення пароля',
      generateEmailHTML: (args) => {
        const token = args?.token ?? ''
        const user = args?.user as { name?: string | null; roles?: string[] | null } | undefined
        const admin = isStaff(user)
        const url = admin ? `${getServerSideURL()}/admin/reset/${token}` : `${getServerSideURL()}/reset-password?token=${encodeURIComponent(token)}`
        const hi = user?.name ? `Вітаємо, ${user.name}!` : 'Вітаємо!'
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
        description:
          'Власник — усе, зокрема акаунти й налаштування оплати. Менеджер — замовлення, покупці, чати, відгуки. Контент-менеджер — товари, сторінки, блог, маркетинг (без даних покупців).',
      },
      options: ROLE_OPTIONS,
    },
    {
      name: 'orders',
      type: 'join',
      label: 'Замовлення',
      collection: 'orders',
      on: 'customer',
      admin: {
        allowCreate: false,
        defaultColumns: ['id', 'createdAt', 'total', 'currency', 'items'],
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
        defaultColumns: ['id', 'createdAt', 'total', 'currency', 'items'],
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
        defaultColumns: ['id'],
      },
    },
  ],
}
