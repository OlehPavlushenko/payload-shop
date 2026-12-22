// «Готовність до продажів» on the admin home (server component): what a new shop still has to set up before it
// sells for real, each with where to fix it — real WayForPay keys (not the public test merchant), the Nova Poshta
// key and the branch it sends from, an SMTP mailbox for the buyers' emails, Telegram for the managers, real bank
// details, a real cash register (not Checkbox's test one), the shop's phone and email, the full text of the public
// offer and the privacy policy, no made-up reviews, and the «demo» notice above the checkout form. What counts as a
// sample: lib/admin/readiness.
// Shown only while something is missing; folds (./SetupFold; its cookie is read here, next/headers, so the state is
// right from the first byte). Reads env vars (never prints them) and the globals.
import { cookies } from 'next/headers'
import type { Payload } from 'payload'
import React from 'react'

import { DEMO_REVIEW_DOMAIN, isStubText, isTestLicense, legalSlug } from '@/lib/admin/readiness'
import { cardReady, isTestMerchant } from '@/lib/checkout/wayforpay.server'
import { pluralUk } from '@/lib/plural'
import { deepText } from '@/lib/seo/generate.server'

import { SetupFold } from './SetupFold'

const SETUP_FOLD_COOKIE = 'bh-setup-fold'

/** Open or folded from the cookie «<seen>.<1|0>»: never seen → folded; changed since → open; else as left */
async function setupFoldOpen(sig: string) {
  const raw = (await cookies()).get(SETUP_FOLD_COOKIE)?.value
  if (!raw) return false
  const [seen, open] = raw.split('.')
  return seen !== sig ? true : open === '1'
}

const PRIVACY = 'privacy-policy'

/** A legal page: written in full (not a stub), and where to edit it (none → it has to be created) */
function legalPage(pages: { id: number; slug?: string | null }[], slug: string | null) {
  const page = pages.find((p) => p.slug === slug)
  return {
    ok: !!page && !isStubText(deepText(page).join(' ')),
    href: page ? `/admin/collections/pages/${page.id}` : undefined,
  }
}

type Item = { ok: boolean; label: string; hint: string; href?: string }

export async function SetupChecklist({ payload }: { payload: Payload }) {
  const [cs, footer, demoReviews] = await Promise.all([
    payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true }),
    payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true }),
    payload.count({
      collection: 'reviews',
      where: { email: { contains: DEMO_REVIEW_DOMAIN } },
      overrideAccess: true,
    }),
  ])
  const offerSlug = legalSlug(cs.termsLink)
  const { docs: legal } = await payload.find({
    collection: 'pages',
    where: {
      slug: { in: [PRIVACY, offerSlug].filter(Boolean) },
      _status: { equals: 'published' },
    },
    limit: 2,
    depth: 0,
    overrideAccess: true,
    select: { slug: true, layout: true },
  })
  const offer = legalPage(legal, offerSlug)
  const privacy = legalPage(legal, PRIVACY)
  const contacts = (footer as { contacts?: { phone?: string | null; email?: string | null } })
    .contacts
  const chats = Array.isArray(cs.notify?.telegram) ? cs.notify.telegram.length : 0
  const wfpKeys = !!process.env.WAYFORPAY_SECRET_KEY && !!process.env.WAYFORPAY_MERCHANT_LOGIN
  // The demo's WAYFORPAY_TEST=1 counts too: cards are taken without own keys (cardReady first: it never throws)
  const testMerchant = cardReady() && isTestMerchant()
  const checkboxKeys =
    !!process.env.CHECKBOX_LICENSE_KEY &&
    (!!process.env.CHECKBOX_PIN ||
      (!!process.env.CHECKBOX_LOGIN && !!process.env.CHECKBOX_PASSWORD))
  const testRegister = checkboxKeys && isTestLicense(process.env.CHECKBOX_LICENSE_KEY)
  const made = demoReviews.totalDocs

  const items: Item[] = [
    {
      ok: wfpKeys && !testMerchant,
      label: 'Оплата карткою (WayForPay)',
      hint: testMerchant
        ? 'Зараз тестовий мерчант: картки приймаються, але гроші не надходять. Передайте розробнику свій логін і секретний ключ із кабінету WayForPay.'
        : 'Поки ключів немає, покупці не бачать оплати карткою (і передоплати карткою за накладений платіж). Передайте розробнику логін мерчанта й секретний ключ із кабінету WayForPay — він впише їх на сервері.',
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
      ok: checkboxKeys && !testRegister,
      label: 'Фіскальні чеки (Checkbox)',
      hint: testRegister
        ? 'Зараз тестова каса: чеки не потрапляють у податкову. Передайте розробнику ключ ліцензії справжньої каси й PIN касира з кабінету Checkbox.'
        : 'Для оплати карткою потрібен чек ПРРО. Передайте розробнику ключ ліцензії каси й PIN касира з кабінету Checkbox.',
      href: '/admin/globals/checkout-settings',
    },
    {
      ok: !!contacts?.phone && !!contacts?.email,
      label: 'Телефон і email магазину',
      hint: 'Показуються в підвалі й листах.',
      href: '/admin/globals/footer',
    },
    {
      ok: !offerSlug || offer.ok,
      label: 'Публічна оферта',
      hint: offer.href
        ? 'На сторінці лише зразок. Впишіть повний текст: хто продає (ФОП, код, адреса), оплата, доставка, повернення.'
        : `Сторінка, на яку веде галочка в оформленні. Створіть і опублікуйте сторінку з адресою «${offerSlug}».`,
      href: offer.href ?? '/admin/collections/pages/create',
    },
    {
      ok: privacy.ok,
      label: 'Політика конфіденційності',
      hint: privacy.href
        ? 'На сторінці лише зразок. Впишіть, які дані збираєте, навіщо й кому передаєте.'
        : `На неї веде посилання в підвалі. Створіть і опублікуйте сторінку з адресою «${PRIVACY}».`,
      href: privacy.href ?? '/admin/collections/pages/create',
    },
    {
      ok: made === 0,
      label: 'Прибрати вигадані відгуки',
      hint: `На сайті ${made} ${pluralUk(made, ['відгук', 'відгуки', 'відгуків'])} зі зразка. Їх бачать покупці й Google, а це не справжні люди. Видаліть їх перед запуском.`,
      href: `/admin/collections/reviews?limit=100&where[or][0][and][0][email][contains]=${encodeURIComponent(DEMO_REVIEW_DOMAIN)}`,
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
