// WayForPay for card payments (server only; ported from bioharmony/api/services/wayforpay.js + routes/callback.js):
// the payment form's fields signed with HMAC-MD5, the check of WayForPay's answer signature, and the signed
// «accept» reply to its server notification. Without WAYFORPAY_* env vars it uses WayForPay's public test
// merchant (test_merch_n1); in production the keys must be set on purpose, since with the public test secret
// anyone could sign an «Approved» answer — except a demo shop that asks for the test merchant with
// WAYFORPAY_TEST=1: the card form then goes to our own «Тестова оплата» page (/next/wayforpay/demo: «Оплатити (тест)» /
// «Відмова»), since WayForPay's test merchant wants a real card; no money moves. Remove it before a real launch
// (launch-check flags it). Uses node:crypto, lib/http.server (timing-safe compare).
import { createHmac } from 'node:crypto'

import { timingSafeEqualStr } from '@/lib/http.server'

export const WAYFORPAY_URL = 'https://secure.wayforpay.com/pay'

const TEST = { login: 'test_merch_n1', secret: 'flk3409refn54t54t*FNJRET' }

/** A demo on a live server that takes test cards on purpose (WAYFORPAY_TEST=1, no own keys). */
const testOnPurpose = () => process.env.WAYFORPAY_TEST === '1' && !process.env.WAYFORPAY_SECRET_KEY?.trim()

function creds() {
  const login = process.env.WAYFORPAY_MERCHANT_LOGIN || TEST.login
  const secret = process.env.WAYFORPAY_SECRET_KEY || TEST.secret
  if (process.env.NODE_ENV === 'production' && !process.env.WAYFORPAY_SECRET_KEY && !testOnPurpose()) {
    throw new Error('WAYFORPAY_SECRET_KEY is not set')
  }
  return { login, secret, test: login === TEST.login }
}

export const isTestMerchant = () => creds().test

/** Card payments can be taken: a live shop needs its own keys or WAYFORPAY_TEST=1 (without them the checkout
 *  hides the card and asks no card prepayment for cash on delivery); development and tests use the test merchant. */
export const cardReady = () => process.env.NODE_ENV !== 'production' || !!process.env.WAYFORPAY_SECRET_KEY?.trim() || testOnPurpose()

/** Where the browser posts the card form: our «Тестова оплата» page on a demo (WAYFORPAY_TEST=1), else WayForPay. */
export const payAction = (origin: string) => (testOnPurpose() ? `${origin}/next/wayforpay/demo` : WAYFORPAY_URL)
export const demoPayments = () => testOnPurpose()

/** The shop's payment methods as offered to buyers: «card» only when cardReady(). */
export const offeredPayments = <T extends string>(list: T[]) => list.filter((p) => p !== 'card' || cardReady())
/** The merchant login and secret (the refund call signs with them, lib/checkout/refund.server). */
export const wfpCreds = () => creds()

const hmac = (secret: string, parts: (string | number)[]) =>
  createHmac('md5', secret).update(parts.join(';')).digest('hex')

export type PayLine = { name: string; price: number; count: number }

/** Fields for the browser to post to WayForPay. amount and prices are hryvnias (not kopecks). */
export function paymentFields(o: {
  orderReference: string
  amount: number
  products: PayLine[]
  customer: { firstName: string; lastName: string; email: string; phone: string }
  returnUrl: string
  serviceUrl: string
  domain: string
}) {
  const { login, secret } = creds()
  const orderDate = Math.floor(Date.now() / 1000)
  const domain = process.env.WAYFORPAY_MERCHANT_DOMAIN || o.domain
  const sign = hmac(secret, [
    login,
    domain,
    o.orderReference,
    orderDate,
    o.amount,
    'UAH',
    ...o.products.map((p) => p.name),
    ...o.products.map((p) => p.count),
    ...o.products.map((p) => p.price),
  ])
  return {
    merchantAccount: login,
    merchantDomainName: domain,
    merchantTransactionSecureType: 'AUTO',
    orderReference: o.orderReference,
    orderDate: String(orderDate),
    amount: String(o.amount),
    currency: 'UAH',
    'productName[]': o.products.map((p) => p.name),
    'productPrice[]': o.products.map((p) => String(p.price)),
    'productCount[]': o.products.map((p) => String(p.count)),
    clientFirstName: o.customer.firstName,
    clientLastName: o.customer.lastName,
    clientEmail: o.customer.email,
    clientPhone: o.customer.phone,
    returnUrl: o.returnUrl,
    serviceUrl: o.serviceUrl,
    language: 'UA',
    merchantSignature: sign,
  }
}

const ANSWER_KEYS = ['merchantAccount', 'orderReference', 'amount', 'currency', 'authCode', 'cardPan', 'transactionStatus', 'reasonCode']

export type WfpAnswer = Record<string, string | number | undefined>

/** Is this answer really from WayForPay (signature over its fields)? */
export function answerSigned(data: WfpAnswer) {
  const { secret } = creds()
  return timingSafeEqualStr(hmac(secret, ANSWER_KEYS.map((k) => String(data[k] ?? ''))), String(data.merchantSignature ?? ''))
}

/** A WayForPay-like answer signed with our merchant secret — only for the demo payment page (demoPayments). */
export function demoAnswer(orderReference: string, amount: string, approved: boolean): WfpAnswer {
  const { login, secret } = creds()
  const a: WfpAnswer = {
    merchantAccount: login,
    orderReference,
    amount,
    currency: 'UAH',
    authCode: approved ? 'TEST' : '',
    cardPan: '41****1111',
    transactionStatus: approved ? 'Approved' : 'Declined',
    reasonCode: approved ? '1100' : '1105',
    reason: approved ? 'Ok' : 'Тестова відмова',
  }
  return { ...a, merchantSignature: hmac(secret, ANSWER_KEYS.map((k) => String(a[k] ?? ''))) }
}

export const PENDING = ['Pending', 'InProcessing', 'WaitingAuthComplete']

/** The reply WayForPay expects to its server notification. */
export function acceptReply(orderReference: string) {
  const { secret } = creds()
  const time = Math.floor(Date.now() / 1000)
  return { orderReference, status: 'accept', time, signature: hmac(secret, [orderReference, 'accept', time]) }
}
