// The «Переїзд з іншої платформи» page's panel (globals/ShopImport): 1) the old shop's file or feed address →
// POST /read; 2) the report (what will be created / updated, categories, brands, photos, redirects, products
// without a price, the file's warnings, the first products as a table); 3) «Опублікувати одразу» and «Переадресації
// зі старих адрес», «Перенести» → POST /run, then GET /state every 1.5 s for the progress bar; 4) the result with
// links to the products and the redirects. Client component; styles ./index.scss.
'use client'

import Link from 'next/link'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import type { ImportState } from '@/globals/ShopImport'
import type { ImportProgress } from '@/lib/migration/import.server'

import './index.scss'

const API = '/api/globals/shop-import'
type State = ImportState & { running: ImportProgress | null }
const uah = (kop: number | null) =>
  kop == null ? '—' : `${Math.round(kop / 100).toLocaleString('uk-UA')} ₴`
/** 1 товар, 2 товари, 5 товарів */
const plural = (n: number, one: string, few: string, many: string) => {
  const t = n % 100,
    u = n % 10
  return t >= 11 && t <= 14 ? many : u === 1 ? one : u >= 2 && u <= 4 ? few : many
}
const when = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString('uk-UA', {
        timeZone: 'Europe/Kyiv',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

export function ShopImportPanel() {
  const [state, setState] = useState<State | null>(null)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [publish, setPublish] = useState(true)
  const [redirects, setRedirects] = useState(true)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    const r = await fetch(`${API}/state`, { credentials: 'include' })
    const s = (await r.json()) as State
    setState(s)
    return s
  }, [])
  useEffect(() => {
    fetch(`${API}/state`, { credentials: 'include' })
      .then((r) => r.json())
      .then((s: State) => setState(s))
      .catch(() => setNote({ ok: false, text: 'Не вдалося прочитати стан.' }))
  }, [])
  // While an import runs: its progress every 1.5 s
  const running = !!state?.running
  useEffect(() => {
    if (!running) return
    const t = window.setInterval(() => void load().catch(() => {}), 1500)
    return () => window.clearInterval(t)
  }, [running, load])

  const read = async () => {
    const file = fileRef.current?.files?.[0]
    if (!file && !url.trim())
      return setNote({ ok: false, text: 'Оберіть файл або вставте посилання на фід.' })
    setBusy(true)
    setNote(null)
    try {
      let r: Response
      if (file) {
        const form = new FormData()
        form.append('file', file)
        r = await fetch(`${API}/read`, { method: 'POST', credentials: 'include', body: form })
      } else {
        r = await fetch(`${API}/read`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: url.trim() }),
        })
      }
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.message || j.errors?.[0]?.message || 'Не вдалося прочитати файл')
      await load()
      setNote({ ok: true, text: 'Файл прочитано — перевірте звіт нижче.' })
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  const run = async () => {
    setBusy(true)
    setNote(null)
    try {
      const r = await fetch(`${API}/run`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publish, redirects }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.message || j.errors?.[0]?.message || 'Не вдалося почати')
      await load()
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  if (!state) return <div className="shop-import shop-import--loading">Завантаження…</div>
  const rep = state.report
  const prog = state.running
  const res = state.result

  return (
    <div className="shop-import">
      <div className="shop-import__box">
        <b>1. Файл зі старого магазину</b>
        <p>
          Prom.ua: «Товари та послуги → Експорт» (XLSX або CSV) чи посилання на YML-фід. Horoshop:
          «Імпорт/експорт → Експорт» або YML. WooCommerce: «Товари → Експорт» (CSV). Rozetka чи
          будь-яка платформа: YML-фід. Підійде й таблиця з колонками «Назва», «Ціна», «Артикул»,
          «Фото», «Категорія».
        </p>
        <div className="shop-import__source">
          <input
            accept=".xml,.yml,.csv,.xlsx,.txt"
            disabled={busy || running}
            ref={fileRef}
            type="file"
          />
          <span className="shop-import__or">або</span>
          <input
            disabled={busy || running}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://старий-магазин.ua/feed.xml"
            type="url"
            value={url}
          />
          <button disabled={busy || running} onClick={read} type="button">
            {busy && !prog ? 'Читаємо…' : 'Прочитати'}
          </button>
        </div>
      </div>

      {rep && (
        <div className="shop-import__box">
          <b>
            2. Що буде перенесено{state.file ? ` — ${state.file}` : ''}
            {state.readAt ? ` (${when(state.readAt)})` : ''}
          </b>
          <p>
            {rep.source}
            {rep.shop ? ` · ${rep.shop}` : ''}
          </p>
          <div className="shop-import__stats">
            <span>
              <em>{rep.products}</em>
              {plural(rep.products, 'товар', 'товари', 'товарів')} ({rep.create} нових, {rep.update}{' '}
              оновиться)
            </span>
            <span>
              <em>{rep.variants}</em>
              {plural(rep.variants, 'варіант', 'варіанти', 'варіантів')} у {rep.withVariants}{' '}
              {plural(rep.withVariants, 'товарі', 'товарах', 'товарах')}
            </span>
            <span>
              <em>{rep.categories.total + rep.brands.total}</em>
              {plural(
                rep.categories.total + rep.brands.total,
                'категорія чи бренд',
                'категорії й бренди',
                'категорій і брендів',
              )}{' '}
              ({rep.categories.create + rep.brands.create} нових)
            </span>
            <span>
              <em>{rep.photos}</em>фото · {rep.redirects}{' '}
              {plural(rep.redirects, 'стара адреса', 'старі адреси', 'старих адрес')}
            </span>
          </div>
          {(rep.noPrice.length > 0 || rep.noPhoto > 0 || rep.warnings.length > 0) && (
            <ul className="shop-import__list">
              {rep.noPrice.length > 0 && (
                <li>
                  Без ціни ({rep.noPrice.length}): {rep.noPrice.slice(0, 5).join(', ')}
                  {rep.noPrice.length > 5 ? '…' : ''} — перенесуться з ціною 0, приховайте чи
                  заповніть.
                </li>
              )}
              {rep.noPhoto > 0 && <li>Без фото: {rep.noPhoto}.</li>}
              {rep.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          <table className="shop-import__sample">
            <thead>
              <tr>
                <th>Перші товари</th>
                <th>Ціна</th>
                <th>Варіанти</th>
                <th>Фото</th>
                <th>Категорія</th>
              </tr>
            </thead>
            <tbody>
              {rep.sample.map((s) => (
                <tr key={s.title}>
                  <td>{s.title}</td>
                  <td>{uah(s.price)}</td>
                  <td>{s.options || '—'}</td>
                  <td>{s.photos}</td>
                  <td>{s.category ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="shop-import__opts">
            <label>
              <input
                checked={publish}
                disabled={running}
                onChange={(e) => setPublish(e.target.checked)}
                type="checkbox"
              />
              Одразу показати товари на сайті (інакше — чернетками, опублікуєте після перевірки)
            </label>
            <label>
              <input
                checked={redirects}
                disabled={running}
                onChange={(e) => setRedirects(e.target.checked)}
                type="checkbox"
              />
              Переадресації зі старих адрес товарів і категорій (301) — Google перенесе позиції на
              нові сторінки
            </label>
          </div>
          <div>
            <button
              className="shop-import__go"
              disabled={busy || running}
              onClick={run}
              type="button"
            >
              {running ? 'Переносимо…' : rep.update ? 'Перенести (оновити наявні)' : 'Перенести'}
            </button>
          </div>
        </div>
      )}

      {(prog || res) && (
        <div className="shop-import__box">
          <b>3. {prog ? `Переносимо: ${prog.stage.toLowerCase()}` : `Готово — ${when(res?.at)}`}</b>
          {prog && (
            <>
              <div
                aria-label="Хід перенесення"
                className="shop-import__bar"
                role="progressbar"
                aria-valuemax={prog.total}
                aria-valuenow={prog.done}
              >
                <i
                  style={{
                    width: `${prog.total ? Math.round((prog.done / prog.total) * 100) : 0}%`,
                  }}
                />
              </div>
              <p>
                {prog.done} з {prog.total} · фото {prog.photos} · сторінку можна закрити,
                перенесення триває на сервері.
              </p>
            </>
          )}
          {!prog && res && (
            <>
              <p className={res.failed ? 'shop-import__err' : 'shop-import__ok'}>
                Створено {res.created}, оновлено {res.updated}
                {res.failed ? `, з помилкою ${res.failed}` : ''} · фото {res.photos} · переадресацій{' '}
                {res.redirects}
                {res.publish ? '' : ' · товари збережено чернетками'}
              </p>
              {res.errors.length > 0 && (
                <ul className="shop-import__list">
                  {res.errors.slice(0, 10).map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
              <p>
                <Link href="/admin/collections/products">Товари</Link> ·{' '}
                <Link href="/admin/catalog">Категорії й бренди</Link> ·{' '}
                <Link href="/admin/collections/redirects">Переадресації</Link>. Повторне перенесення
                того самого файлу оновить ціни й наявність, а не створить копії.
              </p>
            </>
          )}
        </div>
      )}
      <p
        aria-live="polite"
        className={`shop-import__note ${note ? (note.ok ? 'shop-import__ok' : 'shop-import__err') : ''}`}
      >
        {note?.text}
      </p>
    </div>
  )
}
