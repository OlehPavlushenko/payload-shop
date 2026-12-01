// Catalog grid marker for a category's own layout: marks where the category's products go among its blocks
// (blocks above it show above the grid, the rest below) and sets the grid's page size and density toggle.
// Admin labels in Ukrainian; the shop page (src/app/(app)/shop) renders the grid in its place.
import type { Block } from 'payload'

export const CatalogGrid: Block = {
  slug: 'catalogGrid',
  interfaceName: 'CatalogGridBlock',
  labels: { singular: 'Товари категорії', plural: 'Товари категорії' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'perPage',
          type: 'number',
          label: 'Товарів за раз',
          defaultValue: 16,
          min: 4,
          max: 48,
          admin: { width: '50%' },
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
