// Checkout choices and the form's rules, shared by the checkout page (browser) and the order endpoint
// (server): carriers (Nova Poshta, Ukrposhta, Meest, Delivery), delivery methods (branch, postomat, courier),
// payment types (card through WayForPay, cash on delivery, bank transfer), the form's shape and its check.
// Plain TypeScript, no imports.

export const CARRIERS = {
  np: {
    label: 'Нова Пошта',
    days: '1–2 дні',
    logo: '/checkout/np.png',
    postomat: true,
    courier: true,
    directory: true,
  },
  ukrposhta: {
    label: 'Укрпошта',
    days: '3–5 днів',
    logo: '/checkout/ukrposhta-mark.png',
    postomat: false,
    courier: true,
    directory: false,
  },
  meest: {
    label: 'Meest',
    days: '1–3 дні',
    logo: '/checkout/meest.png',
    postomat: true,
    courier: false,
    directory: true,
  },
  delivery: {
    label: 'Delivery',
    days: '2–3 дні',
    logo: '/checkout/delivery.jpg',
    postomat: false,
    courier: false,
    directory: true,
  },
} as const
export type Carrier = keyof typeof CARRIERS

export const METHODS = {
  warehouse: 'Відділення',
  postomat: 'Поштомат',
  courier: 'Кур’єр',
} as const
export type Method = keyof typeof METHODS

export const PAYMENTS = {
  card: {
    label: 'Оплата карткою онлайн',
    hint: 'Visa, Mastercard, Apple Pay, Google Pay — через WayForPay',
  },
  cod: { label: 'Накладений платіж', hint: 'Оплата при отриманні, комісія перевізника ~2% + 20 ₴' },
  bank: { label: 'Переказ на рахунок', hint: 'Реквізити покажемо після оформлення' },
} as const
export type PaymentType = keyof typeof PAYMENTS

export const QUICK_CITIES = ['Київ', 'Дніпро', 'Харків', 'Одеса', 'Львів']

export type CheckoutForm = {
  fullName: string
  email: string
  phone: string
  dontCall: boolean
  /** «Хочу отримувати знижки й новини» — the email joins the newsletter (Subscribers → SendPulse) */
  subscribe: boolean
  carrier: Carrier
  method: Method
  city: string
  cityRef: string
  point: string
  pointRef: string
  zip: string
  street: string
  house: string
  apartment: string
  payment: PaymentType
  comment: string
}

export const EMPTY_FORM: CheckoutForm = {
  fullName: '',
  email: '',
  phone: '',
  dontCall: false,
  subscribe: false,
  carrier: 'np',
  method: 'warehouse',
  city: '',
  cityRef: '',
  point: '',
  pointRef: '',
  zip: '',
  street: '',
  house: '',
  apartment: '',
  payment: 'card',
  comment: '',
}

export const digits = (s: string) => String(s || '').replace(/\D/g, '')

/** «+380 67 123 45 67» from whatever was typed (0671234567, 380…, +38 067…). */
export function formatPhone(input: string) {
  let d = digits(input)
  if (d.startsWith('0')) d = '38' + d
  else if (d.startsWith('80')) d = '3' + d
  else if (d && !d.startsWith('380')) d = '380' + d
  d = d.slice(0, 12)
  if (!d) return ''
  const p = [d.slice(0, 3), d.slice(3, 5), d.slice(5, 8), d.slice(8, 10), d.slice(10, 12)].filter(
    Boolean,
  )
  return '+' + p.join(' ')
}

