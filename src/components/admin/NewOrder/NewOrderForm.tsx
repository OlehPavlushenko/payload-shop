// The «Нове замовлення» form (client part of ./index): the buyer (phone first — a known phone fills the name, e-mail
// and last delivery from their previous order), where they wrote from, the goods (search by name or SKU, a variant is
// its own row; quantity, remove), a promo code, delivery (carrier, branch / parcel locker / courier, the carrier's
// directory through /next/delivery and ./Lookup), payment, a comment and «already agreed» (the order starts as
// «Підтверджене»). The right column keeps the sums priced by the server with the shop's discounts (POST
// /api/orders/manual/preview, debounced), so the manager says the same total the site would. «Створити» → POST
// /api/orders/manual/create; then the order's number, its page for the buyer (card payment, tracking) to copy, and
// «Відкрити замовлення». Uses lib/checkout/options, lib/attribution, lib/admin/format; styles ./index.scss.
'use client'

import Link from 'next/link'
import React, { useCallback, useEffect, useMemo, useState } from 'react'

import { uahExact } from '@/lib/admin/format'
import { MANUAL_CHANNELS, type Channel } from '@/lib/attribution'
import { pluralUk } from '@/lib/plural'
import {
  CARRIERS,
  METHODS,
  PAYMENTS,
  type Carrier,
  type Method,
  type PaymentType,
} from '@/lib/checkout/options'

import { Lookup, type Option } from './Lookup'

type Line = {
  key: string
  product: number
  variant: number | null
  title: string
  options: string
  image: string | null
  price: number
  inventory: number
  quantity: number
}
type Found = {
  id: number
  title: string
  sku: string
  price: number
  inventory: number
  image: string | null
  variants: { id: number; label: string; price: number; inventory: number }[]
}
type Preview = {
  lines: {
    product: number
    variant: number | null
    title: string
    options: string
    price: number
    quantity: number
    total: number
    gift: boolean
  }[]
  subtotal: number
  discountTotal: number
  goods: number
  applied: { title: string; amount: number; code: string | null }[]
  freeShipping: boolean
  code: { ok: boolean; info?: boolean; message?: string } | null
  errors: string[]
}
type Delivery = {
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
}
type Errors = Partial<Record<string, string>>

const EMPTY_DELIVERY: Delivery = {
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
}

const methodsOf = (c: Carrier): Method[] => [
  'warehouse',
  ...(CARRIERS[c].postomat ? (['postomat'] as Method[]) : []),
  ...(CARRIERS[c].courier ? (['courier'] as Method[]) : []),
]

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { credentials: 'include', ...init })
  const j = await r.json().catch(() => ({}))
  if (!r.ok && !(j && typeof j === 'object' && 'errors' in j))
    throw new Error(
      (j as { message?: string; error?: string }).message ??
        (j as { error?: string }).error ??
        'Помилка',
    )
  return j as T
}
const post = <T,>(url: string, body: unknown) =>
  getJson<T>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

function Field({
  label,
  error,
  children,
  wide,
}: {
  label: string
  error?: string
  children: React.ReactNode
  wide?: boolean
}) {
  return (
    <label className={`no-field${wide ? ' no-field--wide' : ''}`}>
      <span>{label}</span>
      {children}
      <small className="no-field__error" role={error ? 'alert' : undefined}>
        {error ?? ''}
      </small>
    </label>
  )
}

