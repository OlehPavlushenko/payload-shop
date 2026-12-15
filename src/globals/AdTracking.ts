// «Реклама й конверсії» global (ad-tracking; app «ads» in «Додатки», owner only): the shop's ad accounts — Google
// Analytics 4 (measurement id + Measurement Protocol secret), Google Ads (conversion id + purchase label, Enhanced
// Conversions), Meta (pixel id + Conversions API token, test code) and an optional server-side Google Tag Manager
// address (the tags load from the shop's own subdomain, so blockers don't cut them). Secrets are read only on the
// server (access: owner); the storefront gets the public ids from components/AdPixels. `stats` (hidden json) =
// what the server sent (lib/ads/server). Endpoints (owner): GET /state, POST /test (a test purchase to Meta
// with the test code and to GA4's validation server). The page's panel = components/admin/AdTrackingPanel.
import type { GlobalConfig, PayloadRequest } from 'payload'

import { allow, can } from '@/access/roles'
import { fail } from '@/lib/api.server'

import { revalidateGlobal } from './revalidateGlobal'

type Handler = (req: PayloadRequest) => Promise<Response>
const owner =
  (fn: Handler): Handler =>
  async (req) => {
    if (!can(req.user, 'setup')) return fail('Лише для власника чи розробника', 403)
    try {
      return await fn(req)
    } catch (e) {
      return fail((e as Error).message)
    }
  }

export const AdTracking: GlobalConfig = {
  slug: 'ad-tracking',
  label: 'Реклама й конверсії',
  access: { read: allow('setup'), update: allow('setup') },
  admin: {
    description:
      'Покупки потрапляють у Google Analytics, Google Ads і Meta прямо з сервера магазину — їх не губить блокувальник реклами чи iOS. Працює лише для відвідувачів, які погодились на cookies.',
  },
  // The storefront caches only the public ids (components/AdPixels, tag global_ad-tracking)
  hooks: { afterChange: [revalidateGlobal] },
  endpoints: [
    {
      path: '/state',
      method: 'get',
      handler: owner(async (req) => {
        const { adState } = await import('@/lib/ads/server')
        return Response.json(await adState(req.payload))
      }),
    },
    {
      path: '/test',
      method: 'post',
      handler: owner(async (req) => {
        const { sendTest } = await import('@/lib/ads/server')
        return Response.json({ ok: true, results: await sendTest(req.payload) })
      }),
    },
  ],
  fields: [
    {
      name: 'panel',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/AdTrackingPanel#AdTrackingPanel' } },
    },
    {
      type: 'tabs',
      tabs: [
        {
          name: 'ga4',
          label: 'Google Analytics 4',
          fields: [
            {
              name: 'measurementId',
              type: 'text',
              label: 'Ідентифікатор потоку (G-…)',
              admin: {
                description:
                  'Analytics → Адміністратор → Потоки даних → ваш сайт → «Ідентифікатор вимірювання».',
              },
            },
            {
              name: 'apiSecret',
              type: 'text',
              label: 'Секрет Measurement Protocol',
              admin: {
                description:
                  'Там само → «Секрети API Measurement Protocol» → Створити. Покупки йдуть із сервера.',
              },
            },
          ],
        },
        {
          name: 'googleAds',
          label: 'Google Ads',
          fields: [
            {
              name: 'conversionId',
              type: 'text',
              label: 'Ідентифікатор конверсій (AW-…)',
              admin: {
                description:
                  'Google Ads → Цілі → Конверсії → «Покупка» → Налаштування тегу → «AW-…».',
              },
            },
            {
              name: 'purchaseLabel',
              type: 'text',
              label: 'Мітка конверсії «Покупка»',
              admin: {
                description:
                  'Частина після «/» у send_to («AW-123456789/AbCdEf…»). Увімкніть у Google Ads «Розширені конверсії» (тег Google).',
              },
            },
          ],
        },
        {
          name: 'meta',
          label: 'Meta (Facebook, Instagram)',
          fields: [
            {
              name: 'pixelId',
              type: 'text',
              label: 'Ідентифікатор пікселя',
              admin: {
                description: 'Events Manager → Джерела даних → ваш піксель → число під назвою.',
              },
            },
            {
              name: 'accessToken',
              type: 'text',
              label: 'Маркер доступу Conversions API',
              admin: {
                description:
                  'Events Manager → піксель → Налаштування → Conversions API → «Створити маркер доступу».',
              },
            },
            {
              name: 'testCode',
              type: 'text',
              label: 'Код тестових подій',
              admin: {
                description:
                  'Events Manager → «Тестування подій» (TEST…). Поки заповнений, покупки з сервера йдуть як тестові — очистіть після перевірки.',
              },
            },
          ],
        },
        {
          name: 'serverGtm',
          label: 'Серверний GTM',
          fields: [
            {
              name: 'url',
              type: 'text',
              label: 'Адреса серверного контейнера',
              admin: {
                description:
                  'Необов’язково. Напр. https://data.вашмагазин.ua — серверний контейнер Google Tag Manager на піддомені магазину (Stape, Google Cloud). Теги Google тоді завантажуються й надсилають дані через нього.',
              },
            },
          ],
        },
      ],
    },
    { name: 'stats', type: 'json', admin: { hidden: true } },
  ],
}