const NAME = /^[\p{L}'’ʼ.\- ]+$/u
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** A method the carrier offers (Meest has no courier, Ukrposhta no postomats…), else a branch. */
export function methodFor(carrier: Carrier, method: Method): Method {
  const c = CARRIERS[carrier]
  if (method === 'postomat' && !c.postomat) return 'warehouse'
  if (method === 'courier' && !c.courier) return 'warehouse'
  return method
}

export type FormErrors = Partial<Record<keyof CheckoutForm, string>>

/** Field errors in Ukrainian; empty when the form can be sent. */
export function checkForm(f: CheckoutForm): FormErrors {
  const e: FormErrors = {}
  const name = f.fullName.trim()
  if (name.split(/\s+/).filter(Boolean).length < 2) e.fullName = 'Вкажіть ім’я та прізвище'
  else if (!NAME.test(name)) e.fullName = 'Лише літери'
  if (f.email.trim() && !EMAIL.test(f.email.trim())) e.email = 'Перевірте email'
  if (digits(f.phone).length !== 12 || !digits(f.phone).startsWith('380'))
    e.phone = 'Телефон у форматі +380 XX XXX XX XX'
  if (!CARRIERS[f.carrier]) e.carrier = 'Оберіть перевізника'
  if (!f.city.trim()) e.city = 'Вкажіть місто'
  if (f.method === 'courier') {
    if (!f.street.trim()) e.street = 'Вкажіть вулицю'
    if (!f.house.trim()) e.house = 'Вкажіть'
  } else if (f.carrier === 'ukrposhta') {
    if (!/^\d{5}$/.test(f.zip.trim())) e.zip = 'Індекс — 5 цифр'
  } else if (!f.point.trim()) {
    e.point = f.method === 'postomat' ? 'Оберіть поштомат' : 'Оберіть відділення'
  }
  if (!PAYMENTS[f.payment]) e.payment = 'Оберіть спосіб оплати'
  return e
}

/** One line for the order and the thank-you page: «Нова Пошта, відділення: Відділення №3 …». */
export function deliveryLine(
  f: Pick<
    CheckoutForm,
    'carrier' | 'method' | 'city' | 'point' | 'zip' | 'street' | 'house' | 'apartment'
  >,
) {
  const carrier = CARRIERS[f.carrier]?.label ?? f.carrier
  if (f.method === 'courier') {
    return `${carrier}, кур’єр: ${f.city}, ${f.street} ${f.house}${f.apartment ? `, кв. ${f.apartment}` : ''}`
  }
  if (f.carrier === 'ukrposhta') return `${carrier}: ${f.city}, індекс ${f.zip}`
  return `${carrier}, ${METHODS[f.method].toLowerCase()}: ${f.city}, ${f.point}`
}

// ── The order's way through the shop (the order's status; the plugin's values kept) ──
export type Tone = 'good' | 'warn' | 'bad' | 'muted'

// The order's stages with the admin badge's tone
export const ORDER_STAGES = [
  { value: 'processing', label: 'Нове', hint: 'Подзвонити й підтвердити', tone: 'warn' },
  { value: 'confirmed', label: 'Підтверджене', hint: 'Зібрати й створити ТТН', tone: 'muted' },
  { value: 'shipped', label: 'Відправлене', hint: 'Їде до покупця', tone: 'muted' },
  { value: 'completed', label: 'Отримане', hint: 'Покупець забрав', tone: 'good' },
  {
    value: 'partiallyRefunded',
    label: 'Частково повернене',
    hint: 'Частину коштів повернули',
    tone: 'warn',
  },
  { value: 'cancelled', label: 'Скасоване', hint: '', tone: 'bad' },
  { value: 'refunded', label: 'Повернене', hint: '', tone: 'bad' },
] as const satisfies readonly { value: string; label: string; hint: string; tone: Tone }[]
export const stageLabel = (v?: string | null) =>
  ORDER_STAGES.find((s) => s.value === v)?.label ?? v ?? ''
export const stageTone = (v?: string | null): Tone =>
  ORDER_STAGES.find((s) => s.value === v)?.tone ?? 'muted'

// The order's payment state (orders.paymentStatus) with the admin badge's tone
export const PAYMENT_STATUSES = [
  { value: 'pending', label: 'Очікує оплати', tone: 'warn' },
  { value: 'paid', label: 'Оплачено', tone: 'good' },
  { value: 'failed', label: 'Оплата не пройшла', tone: 'bad' },
  { value: 'cod', label: 'При отриманні', tone: 'muted' },
  { value: 'partiallyRefunded', label: 'Частково повернуто', tone: 'warn' },
  { value: 'refunded', label: 'Гроші повернуто', tone: 'muted' },
] as const satisfies readonly { value: string; label: string; tone: Tone }[]
const payment = (v?: string | null) => PAYMENT_STATUSES.find((s) => s.value === (v ?? 'pending'))
export const paymentLabel = (v?: string | null) => payment(v)?.label ?? v ?? ''
export const paymentTone = (v?: string | null): Tone => payment(v)?.tone ?? 'muted'

export const CANCEL_REASONS = [
  { value: 'customer', label: 'Покупець передумав' },
  { value: 'no-answer', label: 'Не відповідає' },
  { value: 'declined', label: 'Оплата не пройшла' },
  { value: 'inventory', label: 'Немає в наявності' },
  { value: 'refused', label: 'Не забрав посилку' },
  { value: 'other', label: 'Інше' },
]
