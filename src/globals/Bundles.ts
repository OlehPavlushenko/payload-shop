// «Набори-конструктори» global (Маркетинг): «Збери свій набір» pages (/bundle/<slug>) — which products can go into
// a set (a list and / or a category; products with variants are left out), how many slots, and the discount tiers
// by how many different products are in the set. The discount is real at checkout (lib/bundles,
// lib/checkout/placeOrder.server). A home teaser: the «Набір-конструктор» block. Admin-only edits; the storefront
// cache is dropped on save (revalidateGlobal). «Не рахувати товари,
// дешевші за»: small things stay out of sets and tiers. «Подарунок»: packaging to choose (products of the shop) and a free card.
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'

import { revalidateGlobal } from './revalidateGlobal'

const ROW = (name: string) => `@/components/admin/MarketingRows#${name}`

export const Bundles: GlobalConfig = {
  slug: 'bundles',
  label: 'Набори-конструктори',
  access: { read: () => true, update: allow('content') },
  admin: {
    description:
      '«Збери свій набір»: покупець сам складає набір, зі знижкою, що росте з кількістю товарів, або без неї. Сторінка — /bundle/<адреса>.',
  },
  fields: [
    {
      name: 'builders',
      type: 'array',
      label: 'Конструктори',
      labels: { singular: 'Набір', plural: 'Конструктори' },
      admin: { initCollapsed: true, components: { RowLabel: ROW('BuilderRow') } },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'title',
              type: 'text',
              label: 'Назва',
              required: true,
              admin: { width: '50%' },
            },
            {
              name: 'slug',
              type: 'text',
              label: 'Адреса',
              required: true,
              admin: { width: '30%', description: 'Латиницею, напр. detox' },
              validate: (v: unknown) =>
                typeof v === 'string' && /^[a-z0-9-]{2,40}$/.test(v)
                  ? true
                  : 'Лише латинські літери, цифри й дефіс',
            },
            {
              name: 'enabled',
              type: 'checkbox',
              label: 'Увімкнено',
              defaultValue: true,
              admin: { width: '20%' },
            },
          ],
        },
        { name: 'openLink', type: 'ui', admin: { components: { Field: ROW('BundleLink') } } },
        {
          name: 'short',
          type: 'text',
          label: 'Коротка назва',
          maxLength: 24,
          admin: {
            description:
              'Для перемикача між наборами на їхніх сторінках, напр. «Краса», «Еко-дім». Порожньо — повна назва.',
          },
        },
        { name: 'text', type: 'textarea', label: 'Опис' },
        { name: 'image', type: 'upload', label: 'Картинка для анонсу', relationTo: 'media' },
        {
          type: 'row',
          fields: [
            {
              name: 'category',
              type: 'relationship',
              label: 'Товари з категорії',
              relationTo: 'categories',
              admin: { width: '50%' },
            },
            {
              name: 'slots',
              type: 'number',
              label: 'Місць у наборі',
              defaultValue: 5,
              min: 2,
              max: 8,
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'products',
          type: 'relationship',
          label: 'Або / і окремі товари',
          relationTo: 'products',
          hasMany: true,
        },
        {
          name: 'countCart',
          type: 'checkbox',
          label: 'Рахувати весь кошик',
          admin: {
            description:
              'Кожен набір у кошику має свою знижку. Товари, покладені окремо, доповнюють один набір до наступної сходинки, а без наборів рахуються разом. Готовий набір — це стільки товарів, скільки в ньому (поле товару «Скільки товарів у цьому готовому наборі»). Можна увімкнути в кількох конструкторах із різними товарами (кухня, сортери): кожен рахує свої.',
          },
        },
        {
          // Rare settings folded (admin pass 2026-12-14); a collapsible is only the look, no schema change
          type: 'collapsible',
          label: 'Додатково: однакові товари й варіанти',
          admin: { initCollapsed: true },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  // No defaultValue (a schema default on SQLite rebuilds the table): empty = 1
                  name: 'repeat',
                  type: 'number',
                  label: 'Один товар — до N шт. у наборі',
                  min: 1,
                  max: 5,
                  admin: {
                    width: '50%',
                    description:
                      'Порожньо або 1 — лише різні товари (знижка за різноманіття). 2–5 — можна кілька однакових (напр. 2 упаковки протеїну на місяць); знижка рахує всі штуки.',
                  },
                },
                {
                  name: 'variants',
                  type: 'checkbox',
                  label: 'Товари з варіантами (колір, смак, обʼєм)',
                  admin: {
                    width: '50%',
                    description:
                      'Покупець обирає варіант прямо в наборі; різні варіанти одного товару — різні позиції. Вимкнено — такі товари в набір не потрапляють.',
                  },
                },
              ],
            },
          ],
        },
        {
          name: 'tiers',
          type: 'array',
          label: 'Знижки',
          labels: { singular: 'Сходинка', plural: 'Сходинки' },
          minRows: 1,
          maxRows: 5,
          admin: {
            description:
              'Напр. 3 товари → −10%, 4 → −15%, 5 → −20%. Набір без знижки — одна сходинка: від скількох товарів і 0 %.',
            initCollapsed: true,
            components: { RowLabel: ROW('TierRow') },
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'count',
                  type: 'number',
                  label: 'Від, шт.',
                  required: true,
                  min: 2,
                  admin: { width: '50%' },
                },
                {
                  name: 'percent',
                  type: 'number',
                  label: 'Знижка, %',
                  required: true,
                  min: 0,
                  max: 80,
                  admin: { width: '50%' },
                },
              ],
            },
          ],
        },
        {
          // hasMany (max 1): kept in bundles_rels, no new column on the builders' table
          name: 'topGift',
          type: 'relationship',
          label: 'Подарунок за повний набір',
          relationTo: 'products',
          hasMany: true,
          maxRows: 1,
          admin: {
            description:
              'Товар без варіантів, який покупець отримує за 1 ₴, коли набір дійшов до останньої сходинки (напр. «зберіть 5 — шейкер у подарунок»). Списується зі складу як звичайний подарунок.',
          },
        },
        {
          name: 'presets',
          type: 'array',
          label: 'Готові набори',
          labels: { singular: 'Готовий набір', plural: 'Готові набори' },
          maxRows: 3,
          admin: {
            description:
              'Підказки «почати з готового» над товарами: покупець бере такий набір одним натиском і може змінити. До 3.',
            initCollapsed: true,
            components: { RowLabel: ROW('PresetRow') },
          },
          fields: [
            {
              name: 'title',
              type: 'text',
              label: 'Назва',
              required: true,
              maxLength: 40,
              admin: { placeholder: 'Напр. «Ранковий догляд»' },
            },
            {
              name: 'products',
              type: 'relationship',
              label: 'Товари',
              relationTo: 'products',
              hasMany: true,
              maxRows: 8,
            },
          ],
        },
      ],
    },
    {
      name: 'countFrom',
      type: 'number',
      min: 0,
      label: 'Не рахувати товари, дешевші за, ₴',
      admin: {
        description:
          'Дрібний товар не йде в набір, не наближає до знижки за кількість і сам її не отримує: інакше кілька дрібниць піднімали б знижку на дорогі товари. Порожньо — рахуються всі.',
      },
    },
    {
      name: 'gift',
      type: 'group',
      label: 'Подарунок',
      admin: {
        description:
          'Покупець може оформити набір як подарунок: обрати пакування й написати текст листівки. Текст бачить менеджер у замовленні.',
      },
      fields: [
        { name: 'enabled', type: 'checkbox', label: 'Пропонувати «Зробити подарунком»' },
        { name: 'card', type: 'checkbox', label: 'Листівка з побажанням (безкоштовно)' },
        {
          // hasMany: kept in bundles_rels (no new column on the global's table)
          name: 'wraps',
          type: 'relationship',
          label: 'Пакування на вибір',
          relationTo: 'products',
          hasMany: true,
          maxRows: 3,
          admin: {
            description:
              'Звичайні товари магазину (напр. «Подарункова коробка»): їхня ціна й залишок рахуються як у будь-якого товару. Порожньо — лише листівка.',
          },
        },
      ],
    },
  ],
  hooks: { afterChange: [revalidateGlobal] },
}
