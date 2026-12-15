// Catalog grid marker for a category's own layout: marks where the category's products go among its blocks
// (blocks above it show above the grid, the rest below) and sets the grid's page size and density toggle, an
// optional heading over the products, and whether the filters show (off: a plain grid, e.g. a landing's few sets).
// Admin labels in Ukrainian; the shop page (src/app/(app)/shop) renders the grid in its place.
import type { Block } from 'payload'
import { ACCENT_HINT } from '../shared/accentHint'

export const CatalogGrid: Block = {
  slug: 'catalogGrid',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/catalogGrid.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'CatalogGridBlock',
  labels: { singular: 'Товари категорії', plural: 'Товари категорії' },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: 'Заголовок над товарами',
      admin: { description: `Необовʼязково, напр. «Оберіть свій Start Box». ${ACCENT_HINT}` },
    },
    { name: 'text', type: 'textarea', label: 'Текст під заголовком' },
    {
      name: 'filters',
      type: 'checkbox',
      label: 'Фільтри й сортування',
      defaultValue: true,
      admin: {
        description: 'Вимкніть для сторінки-лендингу з кількома товарами: буде проста сітка.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'perPage',
          type: 'number',
          label: 'Товарів за раз',
          // Kept at 16 in the schema (changing a default makes the dev push rebuild the table); empty → 24 in CatalogView
          defaultValue: 16,
          min: 4,
          max: 48,
          admin: {
            width: '50%',
            description: 'На телефоні — половина за раз, решта по кнопці «Показати ще».',
          },
        },
        {
          name: 'density',
          type: 'checkbox',
          label: 'Перемикач щільності сітки',
          defaultValue: true,
          admin: { width: '50%' },
        },
      ],
    },
  ],
}
