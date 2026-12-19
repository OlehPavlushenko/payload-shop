// «Варіанти» in the product form, the Shopify way (a UI field of products): up to three options with their values
// as chips (Об’єм: 250 мл · 500 мл; Колір: Білий · Чорний), and a table of every combination — on sale or not,
// price, old (crossed-out) price, stock and SKU — with «Для всіх: ціна · стара ціна · залишок → Застосувати до всіх»
// (only the typed ones fill their column), «прибрати стару ціну в усіх» (a sale ends) and «Заповнити артикули» (empty
// SKUs get base + value codes, lib/variantSku). An old price not above the price is marked (the site crosses out only
// a higher one), a SKU used twice is marked red and the server refuses it. The line under the table counts rows on
// sale with 0 in stock.
// One way to save (admin-ux pass d): a product on the site has no button of its own here — «Опублікувати зміни» on top
// saves the table and then the product (one toast); a draft keeps «Зберегти варіанти» (publishing a draft just to
// save its table would put it on the site). Saving stores it all at once through /api/products/:id/variant-matrix (collections/Products/
// variantsEndpoint: the plugin's variant types, options and variants behind) and reloads the form. The stock column
// counts as a change to what was loaded (an order placed meanwhile isn't undone). Unsaved changes are flagged (a note,
// «leave the page?» on reload and on admin links) and saved by «Опублікувати» too: ./bridge lets components/admin/ProductPublish
// save the table first. Uses @payloadcms/ui (useDocumentInfo, toast) and the shared admin controls (ui/controls.scss).
'use client'

import { toast, useDocumentInfo, useForm, useFormFields } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'
import React, { useEffect, useMemo, useRef, useState } from 'react'

import { askConfirm } from '@/components/admin/ui/askConfirm'
import { leaving, useLeaveQuietly } from '@/components/admin/ui/useLeaveQuietly'
import { api } from '@/utilities/api'
import { duplicateSkus, isDuplicateSku, optionCodes, skuBase, suggestSku } from '@/lib/variantSku'

import { variantsBridge, type ProductFromVariants } from './bridge'
import { keyOf, VariantsReadOnly, type Cell } from './ReadOnly'
import '../ui/controls.scss'
import './index.scss'

type Option = { name: string; values: string[] }
type Variant = {
  values: string[]
  price: number
  compareAt: number | null
  inventory: number
  sku: string
  active: boolean
}

const toUah = (kop?: number | null) => (kop ? String(kop / 100).replace('.', ',') : '')
const toKop = (s: string) =>
  Math.round(
    Number(
      String(s)
        .replace(',', '.')
        .replace(/[^\d.]/g, ''),
    ) * 100,
  ) || 0

function combos(options: Option[]): string[][] {
  return options
    .reduce<string[][]>((acc, o) => acc.flatMap((c) => o.values.map((v) => [...c, v])), [[]])
    .filter((c) => c.length === options.length && c.length > 0)
}

