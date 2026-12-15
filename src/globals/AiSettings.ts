// «Штучний інтелект» global (Налаштування, owner only): Claude on/off, which model (Haiku 5.5 — the cheapest, for
// the demo; Sonnet 5.5; Opus 5.5), the site chat's own model (empty = the same), the monthly limit in dollars, and the spend panel (components/admin/AiSpend:
// this month / today / last month, by task and by model, the latest calls, «Перевірити звʼязок»). The key itself is
// only the server's ANTHROPIC_API_KEY — never stored here. Endpoints under /api/globals/ai-settings:
//   GET  /spend → lib/ai.server aiSpend()
//   POST /test  → a one-line call with the chosen model (costs a fraction of a cent)
// and, for content editors, the writers for search (lib/ai/writers.server; components/admin/AiWriters):
//   POST /faq { collection, id } → { items }, /intro { id } → { text }, /article { id, topic } → { title },
//   /description { id } (product draft) → {}, and for whoever answers reviews /review-reply { id } → { text }
// No schema defaults (lib/ai/models DEFAULT_MODEL / DEFAULT_LIMIT_USD apply while empty).
import type { Endpoint, GlobalConfig, PayloadRequest } from 'payload'

import { allow, can } from '@/access/roles'
import { AI_MODELS, DEFAULT_LIMIT_USD } from '@/lib/ai/models'

import { revalidateGlobal } from './revalidateGlobal'

const owner =
  (
    fn: (req: PayloadRequest) => Promise<object>,
    job: 'owner' | 'content' | 'reviews' = 'owner',
  ): Endpoint['handler'] =>
  async (req) => {
    if (!can(req.user, job))
      return Response.json(
        { ok: false, message: job === 'owner' ? 'Лише для власника' : 'Немає доступу' },
        { status: 403 },
      )
    try {
      return Response.json({ ok: true, ...(await fn(req)) })
    } catch (e) {
      return Response.json({ ok: false, message: (e as Error).message }, { status: 400 })
    }
  }

const body = async (req: PayloadRequest) =>
  ((await req.json?.().catch(() => ({}))) ?? {}) as Record<string, unknown>
const idOf = (v: unknown) => {
  const n = Number(v)
  if (!Number.isInteger(n) || n <= 0) throw new Error('Спершу збережіть сторінку')
  return n
}

const endpoints: Endpoint[] = [
  // The writers for search (lib/ai/writers.server), for whoever edits content
  {
    path: '/faq',
    method: 'post',
    handler: owner(async (req) => {
      const b = await body(req)
      const collection = b.collection === 'categories' ? 'categories' : 'products'
      return {
        items: await (
          await import('@/lib/ai/writers.server')
        ).suggestFaq(req, collection, idOf(b.id)),
      }
    }, 'content'),
  },
  {
    path: '/intro',
    method: 'post',
    handler: owner(
      async (req) => ({
        text: await (
          await import('@/lib/ai/writers.server')
        ).writeIntro(req, idOf((await body(req)).id)),
      }),
      'content',
    ),
  },
  {
    path: '/article',
    method: 'post',
    handler: owner(async (req) => {
      const b = await body(req)
      const topic = String(b.topic ?? '')
        .trim()
        .slice(0, 300)
      if (topic.length < 5) throw new Error('Напишіть тему або питання читача')
      return (await import('@/lib/ai/writers.server')).writeArticle(req, idOf(b.id), topic)
    }, 'content'),
  },
  {
    path: '/description',
    method: 'post',
    handler: owner(async (req) => {
      await (
        await import('@/lib/ai/writers.server')
      ).writeProductDescription(req, idOf((await body(req)).id))
      return {}
    }, 'content'),
  },
  {
    path: '/review-reply',
    method: 'post',
    handler: owner(
      async (req) => ({
        text: await (
          await import('@/lib/ai/writers.server')
        ).writeReviewReply(req, idOf((await body(req)).id)),
      }),
      'reviews',
    ),
  },
  {
    path: '/spend',
    method: 'get',
    handler: owner(async (req) => (await import('@/lib/ai.server')).aiSpend(req.payload)),
  },
  {
    path: '/test',
    method: 'post',
    handler: owner(async (req) => {
      const { askAI } = await import('@/lib/ai.server')
      const r = await askAI(req.payload, {
        task: 'test',
        system:
          'Ти помічник українського інтернет-магазину. Відповідай українською, одним коротким реченням.',
        prompt: 'Привітайся з власником магазину і скажи, що звʼязок працює.',
        maxTokens: 400,
        userId: Number(req.user?.id) || null,
      })
      if (!r.ok) throw new Error(r.reason)
      return { text: r.text, model: r.model, usd: r.usd }
    }),
  },
]

export const AiSettings: GlobalConfig = {
  slug: 'ai-settings',
  label: 'Штучний інтелект',
  access: { read: allow('owner'), update: allow('owner') },
  admin: {
    description:
      'Claude від Anthropic пише SEO-заголовки й описи за кнопкою «Згенерувати». Тут — яка модель працює, скільки дозволено витратити за місяць і скільки вже витрачено. Ключ доступу зберігається лише на сервері — його налаштовує розробник.',
  },
  endpoints,
  // The storefront reads «enabled» through getCachedGlobal (the chat's «AI-помічник»): saving drops that copy
  hooks: { afterChange: [revalidateGlobal] },
  fields: [
    {
      name: 'spend',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/AiSpend#AiSpend' } },
    },
    {
      name: 'enabled',
      type: 'checkbox',
      label: 'Увімкнути ШІ',
      admin: {
        description:
          'Якщо вимкнути — «Згенерувати» пише за шаблонами, як раніше, і нічого не витрачає.',
      },
    },
    {
      name: 'smartSearch',
      type: 'checkbox',
      label: 'Розумний пошук на сайті',
      admin: {
        description:
          'Покупець пише своїми словами («щось для суглобів до 1000 грн», «подарунок мамі для шкіри») — ШІ підбирає товари за змістом, складом і ціною. Працює, коли звичайний пошук нічого не знайшов або запит схожий на речення; однакові запити відповідаються з памʼяті 6 годин.',
      },
    },
    {
      name: 'model',
      type: 'radio',
      label: 'Модель',
      options: AI_MODELS.map((m) => ({
        label: `${m.label} — $${m.input} / $${m.output} за 1 млн токенів`,
        value: m.id,
      })),
      admin: {
        layout: 'vertical',
        description:
          'Ціна — за мільйон токенів на вході / на виході (≈ 700 тис. слів). Один SEO-заголовок на Haiku коштує соті частки цента.',
      },
    },
    {
      name: 'chatModel',
      type: 'select',
      label: 'Модель для чату на сайті',
      options: AI_MODELS.map((m) => ({ label: m.label, value: m.id })),
      admin: {
        description:
          'Порожньо — та сама, що вище. Для чату з покупцями краще Sonnet: розумніше підбирає товари й тримається бази знань (≈ 1 цент за відповідь), а тексти й SEO лишаються на дешевшій моделі.',
        placeholder: 'Як основна модель',
      },
    },
    {
      name: 'monthlyLimitUsd',
      type: 'number',
      label: 'Ліміт на місяць, $',
      min: 0,
      admin: {
        description: `Коли витрати за календарний місяць дійдуть до ліміту, ШІ зупиниться до 1-го числа (кнопки працюватимуть за шаблонами). Порожньо — $${DEFAULT_LIMIT_USD}.`,
        placeholder: String(DEFAULT_LIMIT_USD),
      },
    },
  ],
}
