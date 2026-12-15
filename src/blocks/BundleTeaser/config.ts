// «Набір-конструктор» block config: a teaser for one «Збери свій набір» builder (globals/Bundles) — its address,
// an optional heading and button label. Admin labels in Ukrainian; rendered by ./Component.tsx.
import type { Block } from 'payload'
import { ACCENT_HINT } from '../shared/accentHint'

export const BundleTeaser: Block = {
  slug: 'bundleTeaser',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/bundleTeaser.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'BundleTeaserBlock',
  labels: { singular: 'Набір-конструктор', plural: 'Набори-конструктори' },
  fields: [
    {
      name: 'builder',
      type: 'text',
      label: 'Адреса конструктора',
      required: true,
      admin: { description: 'Як у «Набори-конструктори», напр. detox' },
    },
    {
      name: 'heading',
      type: 'text',
      label: 'Заголовок (інакше — назва конструктора)',
      admin: { description: ACCENT_HINT },
    },
    { name: 'buttonLabel', type: 'text', label: 'Кнопка', defaultValue: 'Зібрати набір' },
  ],
}
