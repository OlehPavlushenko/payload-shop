// «Історія змін» of the catalogue: which fields of products, variants, categories, pages, posts and discounts are
// tracked and how each reads in words (the hooks themselves: lib/changeLog.server trackChanges; orders:
// lib/orders/orderHistory.server). Each collection adds the returned beforeChange / afterChange to its hooks. Server only.
import { idOf, trackChanges } from '@/lib/changeLog.server'

/** Products: what a buyer or a manager would care about. */
export const productHistory = trackChanges({
  collection: 'products',
  drafts: true,
  title: (d) => String(d.title ?? ''),
  fields: [
    { path: '_status', label: 'Статус', kind: 'status' },
    { path: 'title', label: 'Назва' },
    { path: 'slug', label: 'Адреса' },
    { path: 'priceInUAH', label: 'Ціна', kind: 'money' },
    { path: 'compareAtPriceInUAH', label: 'Стара ціна', kind: 'money' },
    { path: 'inventory', label: 'Залишок', kind: 'int' },
    { path: 'sku', label: 'Артикул' },
    { path: 'meta.gtin', label: 'Штрихкод' },
    { path: 'categories', label: 'Категорії', kind: 'categories' },
    { path: 'gallery', label: 'Фото', kind: 'photos' },
    { path: 'description', label: 'Опис', kind: 'richText' },
    { path: 'isNew', label: 'Новинка', kind: 'bool' },
    { path: 'meta.title', label: 'SEO-заголовок' },
    { path: 'meta.description', label: 'SEO-опис' },
  ],
})

/** Variants: shown in their product's history, named «Колір / Об'єм». */
export const variantHistory = trackChanges({
  collection: 'variants',
  drafts: true,
  title: (d) => String(d.title ?? 'Варіант'),
  product: (d) => Number(idOf(d.product)) || null,
  fields: [
    { path: '_status', label: 'Статус', kind: 'status' },
    { path: 'priceInUAH', label: 'Ціна', kind: 'money' },
    { path: 'compareAtPriceInUAH', label: 'Стара ціна', kind: 'money' },
    { path: 'inventory', label: 'Залишок', kind: 'int' },
    { path: 'sku', label: 'Артикул' },
    { path: 'gtin', label: 'Штрихкод' },
  ],
})

/** Categories and brands. */
export const categoryHistory = trackChanges({
  collection: 'categories',
  title: (d) => String(d.title ?? ''),
  fields: [
    { path: 'title', label: 'Назва' },
    { path: 'slug', label: 'Адреса' },
    { path: 'kind', label: 'Тип' },
    { path: 'parent', label: 'Розділ', kind: 'categories' },
    { path: 'description', label: 'Опис', kind: 'richText' },
    { path: 'meta.title', label: 'SEO-заголовок' },
    { path: 'meta.description', label: 'SEO-опис' },
  ],
})

/** Pages (info pages, the home page): the layout in blocks, not block by block. */
export const pageHistory = trackChanges({
  collection: 'pages',
  drafts: true,
  title: (d) => String(d.title ?? ''),
  fields: [
    { path: '_status', label: 'Статус', kind: 'status' },
    { path: 'title', label: 'Назва' },
    { path: 'slug', label: 'Адреса' },
    { path: 'hero', label: 'Головний банер', kind: 'changed' },
    { path: 'layout', label: 'Блоки сторінки', kind: 'blocks' },
    { path: 'meta.title', label: 'SEO-заголовок' },
    { path: 'meta.description', label: 'SEO-опис' },
  ],
})

/** Blog posts. */
export const postHistory = trackChanges({
  collection: 'posts',
  drafts: true,
  title: (d) => String(d.title ?? ''),
  fields: [
    { path: '_status', label: 'Статус', kind: 'status' },
    { path: 'title', label: 'Назва' },
    { path: 'slug', label: 'Адреса' },
    { path: 'excerpt', label: 'Короткий опис' },
    { path: 'content', label: 'Текст', kind: 'richText' },
    { path: 'heroImage', label: 'Головне фото', kind: 'media' },
    { path: 'coverImage', label: 'Обкладинка для списків', kind: 'media' },
    { path: 'publishedAt', label: 'Дата публікації', kind: 'date' },
    { path: 'authorName', label: 'Автор' },
    { path: 'tags', label: 'Теги' },
    { path: 'meta.title', label: 'SEO-заголовок' },
    { path: 'meta.description', label: 'SEO-опис' },
  ],
})

/** Discounts and promo codes (not timesUsed: every order with the code would write a row). */
export const discountHistory = trackChanges({
  collection: 'discounts',
  title: (d) => String(d.title || d.code || ''),
  fields: [
    { path: 'active', label: 'Активна', kind: 'bool' },
    { path: 'code', label: 'Промокод' },
    { path: 'title', label: 'Назва' },
    { path: 'trigger', label: 'Як діє', labels: { code: 'Промокодом', automatic: 'Автоматично' } },
    {
      path: 'appliesTo',
      label: 'На що',
      labels: {
        order: 'Усе замовлення',
        all: 'Усі товари',
        products: 'Вибрані товари',
        categories: 'Категорії або бренди',
      },
    },
    { path: 'products', label: 'Товари (кількість)', kind: 'count' },
    { path: 'categories', label: 'Категорії', kind: 'categories' },
    {
      path: 'type',
      label: 'Вигода',
      labels: {
        percentage: 'Відсоток',
        fixed: 'Сума на все',
        fixedPerItem: 'Сума за одиницю',
        fixedPrice: 'Ціна за одиницю',
        bxgy: 'Купи X — отримай Y',
        nthItem: 'Кожен N-й товар',
        gift: 'Подарунок',
        freeShipping: 'Безкоштовна доставка',
      },
    },
    { path: 'percent', label: 'Відсоток', kind: 'number' },
    { path: 'amount', label: 'Сума знижки', kind: 'money' },
    { path: 'fixedPrice', label: 'Ціна за одиницю', kind: 'money' },
    { path: 'minSubtotal', label: 'Мінімальна сума', kind: 'money' },
    { path: 'minQuantity', label: 'Мінімальна кількість', kind: 'number' },
    { path: 'startsAt', label: 'Початок', kind: 'date' },
    { path: 'endsAt', label: 'Кінець', kind: 'date' },
    { path: 'usageLimit', label: 'Ліміт використань', kind: 'number' },
    { path: 'perCustomerLimit', label: 'Ліміт на покупця', kind: 'number' },
    { path: 'priority', label: 'Пріоритет', kind: 'number' },
  ],
})
