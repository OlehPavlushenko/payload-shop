// «План блогу» global: whether Claude writes blog drafts by itself, how often, and how the last run went. Changed on
// the page /admin/blog-plan (components/admin/BlogPlan); read and written by lib/blog/plan.server. Never read by the
// storefront, so nothing is revalidated. Payload global config.
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'
import { RHYTHMS } from '@/lib/blog/plan'

export const BlogPlan: GlobalConfig = {
  slug: 'blog-plan',
  label: 'План блогу: налаштування',
  access: { read: allow('content'), update: allow('content') },
  admin: { hidden: true },
  fields: [
    { name: 'enabled', type: 'checkbox', label: 'Писати чернетки автоматично' },
    { name: 'perWeek', type: 'select', label: 'Як часто', options: RHYTHMS },
    { name: 'lastRunAt', type: 'date', label: 'Остання чернетка', admin: { readOnly: true } },
    { name: 'lastError', type: 'text', label: 'Чому не вийшло', admin: { readOnly: true } },
  ],
}
