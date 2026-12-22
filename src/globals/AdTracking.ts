// «Реклама й конверсії» global (ad-tracking; app «ads» in «Додатки», owner only): the shop's ad accounts — Google
// Analytics 4 (measurement id + Measurement Protocol secret), Google Ads (conversion id + purchase label, Enhanced
// Conversions), Meta (pixel id + Conversions API token, test code), TikTok (the same for its Events API) and an
// optional server-side Google Tag Manager address (the tags load from the shop's own subdomain, so blockers don't cut them). Secrets are read only on the
// server (access: owner); the storefront gets the public ids from components/AdPixels. `stats` (hidden json) =
// what the server sent (lib/ads/server). Endpoints (owner): GET /state, POST /test (a test purchase to Meta
// and TikTok with the test code and to GA4's validation server; AdTracking.endpoints.ts). The page's panel =
// components/admin/AdTrackingPanel.
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'

import { adTrackingEndpoints } from './AdTracking.endpoints'
import { revalidateGlobal } from './revalidateGlobal'

export const AdTracking: GlobalConfig = {
  slug: 'ad-tracking',
  label: 'Реклама й конверсії',
  access: { read: allow('setup'), update: allow('setup') },
  admin: {
    description:
      'Покупки потрапляють у Google Analytics, Meta і TikTok прямо з сервера магазину — їх не губить блокувальник реклами чи iOS. Працює лише для відвідувачів, які погодились на cookies.',
  },
  // The storefront caches only the public ids (components/AdPixels, tag global_ad-tracking)
  hooks: { afterChange: [revalidateGlobal] },
  endpoints: adTrackingEndpoints,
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
          name: 'tiktok',
          label: 'TikTok',
          fields: [
            {
              name: 'pixelId',
              type: 'text',
              label: 'Ідентифікатор пікселя',
              admin: {
                description:
                  'TikTok Ads Manager → Events Manager → ваш піксель → код під назвою (великі літери й цифри).',
              },
            },
            {
              name: 'accessToken',
              type: 'text',
              label: 'Маркер доступу Events API',
              admin: {
                description:
                  'Там само → налаштування пікселя → Events API → створити маркер доступу. Покупки йдуть із сервера.',
              },
            },
            {
              name: 'testCode',
              type: 'text',
              label: 'Код тестових подій',
              admin: {
                description:
                  'Events Manager → ваш піксель → «Test Events». Поки заповнений, покупки з сервера йдуть як тестові — очистіть після перевірки.',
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
