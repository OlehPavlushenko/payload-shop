// The «Нове замовлення» form (client part of ./index): the buyer (phone first — a known phone fills the name, e-mail
// and last delivery from their previous order), where they wrote from, the goods (search by name or SKU, a variant is
// its own row; quantity, remove), a promo code, delivery (carrier, branch / parcel locker / courier, the carrier's
// directory through /next/delivery and ./Lookup), payment, a comment and «already agreed» (the order starts as
// «Підтверджене»). The right column keeps the sums priced by the server with the shop's discounts (POST
// /api/orders/manual/preview, debounced), so the manager says the same total the site would. «Створити» → POST
// /api/orders/manual/create; then the order's number, its page for the buyer (card payment, tracking) to copy, and
// «Відкрити замовлення». Parts: useNewOrder (state, pricing, submit), newOrderKit (shapes, requests, Field),
// OrderCreated, OrderSums (the right column). Uses lib/checkout/options, lib/attribution, lib/admin/format; styles ./index.scss.
'use client'

import { Gift } from 'lucide-react'
import React from 'react'

import { uahExact } from '@/lib/admin/format'
import { MANUAL_CHANNELS } from '@/lib/attribution'
import { pluralUk } from '@/lib/plural'
import { CARRIERS, METHODS, PAYMENTS, type Carrier, type PaymentType } from '@/lib/checkout/options'

import { Lookup } from './Lookup'

import { type Line, EMPTY_DELIVERY, methodsOf, Field } from './newOrderKit'
import { OrderCreated } from './OrderCreated'
import { OrderSums } from './OrderSums'
import { useNewOrder } from './useNewOrder'

export function NewOrderForm() {
  const form = useNewOrder()
  const {
    addLine,
    channel,
    cities,
    comment,
    confirmed,
    d,
    done,
    email,
    errors,
    fullName,
    known,
    lines,
    loadProducts,
    lookupBuyer,
    payment,
    phone,
    points,
    preview,
    search,
    setChannel,
    setComment,
    setD,
    setDel,
    setEmail,
    setFullName,
    setLines,
    setPayment,
    setPhone,
    setQty,
    setSearch,
  } = form

  if (done) return <OrderCreated confirmed={confirmed} done={done} payment={payment} />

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
                {o.value.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="" src={o.value.image} />
                ) : (
                  <i aria-hidden />
                )}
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
                    {l.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img alt="" src={l.image} />
                    ) : (
                      <i aria-hidden />
                    )}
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
                    {/* The preview has no photo of the gift: a gift mark instead of an empty square */}
                    <i aria-hidden>
                      <Gift size={20} strokeWidth={1.75} />
                    </i>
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

      <OrderSums form={form} pv={pv} totalWithDelivery={totalWithDelivery} />
    </div>
  )
}
