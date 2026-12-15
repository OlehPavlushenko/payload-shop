// Floating contact button (server part): reads the Footer global's «Кнопка звʼязку на сайті» (on/off, hint, channels
// in order) and turns «Контакти» / «Соцмережі» into links — Telegram (the Telegram social), Viber (the Viber social,
// else viber://chat with the phone), a call (tel:) and Instagram; channels without a link are left out. Renders
// ./Client, with the site chat's settings (components/Chat) first when it is on. Uses the cached Footer global.
import React from 'react'

import { featureOn } from '@/lib/features'
import { getCachedGlobal } from '@/utilities/getGlobals'

import type { ChatConfig } from '@/components/Chat/ChatWindow'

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
  const channels = order.flatMap((k): Channel[] =>
    links[k]
      ? [{ kind: k as Channel['kind'], href: links[k]!, phone: k === 'phone' ? phone : undefined }]
      : [],
  )
  const c = cfg?.chat
  // «AI-помічник» answers only when it's on here, AI is on in «Штучний інтелект» and the server has the key
  const aiOn =
    c?.ai === true &&
    Boolean(process.env.ANTHROPIC_API_KEY) &&
    Boolean((await getCachedGlobal('ai-settings', 0)().catch(() => null))?.enabled)
  const chat: ChatConfig | null =
    c?.enabled === false || !featureOn('chat')
      ? null
      : {
          greeting:
            c?.greeting || 'Вітаємо! Напишіть питання — підкажемо з вибором, доставкою чи оплатою.',
          replyTime: c?.replyTime || '15 хвилин',
          from: c?.hoursFrom ?? 9,
          to: c?.hoursTo ?? 20,
          days: (c?.days?.length ? c.days : ['1', '2', '3', '4', '5', '6']) as string[],
          turnstileKey: process.env.TURNSTILE_SITE_KEY || null,
          ai: aiOn,
        }
  if (!channels.length && !chat) return null
  return (
    <FloatingContactClient channels={channels} chat={chat} label={cfg?.label || 'Напишіть нам'} />
  )
}
