// Users collection: admins and customers with roles, plus joins to their orders, carts and addresses (admin labels in
// Ukrainian). The password-reset letter sends buyers to the storefront's /reset-password, admins to /admin/reset.
// New accounts confirm their e-mail (auth.verify): the letter leads to the storefront's /verify-email, which also
// moves the buyer's guest orders into the cabinet (lib/linkGuestOrders.server). Unverified accounts can't log in.
import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { publicAccess } from '@/access/publicAccess'
import { adminOrSelf } from '@/access/adminOrSelf'
import { checkRole } from '@/access/utilities'

import { ensureFirstUserIsAdmin } from './hooks/ensureFirstUserIsAdmin'
import { getServerSideURL } from '@/utilities/getURL'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: 'Користувач',
    plural: 'Користувачі',
  },
  access: {
    admin: ({ req: { user } }) => checkRole(['admin'], user),
    create: publicAccess,
    delete: adminOnly,
    read: adminOrSelf,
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
      generateEmailSubject: () => 'Підтвердіть пошту',
      generateEmailHTML: (args) => {
        const token = args?.token ?? ''
        const user = args?.user as { name?: string | null; roles?: string[] | null } | undefined
        const admin = user?.roles?.includes('admin')
        const url = admin ? `${getServerSideURL()}/admin/users/verify/${token}` : `${getServerSideURL()}/verify-email?token=${encodeURIComponent(token)}`
        const hi = user?.name ? `Вітаємо, ${user.name}!` : 'Вітаємо!'
        return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c2a1d">
<p>${hi}</p><p>Дякуємо за реєстрацію. Підтвердіть, будь ласка, пошту — після цього можна увійти, а замовлення на цю адресу зʼявляться в кабінеті:</p>
<p><a href="${url}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#4a8a42;color:#fff;text-decoration:none;font-weight:600">Підтвердити пошту</a></p>
<p style="color:#5c685a;font-size:13px">Якщо ви не реєструвалися, просто проігноруйте лист.</p></div>`
      },
    },
    // The reset letter: buyers go to the storefront's /reset-password, admins to the admin's own reset page
    forgotPassword: {
      expiration: 3600_000,
      generateEmailSubject: () => 'Відновлення пароля',
      generateEmailHTML: (args) => {
        const token = args?.token ?? ''
        const user = args?.user as { name?: string | null; roles?: string[] | null } | undefined
        const admin = user?.roles?.includes('admin')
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
    {
      name: 'roles',
      type: 'select',
      label: 'Ролі',
      access: {
        create: adminOnlyFieldAccess,
        read: adminOnlyFieldAccess,
        update: adminOnlyFieldAccess,
      },
      defaultValue: ['customer'],
      hasMany: true,
      hooks: {
        beforeChange: [ensureFirstUserIsAdmin],
      },
      options: [
        {
          label: 'Адміністратор',
          value: 'admin',
        },
        {
          label: 'Покупець',
          value: 'customer',
        },
      ],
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
