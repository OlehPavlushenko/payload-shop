// Where an order came from (ported from bioharmony/api/services/attribution.js + the theme's custom.js «bh-attr»).
// Browser: rememberVisit() keeps the first visit and the last visit that brought something (UTM tags, click ids,
// a referrer from another site) for 30 days in localStorage; readAttribution() gives them to the checkout.
// Server: channelOf() names the channel (Google Ads, Meta Ads, email, organic search, direct…), sourceOf()
// makes the order's «source» group. Plain TypeScript.

export type Touch = {
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  utm_content?: string
  utm_term?: string
  gclid?: string
  fbclid?: string
  ttclid?: string
  referrer?: string
  landing?: string
  at?: string
}
export type Attribution = { first?: Touch; last?: Touch }

export const CHANNELS = {
  google_ads: 'Google Ads',
  meta_ads: 'Meta Ads',
  tiktok_ads: 'TikTok Ads',
  email: 'Email-розсилка',
  telegram: 'Telegram',
  viber: 'Viber',
  social: 'Соцмережі (органіка)',
  organic_search: 'Пошук (органіка)',
  campaign: 'Інша кампанія',
  referral: 'Переходи з сайтів',
  direct: 'Прямий захід',
  phone: 'Телефон (менеджер)',
  subscription: 'Підписка (повторне)',
} as const
export type Channel = keyof typeof CHANNELS

/** Where a buyer wrote from when a manager takes the order in the admin («Нове замовлення»), with the button's word. */
export const MANUAL_CHANNELS: { value: Channel; label: string }[] = [
  { value: 'phone', label: 'Дзвінок' },
  { value: 'social', label: 'Instagram / Facebook' },
  { value: 'viber', label: 'Viber' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'direct', label: 'Інше' },
]

const host = (url?: string) => {
  try {
    return new URL(url ?? '').host.replace(/^www\./, '')
  } catch {
    return ''
  }
}
const has = (s: unknown, ...words: string[]) =>
  words.some((w) =>
    String(s ?? '')
      .toLowerCase()
      .includes(w),
  )

export function channelOf(t: Touch = {}): Channel {
  const src = t.utm_source
  const med = t.utm_medium
  const ref = host(t.referrer)
  if (t.gclid || (has(src, 'google') && has(med, 'cpc', 'paid', 'ppc'))) return 'google_ads'
  if (t.fbclid && has(med, 'cpc', 'paid', 'ads')) return 'meta_ads'
  if (
    has(src, 'facebook', 'instagram', 'meta', 'fb', 'ig') &&
    has(med, 'cpc', 'paid', 'ads', 'cpm')
  )
    return 'meta_ads'
  if (t.ttclid || (has(src, 'tiktok') && has(med, 'cpc', 'paid', 'ads'))) return 'tiktok_ads'
  if (has(med, 'email', 'newsletter') || has(src, 'klaviyo', 'mailchimp', 'esputnik', 'sendpulse'))
    return 'email'
  if (has(src, 'telegram') || has(ref, 't.me', 'telegram')) return 'telegram'
  if (has(src, 'viber') || has(ref, 'viber')) return 'viber'
  if (
    t.fbclid ||
    has(src, 'facebook', 'instagram', 'tiktok') ||
    has(ref, 'facebook', 'instagram', 'tiktok', 'youtube')
  )
    return 'social'
  if (has(ref, 'google.', 'bing.', 'duckduckgo', 'yahoo.', 'ecosia')) return 'organic_search'
  if (src || med) return 'campaign'
  if (ref) return 'referral'
  return 'direct'
}

const cut = (v: unknown, n = 200) => (typeof v === 'string' && v ? v.slice(0, n) : undefined)
const cleanTouch = (t: unknown): Touch => {
  const o = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>
  return {
    utm_source: cut(o.utm_source, 100),
    utm_medium: cut(o.utm_medium, 100),
    utm_campaign: cut(o.utm_campaign, 150),
    utm_content: cut(o.utm_content, 150),
    utm_term: cut(o.utm_term, 150),
    gclid: cut(o.gclid, 200),
    fbclid: cut(o.fbclid, 200),
    ttclid: cut(o.ttclid, 200),
    referrer: cut(o.referrer, 300),
    landing: cut(o.landing, 300),
    at: cut(o.at, 40),
  }
}

/** The order's «source» group from what the browser sent (untrusted: cut to size). */
export function sourceOf(raw: unknown) {
  const a = (raw && typeof raw === 'object' ? raw : {}) as Attribution
  const last = cleanTouch(a.last)
  const first = cleanTouch(a.first)
  return {
    channel: channelOf(last),
    firstChannel: channelOf(first),
    utmSource: last.utm_source ?? '',
    utmMedium: last.utm_medium ?? '',
    utmCampaign: last.utm_campaign ?? '',
    referrer: last.referrer ?? '',
    landing: last.landing ?? '',
    firstVisit: first.at ?? '',
  }
}

// ── Browser ──
const KEY = 'bh-attr'
const DAYS30 = 30 * 86400_000

export function readAttribution(): Attribution {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || '{}') as Attribution & { savedAt?: number }
    if (a.savedAt && Date.now() - a.savedAt > DAYS30) return {}
    return { first: a.first, last: a.last }
  } catch {
    return {}
  }
}

/** On every page load: the first visit once, the last one whenever it carries marks or comes from another site. */
export function rememberVisit() {
  try {
    const url = new URL(location.href)
    const p = url.searchParams
    const ref =
      document.referrer && host(document.referrer) !== url.host.replace(/^www\./, '')
        ? document.referrer
        : ''
    const touch: Touch = {
      utm_source: p.get('utm_source') ?? undefined,
      utm_medium: p.get('utm_medium') ?? undefined,
      utm_campaign: p.get('utm_campaign') ?? undefined,
      utm_content: p.get('utm_content') ?? undefined,
      utm_term: p.get('utm_term') ?? undefined,
      gclid: p.get('gclid') ?? undefined,
      fbclid: p.get('fbclid') ?? undefined,
      ttclid: p.get('ttclid') ?? undefined,
      referrer: ref || undefined,
      landing: url.pathname + url.search,
      at: new Date().toISOString(),
    }
    const marked = Object.entries(touch).some(([k, v]) => v && !['landing', 'at'].includes(k))
    const saved = readAttribution()
    if (saved.first && !marked) return
    localStorage.setItem(
      KEY,
      JSON.stringify({
        first: saved.first ?? touch,
        last: marked || !saved.last ? touch : saved.last,
        savedAt: Date.now(),
      }),
    )
  } catch {
    // storage blocked: no attribution
  }
}
