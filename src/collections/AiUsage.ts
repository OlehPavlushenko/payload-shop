// «Журнал ШІ»: one row per call to Claude — what for (task), which model, tokens in and out, the cost in dollars,
// who asked, and the error if it failed or was refused (limit reached, AI off). Written only by lib/ai.server; the
// «Штучний інтелект» global sums it (spend this month, by task and by model). Not edited by hand; rows go after
// 13 months (lib/retention.server). Owner only.
import type { CollectionConfig } from 'payload'

import { allow } from '@/access/roles'

export const AiUsage: CollectionConfig = {
  slug: 'ai-usage',
  labels: { singular: 'Виклик ШІ', plural: 'Журнал ШІ' },
  admin: {
    hidden: true,
    useAsTitle: 'task',
    defaultColumns: ['createdAt', 'task', 'model', 'inputTokens', 'outputTokens', 'costUsd', 'ok'],
  },
  access: {
    read: allow('owner'),
    create: () => false,
    update: () => false,
    delete: allow('owner'),
  },
  fields: [
    { name: 'task', type: 'text', label: 'Завдання', index: true },
    { name: 'model', type: 'text', label: 'Модель', index: true },
    { name: 'inputTokens', type: 'number', label: 'Токени на вході' },
    { name: 'outputTokens', type: 'number', label: 'Токени на виході' },
    { name: 'costUsd', type: 'number', label: 'Вартість, $' },
    { name: 'ok', type: 'checkbox', label: 'Успішно' },
    { name: 'error', type: 'text', label: 'Помилка' },
    /** The staff member's id (a number, not a relationship: the row outlives the account). */
    { name: 'userId', type: 'number', label: 'Хто (id)' },
  ],
}
