// Lemika's AI: smart search and the chat assistant on, at most $5 a month, and its first «База знань» — the shop's own FAQ
// and the discount rules (nothing new is claimed here). An entry with the same question is left as it is, so answers edited
// in the admin stay; only the discount rules follow ./discounts (an old percent would be a false promise). Works only with ANTHROPIC_API_KEY on the server (a demo with OUTBOUND_OFF=1 also needs AI_ALLOWED=1).
// Run by ./index and ./runDiscounts.ts. Uses ./pages FAQ, ./discounts RULES, the Payload Local API.
import type { Payload } from 'payload'

import { RULES } from './discounts'
import { FAQ } from './pages'

const context = { disableRevalidate: true, skipHooks: true }

const KNOWLEDGE = [
  ...Object.values(FAQ),
  { question: 'Які є знижки? Чи є знижка на набір?', answer: RULES },
  {
    question: 'Чи можна запакувати на подарунок?',
    answer:
      'Так, у кошик можна додати [Подарункове пакування](/products/podarunkove-pakuvannia). Для замовлень від 1 500 ₴ воно в подарунок.',
  },
]

export async function fillAssistant(payload: Payload) {
  const settings = await payload.findGlobal({ slug: 'ai-settings', depth: 0, overrideAccess: true })
  await payload.updateGlobal({
    slug: 'ai-settings',
    overrideAccess: true,
    context,
    data: {
      ...settings,
      enabled: true,
      smartSearch: true,
      model: 'claude-haiku-5-5',
      monthlyLimitUsd: 5,
    } as never,
  })
  const footer = await payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true })
  await payload.updateGlobal({
    slug: 'footer',
    overrideAccess: true,
    context,
    data: {
      ...footer,
      contactButton: {
        ...footer.contactButton,
        chat: { ...footer.contactButton?.chat, ai: true },
      },
    } as never,
  })
  for (const { question, answer } of KNOWLEDGE) {
    const { docs } = await payload.find({
      collection: 'chat-knowledge',
      where: { question: { equals: question } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (docs[0] && answer === RULES)
      await payload.update({
        collection: 'chat-knowledge',
        id: docs[0].id,
        overrideAccess: true,
        context,
        data: { answer },
      })
    if (!docs[0])
      await payload.create({
        collection: 'chat-knowledge',
        overrideAccess: true,
        context,
        data: { question, answer, active: true } as never,
      })
  }
}
