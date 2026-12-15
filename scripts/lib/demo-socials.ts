// Demo social links in the footer (a step of `pnpm seed:demo`, re-runnable): the Footer global gets all six
// networks in one order — Telegram, Viber, Instagram, Facebook, TikTok, YouTube. A link the shop already has (e.g.
// the real Telegram from the theme import) is kept; missing ones get demo addresses, Viber a chat with the shop's
// phone (viber://chat). Payload Local API.
import type { Payload, RequestContext } from 'payload'

type Platform = 'telegram' | 'viber' | 'instagram' | 'facebook' | 'tiktok' | 'youtube'

const ORDER: Platform[] = ['telegram', 'viber', 'instagram', 'facebook', 'tiktok', 'youtube']

const DEMO: Record<Platform, string> = {
  telegram: 'https://t.me/bioharmony_com_ua',
  viber: '',
  instagram: 'https://www.instagram.com/bioharmony.ua',
  facebook: 'https://www.facebook.com/bioharmony.ua',
  tiktok: 'https://www.tiktok.com/@bioharmony.ua',
  youtube: 'https://www.youtube.com/@bioharmony_ua',
}

export async function seedDemoSocials(payload: Payload, context: RequestContext) {
  const footer = await payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true })
  const have = new Map((footer.socials ?? []).map((s) => [s.platform as Platform, s.url]))
  const digits = (footer.contacts?.phone ?? '').replace(/\D/g, '')
  const socials = ORDER.flatMap((platform) => {
    const url =
      have.get(platform) ||
      (platform === 'viber' ? (digits ? `viber://chat?number=%2B${digits}` : '') : DEMO[platform])
    return url ? [{ platform, url }] : []
  })
  await payload.updateGlobal({ slug: 'footer', data: { socials }, overrideAccess: true, context })
  return `footer socials: ${socials.map((s) => s.platform).join(', ')}`
}