export const VariantsEditor: React.FC = () => {
  const { id, docPermissions, hasPublishedDoc } = useDocumentInfo()
  // Read-only staff and a deleted product (/trash/:id) see the table as text (the route reads for any staff)
  const trashed = (usePathname() ?? '').includes('/trash/')
  const canEdit = !!docPermissions?.update && !trashed
  const { setModified } = useForm()
  // One save at a time: a second click (the button or «Опублікувати») waits for the running one
  const inFlight = useRef<Promise<ProductFromVariants | null> | null>(null)
  // A saved table reloads, «Піти» in our window leaves: without the browser's «leave the page?» (ui/useLeaveQuietly)
  const leaveTo = useLeaveQuietly()
  const [options, setOptions] = useState<Option[]>([])
  const [cells, setCells] = useState<Record<string, Cell>>({})
  const [basePrice, setBasePrice] = useState(0)
  // A product that already sells variants: a new combination starts switched off (no surprise variants on save)
  const [hadVariants, setHadVariants] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [fill, setFill] = useState({ price: '', compareAt: '', inventory: '' })
  const productSku = useFormFields(([f]) => f.sku?.value as string | undefined)
  const productSlug = useFormFields(([f]) => f.slug?.value as string | undefined)
  // The stock each row showed when loaded: sent back, so the server applies the typed number as a change to it
  const [bases, setBases] = useState<Record<string, number>>({})
  // The options and cells as loaded / last saved: the table is «dirty» when they differ
  const [snap, setSnap] = useState('')

  useEffect(() => {
    if (!id) return
    const stop = new AbortController()
    api<{ options: Option[]; variants: Variant[]; basePrice: number }>(
      `/api/products/${id}/variant-matrix`,
      undefined,
      { signal: stop.signal, cache: 'no-store', fallback: 'Не вдалося завантажити варіанти' },
    )
      .then((d) => {
        setOptions(d.options ?? [])
        setBasePrice(d.basePrice ?? 0)
        const c: Record<string, Cell> = {}
        for (const v of d.variants ?? []) {
          c[keyOf(v.values)] = {
            price: toUah(v.price),
            compareAt: toUah(v.compareAt),
            inventory: String(v.inventory ?? 0),
            sku: v.sku ?? '',
            active: v.active,
          }
        }
        setCells(c)
        setSnap(JSON.stringify({ options: d.options ?? [], cells: c }))
        setBases(
          Object.fromEntries((d.variants ?? []).map((v) => [keyOf(v.values), v.inventory ?? 0])),
        )
        setHadVariants((d.variants ?? []).length > 0)
        setLoaded(true)
      })
      .catch((e: Error) => {
        if (e.name === 'AbortError') return
        setLoadError(e.message)
        setLoaded(true)
      })
    return () => stop.abort()
  }, [id])

  const rows = useMemo(() => combos(options), [options])
  const cell = (values: string[]): Cell =>
    cells[keyOf(values)] ?? {
      price: toUah(basePrice),
      compareAt: '',
      inventory: '0',
      sku: '',
      active: !hadVariants,
    }
  const setCell = (values: string[], patch: Partial<Cell>) =>
    setCells((c) => ({ ...c, [keyOf(values)]: { ...cell(values), ...patch } }))

  const setOption = (i: number, patch: Partial<Option>) =>
    setOptions((o) => o.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const addValue = (i: number) => {
    const v = (drafts[i] ?? '').trim()
    if (!v || options[i].values.some((x) => x.toLowerCase() === v.toLowerCase())) return
    setOption(i, { values: [...options[i].values, v] })
    setDrafts((d) => ({ ...d, [i]: '' }))
  }

  const body = () => ({
    options,
    rows: rows.map((values) => {
      const c = cell(values)
      return {
        values,
        price: toKop(c.price),
        compareAt: c.compareAt ? toKop(c.compareAt) : null,
        inventory: Number(c.inventory) || 0,
        inventoryBase: bases[keyOf(values)] ?? null,
        sku: c.sku,
        active: c.active,
      }
    }),
  })
  const dirty = loaded && JSON.stringify({ options, cells }) !== snap
  const incomplete = options.some((o) => !o.name.trim() || !o.values.length)
  // On sale but nothing in stock: the site says «Немає в наявності» for these
  const emptyOnSale = rows.filter((v) => cell(v).active && !(Number(cell(v).inventory) > 0)).length
  // An old price at or under the price: the site shows no crossed-out price for it
  const oldNotHigher = (c: Cell) => !!c.compareAt && toKop(c.compareAt) <= toKop(c.price)
  const lowOld = rows.filter((v) => cell(v).active && oldNotHigher(cell(v))).length
  const dups = duplicateSkus(rows.map((v) => cell(v).sku))
  const anyOld = rows.some((v) => !!cell(v).compareAt)
  const emptySku = rows.some((v) => !cell(v).sku.trim())

  /** «Застосувати до всіх»: each typed field fills its column; nothing typed → the cursor goes to the price */
  const applyFill = () => {
    const patch: Partial<Cell> = {
      ...(fill.price && { price: fill.price }),
      ...(fill.compareAt && { compareAt: fill.compareAt }),
      ...(fill.inventory && { inventory: fill.inventory }),
    }
    if (!Object.keys(patch).length) return document.getElementById('variants-fill-price')?.focus()
    rows.forEach((v) => setCell(v, patch))
  }
  /** «Заповнити артикули»: empty SKUs only — a typed one stays */
  const fillSkus = () => {
    const base = skuBase(productSku, productSlug)
    const codes = optionCodes(options)
    rows.forEach((v) => {
      if (!cell(v).sku.trim()) setCell(v, { sku: suggestSku(base, codes, v) })
    })
  }

  /** Saves the table; `reload` = the button (the page reloads), else «Опублікувати» goes on with the returned fields. */
  function save(reload = true): Promise<ProductFromVariants | null> {
    inFlight.current ??= send(reload).finally(() => {
      inFlight.current = null
    })
    return inFlight.current
  }

  async function send(reload: boolean): Promise<ProductFromVariants | null> {
    if (incomplete) {
      toast.error('Варіанти: у кожної опції має бути назва й хоча б одне значення.')
      return null
    }
    setSaving(true)
    try {
      const sent = body()
      const r = await fetch(`/api/products/${id}/variant-matrix`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sent),
      })
      const d = await r.json()
      if (!d.ok) throw new Error(d.message)
      // «Опублікувати» says it once for the table and the product (ProductPublish)
      if (reload) toast.success(`Варіанти збережено: ${d.saved}`)
      if (reload) {
        leaveTo(null)
        return d.product
      }
      // The typed stock is now what the server has: the next save counts from it
      setBases(Object.fromEntries(sent.rows.map((x) => [keyOf(x.values), x.inventory])))
      setSnap(JSON.stringify({ options, cells }))
      setSaving(false)
      return d.product as ProductFromVariants
    } catch (e) {
      toast.error((e as Error).message || 'Не вдалося зберегти')
      setSaving(false)
      return null
    }
  }

  // «Опублікувати» saves the table first (components/admin/ProductPublish); an edited table also marks the form changed,
  // so the publish button is live even when nothing else changed
  useEffect(() => {
    variantsBridge.dirty = dirty
    variantsBridge.priced = rows.some((v) => {
      const c = cell(v)
      return c.active && Number(c.price.replace(',', '.')) > 0
    })
    variantsBridge.save = () => save(false)
  })
  useEffect(() => {
    if (dirty) setModified(true)
  }, [dirty, setModified])
  useEffect(
    () => () => {
      variantsBridge.dirty = false
      variantsBridge.priced = false
      variantsBridge.save = null
    },
    [],
  )
  // Leaving with an unsaved table: the browser asks on reload / close; a link inside the admin (the menu, breadcrumbs —
  // client-side moves the browser doesn't see) asks here first
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      if (!leaving.now) e.preventDefault()
    }
    const onLink = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.target === '_blank' || a.origin !== window.location.origin) return
      if (a.pathname === window.location.pathname) return
      e.preventDefault()
      e.stopPropagation()
      void askConfirm({
        title: 'Піти без збереження?',
        text: 'Зміни у варіантах не збережено — вони пропадуть.',
        ok: 'Піти',
        cancel: 'Лишитися',
        danger: true,
      }).then((ok) => ok && leaveTo(a.href))
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', onLink, true)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', onLink, true)
    }
  }, [dirty])

  if (!id)
    return (
      <p className="op-note">
        Збережіть товар — тоді тут можна додати варіанти (розмір, колір, об’єм…).
      </p>
    )
  // While loading, the editor's frame at its empty size holds the place (the fields below don't jump)
  if (!loaded) {
    return (
      <div aria-busy className="variants-editor variants-editor--loading">
        <p className="op-muted">Завантаження варіантів…</p>
      </div>
    )
  }

  if (loadError) return <p className="op-note">{loadError}</p>
  if (!canEdit) return <VariantsReadOnly cell={cell} rows={rows} />

  return (
    <div className="variants-editor">
      <div className="variants-editor__head">
        <h3>Варіанти</h3>
        <p className="op-muted">
          Якщо товар буває різного розміру, кольору чи об’єму. Без варіантів діють ціна й залишок
          вище.
        </p>
      </div>

      {options.map((o, i) => (
        <div className="variants-editor__option" key={i}>
          <input
            aria-label="Назва опції"
            className="op-input variants-editor__name"
            onChange={(e) => setOption(i, { name: e.target.value })}
            placeholder="Напр. Об’єм"
            value={o.name}
          />
          <div className="variants-editor__values">
            {o.values.map((v) => (
              <span className="variants-editor__chip" key={v}>
                {v}
                <button
                  aria-label={`Прибрати ${v}`}
                  onClick={() => setOption(i, { values: o.values.filter((x) => x !== v) })}
                  type="button"
                >
                  ×
                </button>
              </span>
            ))}
            <input
              aria-label="Нове значення"
              className="op-input variants-editor__add"
              onBlur={() => addValue(i)}
              onChange={(e) => setDrafts((d) => ({ ...d, [i]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault()
                  addValue(i)
                }
              }}
              placeholder="+ значення, Enter"
              value={drafts[i] ?? ''}
            />
          </div>
          <button
            className="op-mini"
            onClick={() => setOptions((x) => x.filter((_, j) => j !== i))}
            type="button"
          >
            прибрати опцію
          </button>
        </div>
      ))}
      {options.length < 3 && (
        <button
          className="op-btn"
          onClick={() => setOptions((x) => [...x, { name: '', values: [] }])}
          type="button"
        >
          + Додати опцію (розмір, колір, об’єм…)
        </button>
      )}

      {rows.length > 0 && (
        <>
          <div className="variants-editor__fill">
            <span className="op-muted">Для всіх:</span>
            <input
              aria-label="Ціна для всіх, ₴"
              className="op-input"
              id="variants-fill-price"
              inputMode="decimal"
              onChange={(e) => setFill((f) => ({ ...f, price: e.target.value }))}
              placeholder="ціна, ₴"
              value={fill.price}
            />
            <input
              aria-label="Стара ціна для всіх, ₴"
              className="op-input"
              inputMode="decimal"
              onChange={(e) => setFill((f) => ({ ...f, compareAt: e.target.value }))}
              placeholder="стара ціна, ₴"
              value={fill.compareAt}
            />
            <input
              aria-label="Залишок для всіх"
              className="op-input"
              inputMode="numeric"
              onChange={(e) => setFill((f) => ({ ...f, inventory: e.target.value }))}
              placeholder="залишок, шт."
              value={fill.inventory}
            />
            {/* Always a live button (a pale disabled one read as an empty box): nothing typed → the cursor goes to the price */}
            <button className="op-btn" onClick={applyFill} type="button">
              Застосувати до всіх
            </button>
          </div>
          {/* Always in place (hidden, not removed): the table doesn't jump when a link is used and goes */}
          <div className="variants-editor__tools">
            <button
              className="op-link"
              hidden={!anyOld}
              onClick={() => rows.forEach((v) => setCell(v, { compareAt: '' }))}
              type="button"
            >
              прибрати стару ціну в усіх
            </button>
            <button
              className="op-link"
              hidden={!emptySku}
              onClick={fillSkus}
              title="Порожні артикули отримають код: товар + значення (напр. STAR-BOX-1M-MINI). Вписані лишаються."
              type="button"
            >
              заповнити порожні артикули
            </button>
          </div>
          <div className="variants-editor__scroll">
            <table>
              <thead>
                <tr>
                  <th>Продається</th>
                  <th>Варіант</th>
                  <th>Ціна, ₴</th>
                  <th>Стара ціна, ₴</th>
                  <th>Залишок</th>
                  <th>Артикул</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((values) => {
                  const c = cell(values)
                  return (
                    <tr className={c.active ? '' : 'is-off'} key={keyOf(values)}>
                      <td data-label="Продається">
                        <label className="variants-editor__sold">
                          <input
                            aria-label="Продається"
                            checked={c.active}
                            onChange={(e) => setCell(values, { active: e.target.checked })}
                            type="checkbox"
                          />
                          <span>Продається</span>
                        </label>
                      </td>
                      <td className="variants-editor__label" data-label="Варіант">
                        {values.join(' / ')}
                      </td>
                      <td data-label="Ціна, ₴">
                        <input
                          aria-label="Ціна, ₴"
                          className="op-input"
                          inputMode="decimal"
                          onChange={(e) => setCell(values, { price: e.target.value })}
                          value={c.price}
                        />
                      </td>
                      <td data-label="Стара ціна, ₴">
                        <input
                          aria-label="Стара ціна, ₴"
                          className={`op-input${oldNotHigher(c) ? ' is-warn' : ''}`}
                          inputMode="decimal"
                          onChange={(e) => setCell(values, { compareAt: e.target.value })}
                          placeholder="—"
                          title={
                            oldNotHigher(c)
                              ? 'Не більша за ціну — на сайті не покажеться закресленою'
                              : undefined
                          }
                          value={c.compareAt}
                        />
                      </td>
                      <td data-label="Залишок">
                        <input
                          aria-label="Залишок"
                          className="op-input"
                          inputMode="numeric"
                          onChange={(e) => setCell(values, { inventory: e.target.value })}
                          value={c.inventory}
                        />
                      </td>
                      <td data-label="Артикул">
                        <input
                          aria-label="Артикул"
                          className={`op-input${isDuplicateSku(dups, c.sku) ? ' is-error' : ''}`}
                          onChange={(e) => setCell(values, { sku: e.target.value })}
                          title={
                            isDuplicateSku(dups, c.sku)
                              ? 'Такий артикул уже є в іншого варіанта'
                              : undefined
                          }
                          value={c.sku}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {(options.length > 0 || rows.length > 0) && (
        <p className="op-row">
          {!hasPublishedDoc && (
            <button
              className="op-btn op-btn--primary"
              disabled={saving || incomplete}
              onClick={() => void save()}
              type="button"
            >
              {saving ? 'Зберігаємо…' : 'Зберегти варіанти'}
            </button>
          )}
          <span className={dirty ? 'variants-editor__unsaved' : 'op-muted'}>
            {rows.length === 0
              ? 'Впишіть значення опції (напр. «500 мл») — з них складуться варіанти. '
              : `${rows.filter((v) => cell(v).active).length} з ${rows.length} комбінацій у продажу. `}
            {emptyOnSale > 0 &&
              `${emptyOnSale} у продажу із залишком 0 — на сайті «Немає в наявності». `}
            {lowOld > 0 &&
              `${lowOld} зі старою ціною не вищою за ціну — закресленої ціни там не буде. `}
            {dups.size > 0 && (
              <b className="variants-editor__error">
                Однакові артикули ({[...dups].join(', ')}) — зробіть їх різними.{' '}
              </b>
            )}
            {hasPublishedDoc
              ? dirty
                ? 'Є зміни у варіантах — «Опублікувати зміни» вгорі збереже їх і покаже на сайті.'
                : 'Ціни й залишки варіантів — такі, як на сайті.'
              : dirty
                ? 'Є незбережені зміни — «Зберегти варіанти». Покупці побачать товар після «Опублікувати».'
                : 'Товар ще не на сайті — покупці побачать варіанти після «Опублікувати».'}
          </span>
        </p>
      )}
    </div>
  )
}
