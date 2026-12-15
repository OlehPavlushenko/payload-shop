// «Товари» block for the blog's rich text (Posts content, Lexical BlocksFeature): 1–4 products shown inside an
// article — one as a wide row (photo, title, price, «У кошик»), 2–4 as cards in a row — plus an optional heading.
// Stored inside the article's JSON (no tables of its own). Rendered by ./Component.tsx from components/blog.
import type { Block } from 'payload'

export const ArticleProducts: Block = {
  slug: 'articleProducts',
  interfaceName: 'ArticleProductsBlock',
  labels: { singular: 'Товари', plural: 'Товари' },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: 'Заголовок (необовʼязково)',
      admin: { placeholder: 'Що ми радимо' },
    },
    {
      name: 'products',
      type: 'relationship',
      label: 'Товари (1–4)',
      relationTo: 'products',
      hasMany: true,
      required: true,
      maxRows: 4,
      admin: { description: 'Один товар — широким рядком, 2–4 — картками в ряд.' },
    },
  ],
}
