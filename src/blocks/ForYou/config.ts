// «Для вас» block config: a product slider that is personal for a returning buyer (what they viewed and saved →
// what goes with it) and «Новинки» for everyone else, in the same place. Admin labels in Ukrainian; rendered by
// ./Component.tsx (server: the new products) and ./ForYouRow.tsx (browser: the personal swap).
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const ForYou: Block = {
  slug: 'forYou',
  interfaceName: 'ForYouBlock',
  labels: { singular: 'Для вас (персональні товари)', plural: 'Для вас (персональні товари)' },
  fields: [
    {
      type: 'collapsible',
      label: 'Що бачить покупець, який уже щось дивився',
      admin: {
        initCollapsed: false,
        description:
          'Товари, що пасують до переглянутих і збережених у «Обране» (купують разом, схожі), без тих, що вже в кошику. Рахується в браузері покупця, нічого не зберігається.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'eyebrow',
              type: 'text',
              label: 'Надзаголовок',
              admin: { width: '50%', placeholder: 'За вашими переглядами' },
            },
            {
              name: 'heading',
              type: 'text',
              label: 'Заголовок',
              admin: { width: '50%', placeholder: 'Підібрали *для вас*', description: ACCENT_HINT },
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Що бачать нові відвідувачі',
      admin: {
        initCollapsed: false,
        description:
          'Новинки магазину (що є в наявності) — на тому ж місці, тож сторінка не стрибає.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'newEyebrow',
              type: 'text',
              label: 'Надзаголовок',
              admin: { width: '50%', placeholder: 'Щойно в магазині' },
            },
            {
              name: 'newHeading',
              type: 'text',
              label: 'Заголовок',
              admin: { width: '50%', placeholder: '*Новинки*' },
            },
          ],
        },
      ],
    },
    backgroundField,
  ],
}
