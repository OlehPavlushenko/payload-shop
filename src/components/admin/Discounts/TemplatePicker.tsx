// «Шаблон» at the top of a discount (docs/DISCOUNTS.md §6.1): six cards — Знижка на товари, на замовлення, Купи X —
// отримай Y, Другий товар −P%, Подарунок, Безкоштовна доставка. Picking one sets «Що дає» and «На що діє» to fit it
// right away, so the form shows only that template's fields (collections/Discounts conditions; the server's
// beforeValidate does the same on save). The virtual «template» field of the Discounts collection. Uses
// @payloadcms/ui useField and lucide icons.
'use client'

import { useField } from '@payloadcms/ui'
import { Gift, Layers, Percent, ReceiptText, ShoppingBasket, Truck } from 'lucide-react'
import React from 'react'

import './index.scss'

type Template = 'products' | 'order' | 'bxgy' | 'nth' | 'gift' | 'shipping'

const CARDS: { value: Template; title: string; text: string; Icon: typeof Gift }[] = [
  {
    value: 'products',
    title: 'Знижка на товари',
    text: '−% або сума на товари, категорії, бренди',
    Icon: Percent,
  },
  {
    value: 'order',
    title: 'Знижка на замовлення',
    text: '−% або сума на весь кошик',
    Icon: ReceiptText,
  },
  {
    value: 'bxgy',
    title: 'Купи X — отримай Y',
    text: '2+1: найдешевший безкоштовно',
    Icon: ShoppingBasket,
  },
  { value: 'nth', title: 'Другий товар −P%', text: 'кожен N-й товар зі знижкою', Icon: Layers },
  { value: 'gift', title: 'Подарунок', text: 'товар за 1 ₴ від суми', Icon: Gift },
  { value: 'shipping', title: 'Безкоштовна доставка', text: 'від суми або з кодом', Icon: Truck },
]
const BENEFITS: Record<Template, string[]> = {
  products: ['percentage', 'fixedPerItem', 'fixedPrice'],
  order: ['percentage', 'fixed'],
  bxgy: ['bxgy'],
  nth: ['nthItem'],
  gift: ['gift'],
  shipping: ['freeShipping'],
}

export const TemplatePicker: React.FC = () => {
  const template = useField<string>({ path: 'template' })
  const type = useField<string>({ path: 'type' })
  const appliesTo = useField<string>({ path: 'appliesTo' })
  const current = (template.value as Template) || 'order'

  const pick = (t: Template) => {
    template.setValue(t)
    if (!BENEFITS[t].includes(String(type.value))) type.setValue(BENEFITS[t][0])
    const scoped = t === 'products' || t === 'bxgy' || t === 'nth'
    if (scoped && (!appliesTo.value || appliesTo.value === 'order'))
      appliesTo.setValue('categories')
    if (!scoped) appliesTo.setValue('order')
  }

  return (
    <div className="dsc-templates">
      <p className="dsc-label">Шаблон</p>
      <div className="dsc-templates__grid" role="radiogroup" aria-label="Шаблон знижки">
        {CARDS.map(({ value, title, text, Icon }) => (
          <button
            aria-checked={current === value}
            className={`dsc-templates__card${current === value ? ' is-on' : ''}`}
            key={value}
            onClick={() => pick(value)}
            role="radio"
            type="button"
          >
            <span className="dsc-templates__icon">
              <Icon aria-hidden size={18} strokeWidth={1.75} />
            </span>
            <b>{title}</b>
            <small>{text}</small>
          </button>
        ))}
      </div>
    </div>
  )
}
