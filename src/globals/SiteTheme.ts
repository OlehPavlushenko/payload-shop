// «Тема сайту» global (Налаштування): the storefront's look without code — a preset from src/themes/presets
// (colours for light and dark mode, fonts, corner radius, paper grain), then the owner's own changes: the accent,
// colours by role (themes/presets COLOR_ROLES), the heading / text / accent-word fonts, the radius, the button shape,
// the header, product card, product page and footer variants (html data-header / data-card / data-product / data-footer, styled in globals.css) and the grain.
// Empty = the preset's value; no preset = the client's default (client.config `theme`). lib/theme turns it into CSS
// variables in the root layouts; saving drops the cached copy (revalidateGlobal). Edited on the theme editor page
// /admin/theme (components/admin/ThemeEditor, live preview); this form stays as the plain fallback, with a link to the
// editor on top (admin pass 2026-12-14).
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'
import { isHex } from '@/lib/theme'
import { COLOR_ROLES, FONT_CHOICES, PRESETS, RADII } from '@/themes/presets'

import { revalidateGlobal } from './revalidateGlobal'

export const SiteTheme: GlobalConfig = {
  slug: 'site-theme',
  label: 'Тема сайту',
  access: { read: () => true, update: allow('content') },
  admin: {
    description:
      'Кольори, шрифти й заокруглення вітрини. Зміни видно на сайті після збереження (оновіть сторінку).',
  },
  hooks: { afterChange: [revalidateGlobal] },
  fields: [
    {
      name: 'editorLink',
      type: 'ui',
      admin: {
        components: {
          Field: {
            path: '@/components/admin/AdminLink#AdminLink',
            clientProps: {
              text: 'Зручніше міняти тему в редакторі: там видно сайт із вашими змінами ще до збереження.',
              href: '/admin/theme',
              label: 'Відкрити редактор теми',
            },
          },
        },
      },
    },
    {
      name: 'preset',
      type: 'select',
      label: 'Набір',
      admin: {
        description:
          'Готовий набір кольорів (світла й темна тема), шрифтів і заокруглень. Порожньо — набір магазину за замовчуванням.',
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
          admin: {
            description:
              'Кнопки, посилання, акцентні слова. Формат #b5532c. Порожньо — колір набору.',
            width: '50%',
          },
          validate: (v: string | null | undefined) =>
            !v || isHex(v) || 'Колір у форматі #rrggbb, наприклад #b5532c',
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
    {
      name: 'colors',
      type: 'group',
      label: 'Кольори',
      admin: { description: 'Свій колір для кожної ролі. Порожньо — колір набору.' },
      fields: COLOR_ROLES.map((r) => ({
        name: r.key,
        type: 'text' as const,
        label: r.label,
        validate: (v: string | null | undefined) => !v || isHex(v) || 'Колір у форматі #rrggbb',
      })),
    },
    {
      name: 'fonts',
      type: 'group',
      label: 'Шрифти',
      fields: [
        {
          name: 'heading',
          type: 'select',
          label: 'Заголовки',
          options: FONT_CHOICES.filter((f) => f.roles.includes('heading')).map((f) => ({
            value: f.key,
            label: f.label,
          })),
        },
        {
          name: 'body',
          type: 'select',
          label: 'Текст',
          options: FONT_CHOICES.filter((f) => f.roles.includes('body')).map((f) => ({
            value: f.key,
            label: f.label,
          })),
        },
        {
          name: 'accent',
          type: 'select',
          label: 'Акцентні слова',
          options: FONT_CHOICES.filter((f) => f.roles.includes('accent')).map((f) => ({
            value: f.key,
            label: f.label,
          })),
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'headerLayout',
          type: 'select',
          label: 'Шапка на компʼютері',
          admin: { description: 'Порожньо — логотип ліворуч, пошук посередині.', width: '50%' },
          options: [{ value: 'centered', label: 'Логотип по центру' }],
        },
        {
          name: 'cardStyle',
          type: 'select',
          label: 'Картка товару',
          admin: { description: 'Порожньо — фото й текст без рамки.', width: '50%' },
          options: [
            { value: 'framed', label: 'У рамці' },
            { value: 'centered', label: 'Текст по центру' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'productLayout',
          type: 'select',
          label: 'Сторінка товару',
          admin: { description: 'Порожньо — фото ліворуч, широкі.', width: '50%' },
          options: [
            { value: 'reverse', label: 'Фото праворуч' },
            { value: 'even', label: 'Дві рівні колонки' },
          ],
        },
        {
          name: 'footerStyle',
          type: 'select',
          label: 'Підвал',
          admin: { description: 'Порожньо — світлий.', width: '50%' },
          options: [{ value: 'dark', label: 'Темний' }],
        },
      ],
    },
    {
      name: 'buttons',
      type: 'select',
      label: 'Форма кнопок',
      admin: { description: 'Порожньо — як заокруглення кутів.' },
      options: [
        { value: 'pill', label: 'Округлі' },
        { value: 'square', label: 'Прямі' },
      ],
    },
    {
      name: 'grain',
      type: 'select',
      label: 'Папірна текстура фону',
      options: [
        { value: 'on', label: 'Так' },
        { value: 'off', label: 'Ні' },
      ],
    },
  ],
}
