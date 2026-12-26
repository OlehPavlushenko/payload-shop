// «Теми для блогу»: questions the shop's blog should answer, each with its state — an idea (Claude's, or a person's),
// in the queue, written (the draft post it became), or skipped (never offered again). The blog plan
// (lib/blog/plan.server: the job blogPlanDaily and the page /admin/blog-plan, components/admin/BlogPlan) takes the
// oldest in the queue, writes the draft and links it here. Endpoints POST /api/blog-topics/propose and /:id/write
// (./BlogTopics.endpoints). Job «content». Payload collection config.
import type { CollectionConfig } from 'payload'

import { allow } from '@/access/roles'

import { blogTopicEndpoints } from './BlogTopics.endpoints'

export const TOPIC_STATUSES = [
  { value: 'idea', label: 'Ідея' },
  { value: 'queue', label: 'У черзі' },
  { value: 'written', label: 'Написано' },
  { value: 'skipped', label: 'Пропущено' },
]

export const BlogTopics: CollectionConfig = {
  slug: 'blog-topics',
  labels: { singular: 'Тема', plural: 'Теми для блогу' },
  admin: {
    useAsTitle: 'question',
    defaultColumns: ['question', 'status', 'category', 'post', 'updatedAt'],
    description: 'Зручніше — на сторінці «Контент → План блогу».',
    listSearchableFields: ['question', 'note'],
  },
  defaultSort: '-updatedAt',
  access: {
    read: allow('content'),
    create: allow('content'),
    update: allow('content'),
    delete: allow('content'),
  },
  endpoints: blogTopicEndpoints,
  fields: [
    {
      name: 'question',
      type: 'text',
      label: 'Тема або питання читача',
      required: true,
      maxLength: 300,
      admin: { description: 'Як люди питають у Google: «Який сортер обрати дитині в 2 роки?»' },
    },
    {
      name: 'note',
      type: 'textarea',
      label: 'Що врахувати',
      maxLength: 1000,
      admin: { description: 'Про що обовʼязково розповісти, які товари згадати. Необовʼязково.' },
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      label: 'Розділ каталогу',
      admin: { position: 'sidebar' },
    },
    {
      name: 'status',
      type: 'select',
      label: 'Стан',
      required: true,
      defaultValue: 'queue',
      index: true,
      options: TOPIC_STATUSES,
      admin: { position: 'sidebar' },
    },
    {
      name: 'source',
      type: 'select',
      label: 'Звідки',
      defaultValue: 'manual',
      options: [
        { value: 'manual', label: 'Вручну' },
        { value: 'ai', label: 'Запропонував ШІ' },
      ],
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'post',
      type: 'relationship',
      relationTo: 'posts',
      label: 'Стаття',
      index: true,
      admin: { position: 'sidebar', readOnly: true },
    },
  ],
}
