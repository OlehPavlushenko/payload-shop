// «Готовність до продажів» on the admin home (server component): what a new shop still has to set up before it
// sells for real, each with where to fix it — real WayForPay keys (not the public test merchant), the Nova Poshta
// key and the branch it sends from, an SMTP mailbox for the buyers' emails, Telegram for the managers, real bank
// details, the shop's phone and email, the public offer page, and the «demo» notice above the checkout form.
// Shown only while something is missing; folds (./SetupFold; its cookie is read here, next/headers, so the state is
// right from the first byte). Reads env vars (never prints them) and the globals.
import { cookies } from 'next/headers'
import type { Payload } from 'payload'
import React from 'react'

import { SetupFold } from './SetupFold'

const SETUP_FOLD_COOKIE = 'bh-setup-fold'

/** Open or folded from the cookie «<seen>.<1|0>»: never seen → folded; changed since → open; else as left */
async function setupFoldOpen(sig: string) {
  const raw = (await cookies()).get(SETUP_FOLD_COOKIE)?.value
  if (!raw) return false
  const [seen, open] = raw.split('.')
  return seen !== sig ? true : open === '1'
}

type Item = { ok: boolean; label: string; hint: string; href?: string }

export async function SetupChecklist({ payload }: { payload: Payload }) {
  const [cs, footer, offer] = await Promise.all([
    payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true }),
    payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true }),
    payload
      .find({
        collection: 'pages',
        where: { slug: { equals: 'terms-and-conditions' } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => ({ docs: [] })),
  ])
  const contacts = (footer as { contacts?: { phone?: string | null; email?: string | null } })
    .contacts
  const chats = Array.isArray(cs.notify?.telegram) ? cs.notify.telegram.length : 0
  const termsPath = (cs.termsLink || '/terms-and-conditions').replace(/^\//, '')

  const items: Item[] = [
    {
      ok: !!process.env.WAYFORPAY_SECRET_KEY && !!process.env.WAYFORPAY_MERCHANT_LOGIN,
      label: 'Оплата карткою (WayForPay)',
      hint: 'Поки ключів немає, покупці не бачать оплати карткою (і передоплати карткою за накладений платіж). Передайте розробнику логін мерчанта й секретний ключ із кабінету WayForPay — він впише їх на сервері.',
    },
    {
      ok: !!process.env.NOVA_POSHTA_API_KEY && !!cs.novaPoshta?.pointRef,
      label: 'Нова Пошта: ключ і відділення відправлення',
      hint: process.env.NOVA_POSHTA_API_KEY
        ? 'Оберіть відділення, з якого відправляєте.'
        : 'Передайте розробнику ключ API з кабінету Нової Пошти (Налаштування → Безпека).',
      href: '/admin/globals/checkout-settings',
    },
    {
      ok: !!process.env.SMTP_HOST,
      label: 'Пошта для листів покупцям',
      hint: 'Листи «прийнято» й «відправлено» поки йдуть у тестову скриньку. Передайте розробнику дані поштової скриньки магазину (напр. Gmail з паролем застосунку).',
    },
    {
      ok: !!process.env.TELEGRAM_BOT_TOKEN && chats > 0,
      label: 'Сповіщення менеджерам у Telegram',
      hint: process.env.TELEGRAM_BOT_TOKEN
        ? 'Натисніть «Підключити Telegram» і Start у боті.'
        : 'Створіть бота в @BotFather і передайте розробнику його токен.',
      href: '/admin/globals/checkout-settings',
    },
    {
      ok: !!cs.bank?.iban && !/демо|0000 0000/i.test(cs.bank.iban),
      label: 'Реквізити для переказу',
      hint: 'Зараз зразок. Впишіть свій IBAN і отримувача — або вимкніть «Переказ на рахунок».',
      href: '/admin/globals/checkout-settings',
    },
    {
      ok: !!process.env.SENDPULSE_CLIENT_ID && !!process.env.SENDPULSE_CLIENT_SECRET,
      label: 'Розсилки (SendPulse)',
      hint: 'Підписники збираються, але ще не йдуть у SendPulse. Передайте розробнику ID і Secret з SendPulse (Налаштування → API).',
      href: '/admin/globals/promo',
    },
    {
      ok:
        !!process.env.CHECKBOX_LICENSE_KEY &&
        (!!process.env.CHECKBOX_PIN ||
          (!!process.env.CHECKBOX_LOGIN && !!process.env.CHECKBOX_PASSWORD)),
      label: 'Фіскальні чеки (Checkbox)',
      hint: 'Для оплати карткою потрібен чек ПРРО. Передайте розробнику ключ ліцензії каси й PIN касира з кабінету Checkbox.',
      href: '/admin/globals/checkout-settings',
    },
    {
      ok: !!contacts?.phone && !!contacts?.email,
      label: 'Телефон і email магазину',
      hint: 'Показуються в підвалі й листах.',
      href: '/admin/globals/footer',
    },
    {
      ok: offer.docs.length > 0 || termsPath !== 'terms-and-conditions',
      label: 'Публічна оферта',
      hint: 'Сторінка, на яку веде галочка в оформленні. Створіть сторінку зі slug «terms-and-conditions».',
      href: '/admin/collections/pages/create',
    },
    {
      ok: !/демо/i.test(cs.notice ?? ''),
      label: 'Прибрати напис «Демо-магазин»',
      hint: 'Примітка над формою оформлення досі каже, що замовлення тестові.',
      href: '/admin/globals/checkout-settings',
    },
  ]
  const done = items.filter((i) => i.ok).length
  if (done === items.length) return null
  const sig = items.map((i) => (i.ok ? '1' : '0')).join('')
  const open = await setupFoldOpen(sig)

  return (
    <SetupFold
      cookie={SETUP_FOLD_COOKIE}
      done={done}
      initialOpen={open}
      sig={sig}
      total={items.length}
    >
      <ul>
        {items.map((i) => (
          <li className={i.ok ? 'is-ok' : ''} key={i.label}>
            <b aria-hidden>{i.ok ? '✓' : '!'}</b>
            <span>
              {i.href && !i.ok ? <a href={i.href}>{i.label}</a> : i.label}
              {!i.ok && <small>{i.hint}</small>}
            </span>
          </li>
        ))}
      </ul>
    </SetupFold>
  )
}
