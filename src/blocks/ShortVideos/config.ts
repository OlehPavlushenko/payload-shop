// «Відео» block config: short vertical videos like Instagram Reels / TikTok in a row on the home page, each one
// with the product it shows (mini card with the price and «У кошик»); a tap opens a full-screen viewer. A video
// (MP4 / WebM, 9:16) or only a poster photo (shown with a slow zoom). Admin labels in Ukrainian; rendered by
// ./Component.tsx (server) and ./Component.client.tsx.
import type { Block } from 'payload'

export const ShortVideos: Block = {
  slug: 'shortVideos',
  interfaceName: 'ShortVideosBlock',
  labels: { singular: 'Відео (Reels)', plural: 'Відео (Reels)' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'heading', type: 'text', label: 'Заголовок', defaultValue: 'Дивіться в дії', admin: { width: '50%' } },
        { name: 'text', type: 'text', label: 'Підзаголовок', admin: { width: '50%' } },
      ],
    },
    {
      name: 'items',
      type: 'array',
      label: 'Відео',
      labels: { singular: 'Відео', plural: 'Відео' },
      minRows: 1,
      maxRows: 16,
      admin: { description: 'Вертикальні відео 9:16 (MP4 / WebM, до 60 с, бажано до 5 МБ). Без відео — показується обкладинка з повільним наближенням.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'video', type: 'upload', label: 'Відео', relationTo: 'media', admin: { width: '50%' } },
            { name: 'poster', type: 'upload', label: 'Обкладинка', relationTo: 'media', admin: { width: '50%', description: 'Перший кадр, поки відео вантажиться.' } },
          ],
        },
        { name: 'title', type: 'text', label: 'Назва', required: true, maxLength: 60 },
        { name: 'caption', type: 'text', label: 'Текст на відео', maxLength: 120 },
        { name: 'product', type: 'relationship', label: 'Товар у відео', relationTo: 'products' },
      ],
    },
  ],
}
