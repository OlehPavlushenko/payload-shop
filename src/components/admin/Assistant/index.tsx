// «Навчання помічника» (/admin/assistant, a custom view, job «orders»): where managers teach the site chat's AI
// assistant. Loads the knowledge base (collections/ChatKnowledge), the assistant's answers buyers marked 👎 in the last
// 30 days (chat-threads messages.rating) whose question isn't in the base yet, the product titles for the test box and the AI state («Штучний інтелект»
// on, the chat's model, whether the chat's «AI-помічник» is on); the page itself is ./Board (client). Payload Local
// API, ui/AdminPage, lib/ai.server aiSettings, lib/chat.server chatSettings, lib/ai/models.
import type { AdminViewServerProps } from 'payload'
import Link from 'next/link'
import React from 'react'

import { can } from '@/access/roles'
import { AdminPage } from '@/components/admin/ui/AdminPage'
import { aiSettings } from '@/lib/ai.server'
import { modelById } from '@/lib/ai/models'
import { chatSettings } from '@/lib/chat.server'

import { Board } from './Board'
import type { Disliked, Entry } from './kit'
import './index.scss'

const AI_NAME = 'AI-помічник'
/** The start of the «Не допомогло» window (30 days back). */
const monthAgo = () => new Date(Date.now() - 30 * 86400_000).toISOString()

export async function AssistantView(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  const { payload } = req
  const since = monthAgo()
  const [kb, products, threads, ai, chat] = await Promise.all([
    payload.find({
      collection: 'chat-knowledge',
      sort: '-updatedAt',
      limit: 1000,
      depth: 0,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'products',
      where: { _status: { equals: 'published' } },
      sort: 'title',
      limit: 1000,
      depth: 0,
      overrideAccess: true,
      select: { title: true },
    }),
    payload.find({
      collection: 'chat-threads',
      where: {
        and: [
          { 'messages.rating': { equals: 'down' } },
          { lastMessageAt: { greater_than: since } },
        ],
      },
      sort: '-lastMessageAt',
      limit: 30,
      depth: 0,
      overrideAccess: true,
    }),
    aiSettings(payload),
    chatSettings(payload),
  ])
  const titles = new Map(products.docs.map((p) => [p.id, p.title]))

  const entries: Entry[] = kb.docs.map((d) => {
    const product = typeof d.product === 'object' && d.product ? d.product.id : (d.product ?? null)
    return {
      id: d.id,
      question: d.question,
      answer: d.answer,
      product,
      productTitle: product ? (titles.get(product) ?? `Товар №${product}`) : '',
      active: d.active !== false,
      source: d.source ?? 'manual',
      authorName: d.authorName ?? '',
      updatedAt: d.updatedAt,
    }
  })

  // A 👎 answer whose question is already in the base counts as fixed
  const fixed = new Set(entries.map((e) => e.question.trim().toLowerCase()))
  const disliked: Disliked[] = threads.docs
    .flatMap((t) => {
      const msgs = t.messages ?? []
      return msgs.flatMap((m, i) =>
        m.by === AI_NAME && m.rating === 'down'
          ? [
              {
                key: `${t.id}-${m.id ?? i}`,
                thread: t.id,
                name: t.name,
                at: m.at,
                answer: m.text,
                question:
                  [...msgs.slice(0, i)].reverse().find((x) => x.from === 'buyer')?.text ?? '',
                productTitle: t.productTitle ?? '',
              },
            ]
          : [],
      )
    })
    .filter((d) => !fixed.has(d.question.trim().toLowerCase()))

  const model = modelById(ai.chatModel ?? ai.model).label
  const state = !ai.enabled
    ? { tone: 'bad', text: 'ШІ вимкнено — помічник не відповідає і перевірка не працює.' }
    : !ai.hasKey
      ? { tone: 'bad', text: 'Немає ключа ANTHROPIC_API_KEY на сервері.' }
      : !chat.ai
        ? {
            tone: 'warn',
            text: `Перевірка працює (${model}), але в чаті помічник вимкнений: «Контент → Підвал → Чат на сайті → AI-помічник».`,
          }
        : { tone: 'good', text: `Помічник відповідає в чаті · ${model}` }

  return (
    <AdminPage
      actions={
        can(req.user, 'owner') ? (
          <Link className="op-btn" href="/admin/globals/ai-settings">
            Модель і ліміт ШІ
          </Link>
        ) : undefined
      }
      className="assistant"
      job="orders"
      props={props}
      subtitle="Помічник у чаті відповідає з бази знань, сторінки товару, умов доставки й каталогу. Тут — його відповіді магазину: що додати, перевірити й виправити."
      title="Навчання помічника"
    >
      <Board
        disliked={disliked}
        entries={entries}
        products={products.docs.map((p) => ({ id: p.id, title: p.title }))}
        state={state as { tone: 'good' | 'warn' | 'bad'; text: string }}
      />
    </AdminPage>
  )
}
