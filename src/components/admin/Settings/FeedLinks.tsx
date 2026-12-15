'use client'
// «Фіди для маркетплейсів» on the Settings page: the feed addresses (lib/feeds.server, /feeds/*.xml) with
// where each one goes, «Відкрити» and «Копіювати» (clipboard; «Скопійовано» swaps in place). Client component.
import React, { useState } from 'react'

export type Feed = { url: string; title: string; text: string }

export function FeedLinks({ feeds }: { feeds: Feed[] }) {
  const [copied, setCopied] = useState<string | null>(null)
  const copy = (url: string) =>
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(url)
      setTimeout(() => setCopied((c) => (c === url ? null : c)), 1600)
    })
  return (
    <section className="shop-settings__feeds" id="feeds">
      <h2>Фіди для маркетплейсів</h2>
      <p>
        Посилання на товари магазину для Google Покупок, Facebook та Instagram, Rozetka і Prom.
        Вставте посилання в кабінеті майданчика — він сам забиратиме ціни, наявність і фото
        (оновлюються щогодини). Чернетки не потрапляють.
      </p>
      <ul>
        {feeds.map((f) => (
          <li key={f.url}>
            <div>
              <b>{f.title}</b>
              <span>{f.text}</span>
              <code>{f.url}</code>
            </div>
            <a href={f.url} rel="noreferrer" target="_blank">
              Відкрити
            </a>
            <button onClick={() => copy(f.url)} type="button">
              {copied === f.url ? 'Скопійовано' : 'Копіювати'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
