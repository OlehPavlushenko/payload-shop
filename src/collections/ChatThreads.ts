// «Чати» — conversations from the site's chat window (components/Chat): the visitor's name and phone or e-mail, the
// page and product they wrote from, the cart then, the messages (from the buyer, a manager — in Telegram or here
// in the admin — or the system), whether a buyer message waits for an answer, and the Telegram messages the bot
// posted for this thread (a manager's reply to any of them lands here: lib/chat.server). Admins only; the
// storefront reaches its own thread through /next/chat with the thread's secret token. The edit view opens on the
// conversation panel with a reply box (components/admin/ChatPanel); endpoints reply / close (./below).
// Payload collection config.
import type { CollectionConfig, Endpoint } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { checkRole } from '@/access/utilities'

// Written only by the chat itself (lib/chat.server, overrideAccess): the admin form's «Зберегти» must not overwrite
// the conversation with the copy it loaded earlier
const systemOnly = { update: () => false, create: () => false }

const manage: Endpoint = {
  path: '/:id/manage',
  method: 'post',
  handler: async (req) => {
    if (!req.user || !checkRole(['admin'], req.user as never)) return Response.json({ ok: false }, { status: 403 })
    const b = ((await req.json?.().catch(() => ({}))) ?? {}) as { action?: string; text?: string }
    const id = Number(req.routeParams?.id)
    const { managerReply, setStatus } = await import('@/lib/chat.server')
    if (b.action === 'reply') {
      const name = (req.user as { name?: string | null }).name || 'Менеджер'
      const r = await managerReply(req.payload, id, String(b.text ?? ''), name)
      return Response.json(r, { status: r.ok ? 200 : 400 })
    }
    if (b.action === 'close' || b.action === 'reopen') {
      await setStatus(req.payload, id, b.action === 'close' ? 'closed' : 'open')
      return Response.json({ ok: true })
    }
    if (b.action === 'seen') {
      await req.payload.update({ collection: 'chat-threads', id, data: { needsReply: false }, overrideAccess: true, context: { chatSkip: true } })
      return Response.json({ ok: true })
    }
    return Response.json({ ok: false, message: 'Невідома дія' }, { status: 400 })
  },
}

export const ChatThreads: CollectionConfig = {
  slug: 'chat-threads',
  labels: { singular: 'Чат', plural: 'Чати' },
  access: { create: adminOnly, read: adminOnly, update: adminOnly, delete: adminOnly },
  endpoints: [manage],
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'contact', 'status', 'needsReply', 'lastMessageAt', 'page'],
    description: 'Розмови з вікна чату на сайті. Менеджери відповідають у Telegram (відповіддю на повідомлення бота) або тут.',
    listSearchableFields: ['name', 'contact'],
  },
  defaultSort: '-lastMessageAt',
  fields: [
    { name: 'panel', type: 'ui', admin: { components: { Field: '@/components/admin/ChatPanel#ChatPanel' } } },
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', label: 'Імʼя', required: true, admin: { width: '34%' } },
        { name: 'contact', type: 'text', label: 'Телефон або email', required: true, index: true, admin: { width: '33%' } },
        {
          name: 'status',
          type: 'select',
          label: 'Стан',
          defaultValue: 'open',
          index: true,
          options: [
            { value: 'open', label: 'Відкритий' },
            { value: 'closed', label: 'Закритий' },
          ],
          admin: { width: '33%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'needsReply', type: 'checkbox', label: 'Чекає відповіді', index: true, admin: { width: '34%' } },
        { name: 'lastMessageAt', access: systemOnly, type: 'date', label: 'Останнє повідомлення', index: true, admin: { width: '33%', date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'unreadBuyer', access: systemOnly, type: 'number', label: 'Непрочитані покупцем', defaultValue: 0, admin: { width: '33%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'page', type: 'text', label: 'Сторінка', admin: { width: '50%' } },
        { name: 'productTitle', type: 'text', label: 'Товар', admin: { width: '50%' } },
      ],
    },
    { name: 'cart', type: 'textarea', label: 'Кошик на момент звернення', admin: { readOnly: true } },
    {
      name: 'messages', access: systemOnly,
      type: 'array',
      label: 'Повідомлення',
      admin: { hidden: true },
      fields: [
        { name: 'from', type: 'select', required: true, options: ['buyer', 'manager', 'system'].map((v) => ({ value: v, label: v })) },
        { name: 'text', type: 'textarea', required: true },
        { name: 'at', type: 'date', required: true },
        { name: 'by', type: 'text' },
        // «chat:message» of a manager's Telegram reply, so a reply read twice is added once
        { name: 'tg', type: 'text' },
      ],
    },
    { name: 'token', access: systemOnly, type: 'text', admin: { hidden: true } },
    { name: 'key', access: systemOnly, type: 'text', unique: true, index: true, admin: { hidden: true } },
    // The bot's messages for this thread in the managers' chats: [{ c: chat id, m: message id }]
    { name: 'tgMessages', access: systemOnly, type: 'json', admin: { hidden: true } },
  ],
}
