// «До / після» block config: two photos of the same thing (before and after, or two states — packaging / content),
// their labels, where the divider starts, an optional heading and caption. Used in Pages, category layouts and the
// product page's extra blocks. Admin labels in Ukrainian; rendered by ./Component.tsx (+ ./Slider.tsx).
import type { Block } from 'payload'
import { ACCENT_HINT } from '../shared/accentHint'

export const BeforeAfter: Block = {
  slug: 'beforeAfter',
  interfaceName: 'BeforeAfterBlock',
  labels: { singular: 'До / після', plural: 'До / після' },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: 'Заголовок (необовʼязково)',
      admin: { description: ACCENT_HINT },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'before',
          type: 'upload',
          label: 'Фото «до» (ліворуч)',
          relationTo: 'media',
          required: true,
          admin: { width: '50%' },
        },
        {
          name: 'after',
          type: 'upload',
          label: 'Фото «після» (праворуч)',
          relationTo: 'media',
          required: true,
          admin: { width: '50%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'beforeLabel',
          type: 'text',
          label: 'Підпис «до»',
          defaultValue: 'До',
          admin: { width: '33%' },
        },
        {
          name: 'afterLabel',
          type: 'text',
          label: 'Підпис «після»',
          defaultValue: 'Після',
          admin: { width: '33%' },
        },
        {
          name: 'start',
          type: 'number',
          label: 'Де повзунок спочатку, %',
          defaultValue: 50,
          min: 5,
          max: 95,
          admin: { width: '34%' },
        },
      ],
    },
    { name: 'caption', type: 'text', label: 'Підпис під фото (необовʼязково)' },
  ],
}
