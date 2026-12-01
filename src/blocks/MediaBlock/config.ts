// Media block config: one image or video from Media (admin labels in Ukrainian).
import type { Block } from 'payload'

export const MediaBlock: Block = {
  slug: 'mediaBlock',
  interfaceName: 'MediaBlock',
  labels: {
    plural: 'Медіаблоки',
    singular: 'Медіаблок',
  },
  fields: [
    {
      name: 'media',
      type: 'upload',
      label: 'Медіафайл',
      relationTo: 'media',
      required: true,
    },
  ],
}
