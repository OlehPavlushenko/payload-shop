// «Товари зі знижкою» block config: every product a buyer sees as discounted now (an old price or an automatic
// discount), picked by itself — for a sale page with its own address (/aktsiyi), which search engines may index,
// unlike the filter /shop?sale=1. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const SaleProducts: Block = {
  slug: 'saleProducts',
  interfaceName: 'SaleProductsBlock',
  labels: { singular: 'Товари зі знижкою', plural: 'Товари зі знижкою' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'eyebrow',
          type: 'text',
          label: 'Надзаголовок',
          admin: { width: '50%', placeholder: 'Зараз дешевше' },
        },
        {
          name: 'heading',
          type: 'text',
          label: 'Заголовок',
          admin: { width: '50%', placeholder: 'Товари *зі знижкою*', description: ACCENT_HINT },
        },
      ],
    },
    {
      name: 'emptyText',
      type: 'text',
      label: 'Коли знижок немає',
      admin: {
        placeholder: 'Зараз знижок немає. Загляньте пізніше або подивіться весь каталог.',
        description:
          'Товари з’являються тут самі: ті, що мають «Стару ціну» або автоматичну знижку, і є в наявності. Спершу — з найбільшою знижкою.',
      },
    },
    backgroundField,
  ],
}
