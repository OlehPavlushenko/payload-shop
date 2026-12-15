// «Відео» block config: a row of videos on the home page, each one with the product it shows (mini card with the
// price and «У кошик»); a tap opens a full-screen viewer. Two formats: «Вертикальні» — short 9:16 clips like
// Instagram Reels / TikTok, text over the video; «Широкі» — ordinary 16:9 films (brand videos, YouTube-like), the
// title and product on a light card under the video. A video (MP4 / WebM) or only a poster photo (slow zoom).
// Admin labels in Ukrainian; rendered by ./Component.tsx (server) and ./Component.client.tsx.
import type { Block } from 'payload'

import { backgroundField } from '../shared/background'
import { ACCENT_HINT } from '../shared/accentHint'

export const ShortVideos: Block = {
  slug: 'shortVideos',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/shortVideos.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'ShortVideosBlock',
  labels: { singular: 'Відео (Reels)', plural: 'Відео (Reels)' },
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
      label: 'Надзаголовок',
      admin: {
        description: 'Маленький рядок над заголовком, напр. «Бестселери». Порожньо — без нього.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'heading',
          type: 'text',
          label: 'Заголовок',
          defaultValue: 'Дивіться в дії',
          admin: { width: '50%', description: ACCENT_HINT },
        },
        { name: 'text', type: 'text', label: 'Підзаголовок', admin: { width: '50%' } },
      ],
    },
    {
      name: 'format',
      type: 'select',
      label: 'Формат відео',
      defaultValue: 'vertical',
      options: [
        { label: 'Вертикальні 9:16 (Reels, TikTok)', value: 'vertical' },
        { label: 'Широкі 16:9 (звичайні відео, YouTube)', value: 'wide' },
      ],
      admin: {
        description:
          'Під який формат знято ваші відео: картки підлаштуються під нього, нічого не обрізається.',
      },
    },
    {
      name: 'items',
      type: 'array',
      label: 'Відео',
      labels: { singular: 'Відео', plural: 'Відео' },
      minRows: 1,
      maxRows: 16,
      admin: {
        description:
          'MP4 / WebM у форматі, обраному вище (бажано до 60 с і до 10 МБ). Без відео — показується обкладинка з повільним наближенням.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'video',
              type: 'upload',
              label: 'Відео',
              relationTo: 'media',
              admin: { width: '50%' },
            },
            {
              name: 'poster',
              type: 'upload',
              label: 'Обкладинка',
              relationTo: 'media',
              admin: { width: '50%', description: 'Перший кадр, поки відео вантажиться.' },
            },
          ],
        },
        { name: 'title', type: 'text', label: 'Назва', required: true, maxLength: 60 },
        { name: 'caption', type: 'text', label: 'Текст на відео', maxLength: 120 },
        { name: 'product', type: 'relationship', label: 'Товар у відео', relationTo: 'products' },
      ],
    },
    backgroundField,
  ],
}
