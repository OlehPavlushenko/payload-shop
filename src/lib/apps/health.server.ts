// «Чи працює» for the apps page (components/admin/Apps; admin pass 2026-12-14: SMS showed «Увімкнено» while every SMS
// failed). For an app that is ON, a short owner-facing note when something it needs is missing — a key on the server,
// managers' Telegram, an ad id, a real card merchant — or its last attempt failed; null = nothing to report. Never names
// server variables (the owner reads «напишіть розробнику»). Reads globals and the SMS log through the Local API,
// lib/ai.server aiSettings, lib/sms.server providerKeySet, lib/merchant/api.server serviceKey.
import type { Payload } from 'payload'

import { aiSettings } from '@/lib/ai.server'
import { serviceKey } from '@/lib/merchant/api.server'
import { providerKeySet } from '@/lib/sms.server'

type G = Record<string, unknown> | null
const group = (g: G, k: string) => (g?.[k] ?? {}) as Record<string, unknown>
const filled = (v: unknown) => typeof v === 'string' && v.trim().length > 0
const DEV = 'напишіть розробнику'

/** Notes by app key (features/catalog and SETTING_APPS keys), only for apps that need attention. */
export async function appHealth(payload: Payload): Promise<Record<string, string>> {
  const read = (slug: string) =>
    payload
      .findGlobal({ slug: slug as never, depth: 0, overrideAccess: true })
      .catch(() => null) as Promise<G>
  const [checkout, ads, ai, lastSms] = await Promise.all([
    read('checkout-settings'),
    read('ad-tracking'),
    aiSettings(payload).catch(() => null),
    payload
      .find({
        collection: 'sms-log' as never,
        sort: '-createdAt',
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      .then((r) => (r.docs[0] ?? null) as { status?: string } | null)
      .catch(() => null),
  ])
  const notes: Record<string, string> = {}
  const telegram =
    process.env.TELEGRAM_BOT_TOKEN?.trim() &&
    Array.isArray(group(checkout, 'notify').telegram) &&
    (group(checkout, 'notify').telegram as unknown[]).length > 0
  const cardLive = !!(
    process.env.WAYFORPAY_MERCHANT_LOGIN?.trim() && process.env.WAYFORPAY_SECRET_KEY?.trim()
  )

  if (!ai?.enabled || !ai.hasKey)
    notes.quizAi = ai?.hasKey
      ? 'ШІ вимкнено в «Налаштування → Штучний інтелект» — квіз дає звичайну добірку.'
      : `Немає ключа ШІ — квіз дає звичайну добірку; ${DEV}.`
  if (!telegram) {
    notes.chat =
      'Менеджери не підключили Telegram: повідомлення видно лише в «Клієнти → Чати». Підключити — «Оформлення й доставка → Менеджерам».'
    notes.recovery =
      'Сповіщення в Telegram не підключені: незавершені оформлення видно лише на сторінці «Незавершені».'
  }
  if (!serviceKey()) notes.merchant = `Google Merchant ще не підключено — ${DEV}.`
  const a = (k: string, f: string) => filled(group(ads, k)[f])
  if (
    !a('ga4', 'measurementId') &&
    !a('googleAds', 'conversionId') &&
    !a('meta', 'pixelId') &&
    !a('tiktok', 'pixelId')
  )
    notes.ads =
      'Не вказано жодного рекламного кабінету (GA4, Google Ads, піксель Meta чи TikTok) — нічого не відстежується.'
  if (!cardLive) {
    notes.giftCards =
      'Оплата карткою ще не підключена (немає ключів WayForPay): сертифікат зараз не купити.'
    notes.subscriptions =
      'Оплата карткою ще не підключена (немає ключів WayForPay): підписки — лише з оплатою при отриманні.'
  }
  const sms = group(checkout, 'sms')
  const provider = sms.provider === 'turbosms' ? 'turbosms' : 'sendpulse'
  if (!providerKeySet(provider))
    notes.sms = `Сервіс SMS не підключено — SMS не надсилаються; ${DEV}.`
  else if (lastSms?.status === 'failed')
    notes.sms =
      'Остання SMS не надіслана — причина в «Оформлення й доставка → Покупцям → Останні SMS» (часто: немає оплаченого пакета чи не зареєстроване імʼя відправника).'
  return notes
}
