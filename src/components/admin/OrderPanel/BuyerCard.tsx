// The order panel's «Покупець» card (./index): name and e-mail, the phone (call, copy, Viber / Telegram / WhatsApp),
// «Отримує статус у Telegram» / «Просить не телефонувати», the comment, the gift note with «Надрукувати листівку»
// (./print) and the buyer's other orders by phone. Client component; styles in ./index.scss.
'use client'

import React from 'react'

import type { Order } from '@/payload-types'

import { cardTexts, printCards } from './print'
import { copy, stage, uah, type Data } from './shared'

export function BuyerCard({ order, others }: { order: Order; others: Data['others'] }) {
  const phone = order.contact?.phone ?? ''
  const digits = phone.replace(/\D/g, '')
  const initials = (order.contact?.fullName ?? '?')
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <section className="op-card">
      <h3>Покупець</h3>
      <div className="op-buyer">
        <span aria-hidden className="op-buyer__avatar">
          {initials}
        </span>
        <div>
          <b>{order.contact?.fullName || 'Без імені'}</b>
          {order.customerEmail && (
            <a className="op-muted" href={`mailto:${order.customerEmail}`}>
              {order.customerEmail}
            </a>
          )}
        </div>
      </div>
      {phone && (
        <>
          <div className="op-phone">
            <a href={`tel:+${digits}`}>{phone}</a>
            <button
              className="op-mini"
              onClick={() => copy(phone, 'Номер скопійовано')}
              type="button"
            >
              копіювати
            </button>
          </div>
          <div className="op-row op-row--tight">
            <a className="op-chip" href={`viber://chat?number=%2B${digits}`}>
              Viber
            </a>
            <a
              className="op-chip"
              href={`https://t.me/+${digits}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              Telegram
            </a>
            <a
              className="op-chip"
              href={`https://wa.me/${digits}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              WhatsApp
            </a>
          </div>
        </>
      )}
      <div className="op-row op-row--tight">
        {order.contact?.telegramChat && (
          <span className="op-badge op-badge--good">Отримує статус у Telegram</span>
        )}
        {order.contact?.dontCall && (
          <span className="op-badge op-badge--warn">Просить не телефонувати</span>
        )}
      </div>
      {order.contact?.comment && (
        <blockquote className="op-quote">{order.contact.comment}</blockquote>
      )}
      {order.contact?.giftNote && (
        <blockquote className="op-quote op-quote--gift">
          {order.contact.giftNote}
          {cardTexts(order.contact.giftNote).length > 0 && (
            <button
              className="op-mini op-quote__action"
              onClick={() =>
                printCards(cardTexts(order.contact?.giftNote), order.orderNumber ?? '')
              }
              type="button"
            >
              {cardTexts(order.contact.giftNote).length > 1
                ? 'Надрукувати листівки'
                : 'Надрукувати листівку'}{' '}
              (A6)
            </button>
          )}
        </blockquote>
      )}
      {others.length > 0 && (
        <div className="op-others">
          <p className="op-muted">Інші замовлення цього телефону</p>
          <ul>
            {others.map((o) => (
              <li key={o.id}>
                <a className="op-link" href={`/admin/collections/orders/${o.id}`}>
                  №{o.orderNumber}
                </a>
                <span>{stage(o.status)?.label}</span>
                <b>{uah(o.amount)}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
