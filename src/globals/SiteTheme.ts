// «Тема сайту» global (Налаштування): the storefront's look without code — a preset from src/themes/presets
// (colours for light and dark mode, fonts, corner radius, paper grain), optionally an own accent colour and corner
// radius. Empty = the client's default (client.config `theme`). lib/theme turns it into CSS variables in the root
// layouts; saving drops the cached copy (revalidateGlobal). Preview cards: components/admin/ThemePresets.
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'
import { isHex } from '@/lib/theme'
import { PRESETS, RADII } from '@/themes/presets'

import { revalidateGlobal } from './revalidateGlobal'

export const SiteTheme: GlobalConfig = {
  slug: 'site-theme',
  label: 'Тема сайту',
  access: { read: () => true, update: allow('content') },
  admin: {
    description: 'Кольори, шрифти й заокруглення вітрини. Зміни видно на сайті після збереження (оновіть сторінку).',
  },
  hooks: { afterChange: [revalidateGlobal] },
  fields: [
    {
      name: 'preset',
      type: 'select',
      label: 'Набір',
      admin: {
        description: 'Готовий набір кольорів (світла й темна тема), шрифтів і заокруглень. Порожньо — набір магазину за замовчуванням.',
        components: { Field: '@/components/admin/ThemePresets#ThemePresets' },
      },
      options: Object.entries(PRESETS).map(([value, p]) => ({ value, label: p.label })),
    },
    {
      type: 'row',
      fields: [
        {
          name: 'accent',
          type: 'text',
          label: 'Свій колір акценту',
          admin: { description: 'Кнопки, посилання, акцентні слова. Формат #b5532c. Порожньо — колір набору.', width: '50%' },
          validate: (v: string | null | undefined) => !v || isHex(v) || 'Колір у форматі #rrggbb, наприклад #b5532c',
        },
        {
          name: 'radius',
          type: 'select',
          label: 'Заокруглення кутів',
          admin: { description: 'Кнопки, картки, поля. Порожньо — як у наборі.', width: '50%' },
          options: Object.entries(RADII).map(([value, r]) => ({ value, label: r.label })),
        },
      ],
    },
  ],
}
