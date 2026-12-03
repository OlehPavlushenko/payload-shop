// Floating contact button (server part): reads the Footer global's «Кнопка звʼязку на сайті» (on/off, hint, channels
// in order) and turns «Контакти» / «Соцмережі» into links — Telegram (the Telegram social), Viber (the Viber social,
// else viber://chat with the phone), a call (tel:) and Instagram; channels without a link are left out. Renders
// ./Client. Uses the cached Footer global.
import React from 'react'

import { getCachedGlobal } from '@/utilities/getGlobals'

import { FloatingContactClient, type Channel } from './Client'

export async function FloatingContact() {
  const footer = await getCachedGlobal('footer', 0)()
  const cfg = footer.contactButton
  if (cfg?.enabled === false) return null
  const social = (p: string) => (footer.socials ?? []).find((s) => s.platform === p)?.url || null
  const phone = footer.contacts?.phone ?? ''
  const digits = phone.replace(/\D/g, '')
  const links: Record<string, string | null> = {
    telegram: social('telegram'),
    viber: social('viber') || (digits ? `viber://chat?number=%2B${digits}` : null),
    phone: digits ? `tel:+${digits}` : null,
    instagram: social('instagram'),
  }
  const order = cfg?.channels?.length ? cfg.channels : ['telegram', 'viber', 'phone', 'instagram']
  const channels = order.flatMap((k): Channel[] => (links[k] ? [{ kind: k as Channel['kind'], href: links[k]!, phone: k === 'phone' ? phone : undefined }] : []))
  if (!channels.length) return null
  return <FloatingContactClient channels={channels} label={cfg?.label || 'Напишіть нам'} />
}
