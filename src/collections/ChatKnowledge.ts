// «База знань» of the chat assistant: the shop's own answers — a buyer's question and how the shop answers it
// (returns, how to take a product, contraindications, delivery details…), optionally about one product. The assistant
// (lib/chat/ai.server) reads the matching entries first and keeps to them. Entries come from the admin page
// «Навчання помічника» (/admin/assistant, components/admin/Assistant: write one, «Виправити» a test answer), from
// «У базу знань» on a chat message (components/admin/ChatPanel) and from Telegram (a manager answers «/kb» to a
// chat message: lib/chat.server). Endpoint POST /api/chat-knowledge/try { question, product? } — a test answer that
// is not sent to anybody. Job «orders» (managers answer chats). Payload collection config.
import type { CollectionConfig, Endpoint } from 'payload'

import { allow, can } from '@/access/roles'

export const KNOWLEDGE_SOURCES = [
  { value: 'manual', label: 'Вручну' },
  { value: 'chat', label: 'З чату в адмінці' },
  { value: 'telegram', label: 'З Telegram' },
  { value: 'test', label: 'Зі сторінки перевірки' },
]

const nameOf = (user: unknown) => {
  const u = user as { name?: string | null; email?: string | null } | null
  return u?.name || u?.email || 'Менеджер'
}

const tryIt: Endpoint = {
  path: '/try',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'orders'))
      return Response.json({ ok: false, message: 'Немає доступу' }, { status: 403 })
    const b = ((await req.json?.().catch(() => ({}))) ?? {}) as {
      question?: unknown
      product?: unknown
    }
    const question = String(b.question ?? '')
      .trim()
      .slice(0, 1000)
    if (question.length < 2)
      return Response.json({ ok: false, message: 'Напишіть питання' }, { status: 400 })
    const { tryAssistant } = await import('@/lib/chat/ai.server')
    const r = await tryAssistant(
      req.payload,
      question,
      Number(b.product) || null,
      Number(req.user?.id) || null,
    )
    return Response.json({ ok: true, ...r })
  },
}

export const ChatKnowledge: CollectionConfig = {
  slug: 'chat-knowledge',
  labels: { singular: 'Відповідь', plural: 'База знань помічника' },
  admin: {
    useAsTitle: 'question',
    defaultColumns: ['question', 'product', 'active', 'source', 'updatedAt'],
    description:
      'Відповіді магазину, якими AI-помічник у чаті користується в першу чергу. Зручніше — на сторінці «Клієнти → Навчання помічника».',
    listSearchableFields: ['question', 'answer'],
  },
  defaultSort: '-updatedAt',
  access: {
    read: allow('orders'),
    create: allow('orders'),
    update: allow('orders'),
    delete: allow('orders'),
  },
  endpoints: [tryIt],
  hooks: {
    beforeChange: [
      ({ data, operation, req }) => {
        if (operation === 'create' && req.user) data.authorName = nameOf(req.user)
        return data
      },
    ],
  },
  fields: [
    {
      name: 'question',
      type: 'text',
      label: 'Питання покупця',
      required: true,
      admin: {
        description: 'Як покупець питає — своїми словами. Схожі питання помічник теж впізнає.',
      },
    },
    {
      name: 'answer',
      type: 'textarea',
      label: 'Відповідь магазину',
      required: true,
      admin: {
        description:
          'Що відповісти: факти, умови, посилання на товар у вигляді [Назва](/products/адреса).',
      },
    },
    {
      name: 'product',
      type: 'relationship',
      relationTo: 'products',
      label: 'Про товар',
      admin: { position: 'sidebar', description: 'Порожньо — загальне питання.' },
    },
    {
      name: 'active',
      type: 'checkbox',
      label: 'Використовувати',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'source',
      type: 'select',
      label: 'Звідки',
      defaultValue: 'manual',
      options: KNOWLEDGE_SOURCES,
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'authorName',
      type: 'text',
      label: 'Хто додав',
      admin: { position: 'sidebar', readOnly: true },
    },
    // The Telegram message the entry came from («chat:message»), so a «/kb» read twice is saved once
    { name: 'sourceRef', type: 'text', index: true, admin: { hidden: true } },
  ],
}
