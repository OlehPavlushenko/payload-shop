// «Пошукові системи й ШІ» global (Налаштування, content editors): what search engines and AI assistants may read.
// - AI assistants: «Дозволити» (default) writes explicit Allow groups for their bots in /robots.txt (src/app/robots.ts);
//   «Заборонити» closes the shop to them. Google's AI answers come from Googlebot itself and aren't affected.
// - Site verification codes for Google Search Console and Bing Webmaster Tools (meta tags in the storefront layout).
// - «Опис для ШІ»: the intro of /llms.txt (src/app/llms.txt), a short map of the shop for AI assistants.
// - The status panel (components/admin/SearchStatus): IndexNow (lib/indexNow.server) on / off and the shop's files.
// No schema defaults (empty = allow / no codes / the footer's «Про магазин»). Saving drops the cached copy.
import type { GlobalConfig } from 'payload'
import { revalidatePath } from '@/lib/revalidate'

import { allow, can } from '@/access/roles'
import { indexNowLive } from '@/lib/indexNow.server'

import { revalidateGlobal } from './revalidateGlobal'

export const SearchEngines: GlobalConfig = {
  slug: 'search-engines',
  label: 'Пошукові системи й ШІ',
  access: { read: allow('content'), update: allow('content') },
  admin: {
    description:
      'Як магазин бачать Google, Bing і ШІ-асистенти (ChatGPT, Gemini, Perplexity, Claude): дозволи для ботів, коди підтвердження сайту, опис для ШІ.',
  },
  endpoints: [
    {
      path: '/status',
      method: 'get',
      handler: async (req) => {
        if (!can(req.user, 'content')) return Response.json({ ok: false }, { status: 403 })
        const access = (await req.payload
          .findGlobal({ slug: 'store-access', depth: 0, overrideAccess: true })
          .catch(() => null)) as { closed?: boolean } | null
        return Response.json({
          ok: true,
          site: process.env.NEXT_PUBLIC_SERVER_URL ?? '',
          indexNow: indexNowLive(),
          closed: Boolean(access?.closed),
        })
      },
    },
  ],
  hooks: {
    afterChange: [
      revalidateGlobal,
      ({ doc, req: { context } }) => {
        if (!context.disableRevalidate) {
          try {
            revalidatePath('/robots.txt')
            revalidatePath('/llms.txt')
          } catch {
            // outside a Next request (scripts)
          }
        }
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'status',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/SearchStatus#SearchStatus' } },
    },
    {
      name: 'aiBots',
      type: 'radio',
      label: 'ШІ-асистенти (ChatGPT, Perplexity, Claude, Gemini)',
      options: [
        { label: 'Дозволити — зможуть радити ваші товари', value: 'allow' },
        { label: 'Заборонити', value: 'block' },
      ],
      admin: {
        layout: 'vertical',
        description:
          'Відповіді ШІ в самому Google («Огляд від ШІ») беруться з звичайного індексу Google і від цього не залежать.',
      },
      // Empty means «allow» (robots.txt): show it chosen, so the form reads what is in effect
      hooks: { afterRead: [({ value }) => value || 'allow'] },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'googleVerification',
          type: 'text',
          label: 'Код Google Search Console',
          admin: {
            width: '50%',
            description: 'Search Console → Додати ресурс → «Тег HTML»: значення content="…".',
          },
        },
        {
          name: 'bingVerification',
          type: 'text',
          label: 'Код Bing Webmaster Tools',
          admin: {
            width: '50%',
            description: 'Bing Webmaster → «Мета-тег»: значення content="…" (msvalidate.01).',
          },
        },
      ],
    },
    {
      name: 'llmsIntro',
      type: 'textarea',
      label: 'Опис магазину для ШІ (llms.txt)',
      admin: {
        description:
          '2–4 речення: що продаєте, кому, чим відрізняєтесь, доставка й оплата. ШІ-асистенти читають це першим. Порожньо — береться «Про магазин» з підвалу.',
      },
    },
  ],
}
