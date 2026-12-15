// Plain Ukrainian labels for the form builder (plugin-form-builder «Форми сайту»): its own translations read like a
// machine («поля», «Виберіть Параметри», «Заповнювач», «Ім'я (малі літери…)», block types «текст» / «Виберіть»). Field
// blocks fold with their «Підпис на формі» in the header and options rows show their label (lib/admin/blockTitles).
// Labels only — names, types and the schema stay the plugin's. Used by src/plugins formOverrides.
import type { Block, Field } from 'payload'

import { withBlockTitles, withRowTitles } from '@/lib/admin/blockTitles'

const BLOCKS: Record<string, string> = {
  text: 'Рядок тексту',
  textarea: 'Кілька рядків',
  email: 'Email',
  number: 'Число',
  select: 'Вибір зі списку',
  checkbox: 'Галочка',
  country: 'Країна',
  state: 'Область / штат',
  message: 'Текст на формі',
}

const FIELDS: Record<string, { label: string; description?: string }> = {
  name: {
    label: 'Технічна назва',
    description:
      'Латиницею, без пробілів (name, phone): так поле підписане в листі й у «Повідомленнях».',
  },
  label: { label: 'Підпис на формі' },
  width: { label: 'Ширина, %', description: '50 — два поля в рядок, 100 — на всю ширину.' },
  defaultValue: { label: 'Заповнено заздалегідь' },
  placeholder: { label: 'Підказка в порожньому полі' },
  required: { label: 'Обовʼязкове' },
  options: { label: 'Варіанти' },
  value: { label: 'Значення (латиницею)' },
}

type AnyField = Field & {
  name?: string
  fields?: Field[]
  blocks?: Block[]
  admin?: Record<string, unknown>
}

function relabel(fields: Field[]): Field[] {
  return fields.map((f) => {
    const field = f as AnyField
    const inner = field.fields ? { fields: relabel(field.fields) } : {}
    const own = field.name ? FIELDS[field.name] : undefined
    if (!own) return { ...field, ...inner } as Field
    return {
      ...field,
      ...inner,
      label: own.label,
      ...(own.description ? { admin: { ...field.admin, description: own.description } } : {}),
    } as Field
  })
}

// The form's own settings below the fields
const TOP: Record<
  string,
  { label: string; description?: string; options?: Record<string, string> }
> = {
  confirmationType: {
    label: 'Після відправки',
    description: 'Показати повідомлення на тій самій сторінці або перейти на іншу сторінку.',
    options: { message: 'Показати повідомлення', redirect: 'Перейти на сторінку' },
  },
  confirmationMessage: { label: 'Повідомлення після відправки' },
  redirect: { label: 'Сторінка після відправки' },
  emails: {
    label: 'Листи після відправки',
    description:
      'Необовʼязково: кому надіслати лист із заявкою. Менеджери й так отримують кожне повідомлення в Telegram. У тексті листа {{name}} — значення поля з технічною назвою name, {{*:table}} — усі поля таблицею.',
  },
}

/** The plugin's default form fields with readable labels; the «fields» blocks fold and show their label. */
export function formFieldsLabels(defaultFields: Field[]): Field[] {
  return defaultFields.map((f) => {
    const field = f as AnyField & { options?: ({ value: string; label: unknown } | string)[] }
    const top = field.name ? TOP[field.name] : undefined
    if (top) {
      const options =
        top.options && field.options
          ? field.options.map((o) =>
              typeof o === 'string' ? o : { ...o, label: top.options?.[o.value] ?? o.label },
            )
          : undefined
      return {
        ...field,
        label: top.label,
        ...(options ? { options } : {}),
        ...(top.description ? { admin: { ...field.admin, description: top.description } } : {}),
      } as Field
    }
    if (field.name !== 'fields' || field.type !== 'blocks' || !field.blocks) return f
    const blocks = field.blocks.map((b) => {
      const name = BLOCKS[b.slug]
      return {
        ...b,
        labels: name ? { singular: name, plural: name } : b.labels,
        fields: withRowTitles(relabel(b.fields)),
      }
    })
    return {
      ...field,
      label: 'Поля форми',
      labels: { singular: 'Поле', plural: 'Поля' },
      admin: { ...field.admin, initCollapsed: true },
      blocks: withBlockTitles(blocks),
    } as Field
  })
}
