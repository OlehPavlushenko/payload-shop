'use client'
// What a product needs before «Опублікувати», read live from the form — shared by the sidebar's «Готовність»
// (./index.tsx) and the publish button (components/admin/ProductPublish), so both say the same: a photo, a price (or
// variants), a category / brand / «Підбірка» (packaging lives in a «Підбірка» only) — the rules of readyToPublish in
// lib/productHooks.server — and, worth adding, a description and (a simple product) stock above 0. goTo scrolls to a field and focuses it; markMissing
// marks the missing fields red until filled (unmarkFilled; .product-field-missing in ./index.scss).
// Client hooks: @payloadcms/ui useFormFields.
import { useFormFields } from '@payloadcms/ui'

type Lexical = { root?: { children?: { children?: { text?: string }[] }[] } }

/** Whether the rich text has any typed text. */
const hasText = (v: unknown) =>
  !!(v as Lexical)?.root?.children?.some((p) => p.children?.some((t) => (t.text ?? '').trim()))

export type Check = { key: string; label: string; ok: boolean; need: boolean }

/** What to add, as the publish message says it («додайте: фото, ціну, категорію»). */
export const ADD_WORD: Record<string, string> = {
  gallery: 'фото',
  priceInUAH: 'ціну',
  categories: 'категорію',
  description: 'опис',
  inventory: 'залишок — зараз на сайті «Немає в наявності»',
}

/** The checklist, live from the form. */
export function useReadiness(): Check[] {
  const v = useFormFields(([fields]) => ({
    price: Number(fields.priceInUAH?.value) || 0,
    variants: !!fields.enableVariants?.value,
    // rows with a chosen picture (an empty row from «з медіатеки» is not a photo yet)
    photos: Array.from(
      { length: Number(fields.gallery?.value) || 0 },
      (_, i) => fields[`gallery.${i}.image`]?.value,
    ).filter((v) => v != null && v !== '').length,
    categories: Array.isArray(fields.categories?.value) ? fields.categories.value.length : 0,
    description: hasText(fields.description?.value),
    stock: Number(fields.inventory?.value) || 0,
  }))
  return [
    { key: 'gallery', label: 'фото', ok: v.photos > 0, need: true },
    {
      key: 'priceInUAH',
      label: v.variants ? 'ціна — у варіантах' : 'ціна',
      ok: v.variants || v.price > 0,
      need: true,
    },
    { key: 'categories', label: 'категорія', ok: v.categories > 0, need: true },
    { key: 'description', label: 'опис', ok: v.description, need: false },
    // a simple product with 0 in stock is shown as «Немає в наявності» (variants have their own line in the table)
    ...(v.variants ? [] : [{ key: 'inventory', label: 'залишок', ok: v.stock > 0, need: false }]),
  ]
}

// Where each check points: the field's box and what to focus in it
const TARGETS: Record<string, { box: string; focus: string }> = {
  gallery: { box: '#field-gallery', focus: 'button, a[href], label' },
  priceInUAH: { box: '#field-priceInUAH', focus: 'input' },
  // the picker itself: on phones it sits after the price (CategoryPicker/slot), not in its sidebar box
  categories: { box: '.cat-picker', focus: 'select' },
  description: { box: '.product-description-field', focus: '[contenteditable="true"]' },
  inventory: { box: '#field-inventory', focus: 'input' },
}

const boxOf = (key: string) => {
  const t = TARGETS[key]
  return t ? document.querySelector<HTMLElement>(t.box) : null
}

/** Scrolls to a field and focuses it; on another tab, opens «Основне» once and tries again. `then` runs once the
 * form shows the field's tab (or gave up), so outlines land on fields that are in the page. */
export function goTo(key: string, then?: () => void, retried = false) {
  const box = boxOf(key)
  if (!box) {
    if (retried) return then?.()
    document.querySelector<HTMLElement>('.tabs-field__tab-button')?.click()
    setTimeout(() => goTo(key, then, true), 120)
    return
  }
  box.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const focus = TARGETS[key].focus
  const target = box.matches(focus) ? box : box.querySelector<HTMLElement>(focus)
  target?.focus({ preventScroll: true })
  then?.()
}

const markedEl = (key: string) => {
  const box = boxOf(key)
  return box?.matches('input') ? (box.closest('.field-type') as HTMLElement | null) : box
}

/** Marks these fields red (label, frame) until they are filled — see unmarkFilled. */
export function markMissing(keys: string[]) {
  for (const key of keys) markedEl(key)?.classList.add('product-field-missing')
}

/** Takes the red mark off the fields whose check passes now. */
export function unmarkFilled(checks: Check[]) {
  for (const c of checks) if (c.ok) markedEl(c.key)?.classList.remove('product-field-missing')
}