export function NewOrderForm() {
  const [phone, setPhone] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [channel, setChannel] = useState<Channel>('phone')
  const [known, setKnown] = useState<{ orders: number; lastNumber: number } | null>(null)
  const [lines, setLines] = useState<Line[]>([])
  const [search, setSearch] = useState('')
  const [code, setCode] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [pricing, setPricing] = useState(false)
  const [d, setD] = useState<Delivery>(EMPTY_DELIVERY)
  const [payment, setPayment] = useState<PaymentType>('cod')
  const [comment, setComment] = useState('')
  const [confirmed, setConfirmed] = useState(true)
  const [errors, setErrors] = useState<Errors>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ id: number; number: number; link: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const setDel = (patch: Partial<Delivery>) => setD((x) => ({ ...x, ...patch }))

  // A known phone: the name, e-mail and the last delivery from the previous order (only into empty fields)
  const lookupBuyer = async () => {
    const digitsOnly = phone.replace(/\D/g, '')
    if (digitsOnly.length < 10) return setKnown(null)
    const r = await getJson<{
      found: boolean
      orders?: number
      lastNumber?: number
      fullName?: string
      email?: string
      delivery?: Partial<Delivery> | null
    }>(`/api/orders/manual/buyer?phone=${encodeURIComponent(phone)}`).catch(() => null)
    if (!r?.found) return setKnown(null)
    setKnown({ orders: r.orders ?? 1, lastNumber: r.lastNumber ?? 0 })
    if (!fullName && r.fullName) setFullName(r.fullName)
    if (!email && r.email) setEmail(r.email)
    const del = r.delivery
    if (del?.carrier && del.carrier in CARRIERS && !d.city) {
      setD({
        ...EMPTY_DELIVERY,
        ...Object.fromEntries(
          Object.entries(del).filter(([k, v]) => k in EMPTY_DELIVERY && typeof v === 'string'),
        ),
      } as Delivery)
    }
  }

  // Product search: a product with variants gives one row per variant
  const loadProducts = useCallback(
    async (q: string): Promise<Option<Omit<Line, 'key' | 'quantity'>>[]> => {
      const r = await getJson<{ products: Found[] }>(
        `/api/orders/manual/products?q=${encodeURIComponent(q)}`,
      )
      return r.products.flatMap((p): Option<Omit<Line, 'key' | 'quantity'>>[] =>
        p.variants.length
          ? p.variants.map((v) => ({
              key: `${p.id}:${v.id}`,
              label: `${p.title} — ${v.label}`,
              hint: `${uahExact(v.price)} · ${v.inventory > 0 ? `є ${v.inventory} шт.` : 'немає'}`,
              value: {
                product: p.id,
                variant: v.id,
                title: p.title,
                options: v.label,
                image: p.image,
                price: v.price,
                inventory: v.inventory,
              },
            }))
          : [
              {
                key: `${p.id}`,
                label: p.title,
                hint: `${uahExact(p.price)} · ${p.inventory > 0 ? `є ${p.inventory} шт.` : 'немає'}${p.sku ? ` · ${p.sku}` : ''}`,
                value: {
                  product: p.id,
                  variant: null,
                  title: p.title,
                  options: '',
                  image: p.image,
                  price: p.price,
                  inventory: p.inventory,
                },
              },
            ],
      )
    },
    [],
  )

  const addLine = (o: Option<Omit<Line, 'key' | 'quantity'>>) => {
    setSearch('')
    setLines((ls) => {
      const have = ls.find((l) => l.key === o.key)
      if (have) return ls.map((l) => (l.key === o.key ? { ...l, quantity: l.quantity + 1 } : l))
      return [...ls, { ...o.value, key: o.key, quantity: 1 }]
    })
  }
  const setQty = (key: string, q: number) =>
    setLines((ls) =>
      ls.map((l) => (l.key === key ? { ...l, quantity: Math.max(1, Math.min(99, q || 1)) } : l)),
    )

  // The server's prices and discounts for these lines (debounced)
  const items = useMemo(
    () => lines.map((l) => ({ product: l.product, variant: l.variant, quantity: l.quantity })),
    [lines],
  )
  useEffect(() => {
    if (!items.length) return
    let live = true
    const t = setTimeout(() => {
      setPricing(true)
      post<Preview>('/api/orders/manual/preview', { items, code, phone, email })
        .then((p) => live && setPreview(p))
        .catch(() => live && setPreview(null))
        .finally(() => live && setPricing(false))
    }, 350)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [items, code, phone, email])

  const cities = useCallback(
    async (q: string) =>
      (
        await getJson<{ id: string; name: string; hint?: string }[]>(
          `/next/delivery?carrier=${d.carrier}&list=cities&q=${encodeURIComponent(q)}`,
        )
      ).map((c) => ({ key: c.id, label: c.name, hint: c.hint, value: c })),
    [d.carrier],
  )
  const points = useCallback(
    async (q: string) =>
      (
        await getJson<{ id: string; name: string }[]>(
          `/next/delivery?carrier=${d.carrier}&list=points&city=${encodeURIComponent(d.cityRef)}&type=${d.method === 'postomat' ? 'postomat' : 'branch'}&q=${encodeURIComponent(q)}`,
        )
      ).map((p) => ({ key: p.id, label: p.name, value: p })),
    [d.carrier, d.cityRef, d.method],
  )

  const submit = async () => {
    setMessage('')
    setErrors({})
    if (!lines.length) return setMessage('Додайте хоча б один товар.')
    setBusy(true)
    try {
      const r = await post<{
        ok: boolean
        id?: number
        number?: number
        link?: string
        message?: string
        errors?: Errors
      }>('/api/orders/manual/create', {
        form: { fullName, phone, email, ...d, payment, comment, dontCall: false, subscribe: false },
        items,
        code,
        channel,
        confirmed,
      })
      if (!r.ok) {
        setErrors(r.errors ?? {})
        setMessage(r.message ?? 'Не вдалося створити замовлення.')
        return
      }
      setDone({ id: r.id!, number: r.number!, link: r.link! })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="op-card new-order__done">
        <b className="op-big">Замовлення №{done.number} створено</b>
        <p className="op-muted">
          {confirmed
            ? 'Воно вже «Підтверджене» — можна збирати й створювати ТТН.'
            : 'Воно в «Нових» — підтвердьте після дзвінка.'}
          {payment === 'card'
            ? ' Надішліть покупцю посилання — там кнопка оплати карткою.'
            : ' Посилання на сторінку замовлення можна надіслати покупцю: там статус і ТТН.'}
        </p>
        <div className="op-row">
          <input
            aria-label="Посилання для покупця"
            className="op-input new-order__link"
            readOnly
            value={done.link}
          />
          <button
            className="op-btn"
            onClick={() => {
              void navigator.clipboard?.writeText(done.link)
              setCopied(true)
            }}
            type="button"
          >
            <span className="op-swap">
              <span style={{ visibility: copied ? 'hidden' : undefined }}>Копіювати</span>
              <span style={{ visibility: copied ? undefined : 'hidden' }}>Скопійовано</span>
            </span>
          </button>
        </div>
        <div className="op-row">
          <Link
            className="op-btn op-btn--primary op-btn--lg"
            href={`/admin/collections/orders/${done.id}`}
          >
            Відкрити замовлення
          </Link>
          <button
            className="op-btn op-btn--lg"
            onClick={() => window.location.reload()}
            type="button"
          >
            Ще одне замовлення
          </button>
        </div>
      </div>
    )
  }

  // No goods: no sums (an old answer isn't shown)
  const pv = lines.length ? preview : null
  const totalWithDelivery = pv ? pv.goods : lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const short = lines.filter((l) => l.quantity > l.inventory)

  return (
    <div className="new-order__grid">
      <div className="new-order__col">
        <section className="op-card">
          <h2>Покупець</h2>
          <div className="no-grid no-grid--3">
            <Field error={errors.phone} label="Телефон">
              <input
                className="op-input op-input--wide"
                inputMode="tel"
                onBlur={() => void lookupBuyer()}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+380 67 123 45 67"
                value={phone}
              />
            </Field>
            <Field error={errors.fullName} label="Ім’я та прізвище">
              <input
                className="op-input op-input--wide"
                onChange={(e) => setFullName(e.target.value)}
                value={fullName}
              />
            </Field>
            <Field error={errors.email} label="E-mail (необов’язково)">
              <input
                className="op-input op-input--wide"
                inputMode="email"
                onChange={(e) => setEmail(e.target.value)}
                value={email}
              />
            </Field>
          </div>
          <p className="no-known op-muted" aria-live="polite">
            {known
              ? `Уже замовляв ${known.orders} ${pluralUk(known.orders, ['раз', 'рази', 'разів'])}, останнє — №${known.lastNumber}. Ім’я й доставку підставили з нього.`
              : ''}
          </p>
          <div className="no-chips" role="radiogroup" aria-label="Звідки звернувся">
            <span className="op-muted">Звідки:</span>
            {MANUAL_CHANNELS.map((c) => (
              <button
                aria-checked={channel === c.value}
                className={`op-chip${channel === c.value ? ' is-on' : ''}`}
                key={c.value}
                onClick={() => setChannel(c.value)}
                role="radio"
                type="button"
              >
                {c.label}
              </button>
            ))}
          </div>
        </section>

        <section className="op-card">
          <h2>Товари</h2>
          <Lookup<Omit<Line, 'key' | 'quantity'>>
            empty="Такого товару немає серед опублікованих"
            load={loadProducts}
            onChange={setSearch}
            onPick={addLine}
            placeholder="Назва або артикул товару…"
            render={(o) => (
              <span className="no-product">
                {o.value.image ? <img alt="" src={o.value.image} /> : <i aria-hidden />}
                <span>
                  <span>{o.label}</span>
                  <small>{o.hint}</small>
                </span>
              </span>
            )}
            value={search}
          />
          {lines.length > 0 ? (
            <ul className="no-lines">
              {lines.map((l) => {
                const priced = pv?.lines.find(
                  (x) => !x.gift && x.product === l.product && x.variant === l.variant,
                )
                return (
                  <li key={l.key}>
                    {l.image ? <img alt="" src={l.image} /> : <i aria-hidden />}
                    <span className="no-lines__name">
                      <b>{l.title}</b>
                      <small>
                        {l.options && `${l.options} · `}
                        {uahExact(l.price)} за шт. ·{' '}
                        <span className={l.quantity > l.inventory ? 'no-bad' : undefined}>
                          {l.inventory > 0 ? `є ${l.inventory} шт.` : 'немає в наявності'}
                        </span>
                      </small>
                    </span>
                    <span className="no-qty">
                      <button
                        aria-label="Менше"
                        onClick={() => setQty(l.key, l.quantity - 1)}
                        type="button"
                      >
                        −
                      </button>
                      <input
                        aria-label="Кількість"
                        inputMode="numeric"
                        onChange={(e) => setQty(l.key, Number(e.target.value))}
                        value={l.quantity}
                      />
                      <button
                        aria-label="Більше"
                        onClick={() => setQty(l.key, l.quantity + 1)}
                        type="button"
                      >
                        +
                      </button>
                    </span>
                    <span className="no-lines__sum">
                      {priced && priced.total < l.price * l.quantity && (
                        <s>{uahExact(l.price * l.quantity)}</s>
                      )}
                      <b>{uahExact(priced?.total ?? l.price * l.quantity)}</b>
                    </span>
                    <button
                      aria-label={`Прибрати «${l.title}»`}
                      className="op-mini"
                      onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                      type="button"
                    >
                      Прибрати
                    </button>
                  </li>
                )
              })}
              {pv?.lines
                .filter((x) => x.gift)
                .map((g) => (
                  <li className="is-gift" key={`gift-${g.product}`}>
                    <i aria-hidden />
                    <span className="no-lines__name">
                      <b>{g.title}</b>
                      <small>Подарунок за знижкою</small>
                    </span>
                    <span />
                    <span className="no-lines__sum">
                      <b>{uahExact(g.total)}</b>
                    </span>
                    <span />
                  </li>
                ))}
            </ul>
          ) : (
            <p className="op-muted no-empty">
              Знайдіть товар за назвою або артикулом і натисніть на нього.
            </p>
          )}
          {short.length > 0 && (
            <p className="op-note op-note--bad">
              Не вистачає на складі:{' '}
              {short.map((l) => `«${l.title}${l.options ? ` ${l.options}` : ''}»`).join(', ')}.
              Зменшіть кількість або оновіть залишок.
            </p>
          )}
        </section>

        <section className="op-card">
          <h2>Доставка</h2>
          <div className="no-chips" role="radiogroup" aria-label="Перевізник">
            {(Object.keys(CARRIERS) as Carrier[]).map((c) => (
              <button
                aria-checked={d.carrier === c}
                className={`op-chip${d.carrier === c ? ' is-on' : ''}`}
                key={c}
                onClick={() =>
                  setD({
                    ...EMPTY_DELIVERY,
                    carrier: c,
                    method: methodsOf(c).includes(d.method) ? d.method : 'warehouse',
                  })
                }
                role="radio"
                type="button"
              >
                {CARRIERS[c].label}
              </button>
            ))}
          </div>
          <div className="no-chips" role="radiogroup" aria-label="Спосіб">
            {methodsOf(d.carrier).map((m) => (
              <button
                aria-checked={d.method === m}
                className={`op-chip${d.method === m ? ' is-on' : ''}`}
                key={m}
                onClick={() => setDel({ method: m, point: '', pointRef: '' })}
                role="radio"
                type="button"
              >
                {METHODS[m]}
              </button>
            ))}
          </div>
          <div className="no-grid">
            <Field error={errors.city} label="Місто">
              {CARRIERS[d.carrier].directory ? (
                <Lookup
                  load={cities}
                  onChange={(t) => setDel({ city: t, cityRef: '', point: '', pointRef: '' })}
                  onPick={(o) => setDel({ city: o.label, cityRef: o.key, point: '', pointRef: '' })}
                  placeholder="Почніть вводити місто"
                  value={d.city}
                />
              ) : (
                <input
                  className="op-input op-input--wide"
                  onChange={(e) => setDel({ city: e.target.value })}
                  value={d.city}
                />
              )}
            </Field>
            {d.method === 'courier' ? (
              <>
                <Field error={errors.street} label="Вулиця">
                  <input
                    className="op-input op-input--wide"
                    onChange={(e) => setDel({ street: e.target.value })}
                    value={d.street}
                  />
                </Field>
                <div className="no-pair">
                  <Field error={errors.house} label="Будинок">
                    <input
                      className="op-input op-input--wide"
                      onChange={(e) => setDel({ house: e.target.value })}
                      value={d.house}
                    />
                  </Field>
                  <Field label="Квартира">
                    <input
                      className="op-input op-input--wide"
                      onChange={(e) => setDel({ apartment: e.target.value })}
                      value={d.apartment}
                    />
                  </Field>
                </div>
              </>
            ) : d.carrier === 'ukrposhta' ? (
              <Field error={errors.zip} label="Індекс відділення">
                <input
                  className="op-input op-input--wide"
                  inputMode="numeric"
                  maxLength={5}
                  onChange={(e) => setDel({ zip: e.target.value.replace(/\D/g, '') })}
                  value={d.zip}
                />
              </Field>
            ) : (
              <Field
                error={errors.point}
                label={d.method === 'postomat' ? 'Поштомат' : 'Відділення'}
                wide
              >
                <Lookup
                  disabled={!d.cityRef}
                  load={points}
                  minChars={0}
                  onChange={(t) => setDel({ point: t, pointRef: '' })}
                  onPick={(o) => setDel({ point: o.label, pointRef: o.key })}
                  placeholder={d.cityRef ? 'Номер або адреса' : 'Спершу оберіть місто'}
                  value={d.point}
                />
              </Field>
            )}
          </div>
        </section>

        <section className="op-card">
          <h2>Оплата й коментар</h2>
          <div className="no-chips" role="radiogroup" aria-label="Оплата">
            {(['cod', 'bank', 'card'] as PaymentType[]).map((p) => (
              <button
                aria-checked={payment === p}
                className={`op-chip${payment === p ? ' is-on' : ''}`}
                key={p}
                onClick={() => setPayment(p)}
                role="radio"
                type="button"
              >
                {PAYMENTS[p].label}
              </button>
            ))}
          </div>
          <p className="op-muted no-hint">
            {payment === 'card'
              ? 'Після створення скопіюйте посилання й надішліть покупцю — там кнопка оплати карткою.'
              : payment === 'bank'
                ? 'Реквізити покупець побачить на сторінці замовлення (посилання — після створення).'
                : 'Покупець платить на пошті при отриманні.'}
          </p>
          <Field label="Коментар до замовлення" wide>
            <textarea
              className="op-input op-input--wide no-textarea"
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              value={comment}
            />
          </Field>
        </section>
      </div>

      <aside className="new-order__side">
        <section className="op-card no-summary">
          <h2>Разом</h2>
          <dl>
            <div>
              <dt>Товари</dt>
              <dd>
                {uahExact(pv?.subtotal ?? lines.reduce((s, l) => s + l.price * l.quantity, 0))}
              </dd>
            </div>
            {(pv?.applied ?? []).map((a, i) => (
              <div className="is-off" key={i}>
                <dt>{a.code ? `Промокод ${a.code}` : a.title}</dt>
                <dd>−{uahExact(a.amount)}</dd>
              </div>
            ))}
            <div>
              <dt>Доставка</dt>
              <dd>
                {pv?.freeShipping && d.method !== 'courier'
                  ? 'безкоштовно'
                  : 'за тарифом перевізника'}
              </dd>
            </div>
            <div className="no-summary__total">
              <dt>До сплати</dt>
              <dd aria-busy={pricing && lines.length > 0}>{uahExact(totalWithDelivery)}</dd>
            </div>
          </dl>
          <label className="no-field">
            <span>Промокод</span>
            <input
              className="op-input op-input--wide"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              value={code}
            />
            <small
              className={`no-code ${pv?.code && !pv.code.ok && !pv.code.info ? 'no-bad' : 'op-muted'}`}
            >
              {code && pv?.code?.message ? pv.code.message : ''}
            </small>
          </label>
          <label className="no-confirm">
            <input
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              type="checkbox"
            />
            <span>Уже узгоджено з покупцем — одразу «Підтверджене»</span>
          </label>
          <button
            className="op-btn op-btn--primary op-btn--lg no-submit"
            disabled={busy || !lines.length}
            onClick={() => void submit()}
            type="button"
          >
            <span className="op-swap">
              <span style={{ visibility: busy ? 'hidden' : undefined }}>Створити замовлення</span>
              <span style={{ visibility: busy ? undefined : 'hidden' }}>Створюємо…</span>
            </span>
          </button>
          <p className="no-message no-bad" role={message ? 'alert' : undefined}>
            {message || ' '}
          </p>
        </section>
      </aside>
    </div>
  )
}
