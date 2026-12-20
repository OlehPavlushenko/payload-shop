// CheckoutSettings tab «Менеджерам»: Telegram alerts and the managers e-mail list (changed only through their buttons: notifyEndpoints).
// Part of src/globals/CheckoutSettings.ts (the global assembles its tabs); field names and defaults are the schema.
import type { Tab } from 'payload'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'

export const managersTab: Tab = {
  label: 'Менеджерам',
  description: 'Telegram і пошта менеджерів: про що повідомляти.',
  fields: [
    {
      name: 'notify',
      type: 'group',
      // Managers' Telegram chats and e-mails: not in the public REST/GraphQL answer (the server reads them via the Local API)
      access: { read: adminOnlyFieldAccess },
      label: 'Сповіщення менеджерам (Telegram)',
      admin: {
        description:
          'Менеджер дізнається одразу: ім’я, телефон, товари, сума й посилання для клієнта.',
      },
      fields: [
        {
          name: 'connect',
          type: 'ui',
          admin: {
            components: { Field: '@/components/admin/NotifySettings#NotifySettings' },
          },
        },
        { name: 'telegram', type: 'json', admin: { hidden: true } },
        // The confirmed addresses (comma separated, read by lib/emails.server) and the ones waiting for their
        // letter: edited only through the list below (lib/managerEmails.server), never by the form
        {
          name: 'emails',
          type: 'text',
          label: 'Email менеджерів',
          admin: { hidden: true },
        },
        { name: 'emailPending', type: 'json', admin: { hidden: true } },
        {
          name: 'emailList',
          type: 'ui',
          admin: {
            components: { Field: '@/components/admin/NotifySettings#ManagerEmails' },
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'callback',
              type: 'checkbox',
              label: 'Просять передзвонити',
              defaultValue: true,
              admin: { width: '25%' },
            },
            {
              name: 'cardDeclined',
              type: 'checkbox',
              label: 'Картка не пройшла',
              defaultValue: true,
              admin: { width: '25%' },
            },
            {
              name: 'newOrder',
              type: 'checkbox',
              label: 'Кожне нове замовлення',
              defaultValue: false,
              admin: { width: '25%' },
            },
            // No defaultValue on purpose (empty = on): a schema default would rebuild the table on SQLite
            {
              name: 'lowStock',
              type: 'checkbox',
              label: 'Товар закінчується (≤ 5 шт.)',
              admin: { width: '25%' },
            },
          ],
        },
      ],
    },
  ],
}
