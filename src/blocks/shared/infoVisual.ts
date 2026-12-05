// The admin field «Ілюстрація замість фото» for blocks with a photo (Фото з перевагами, Фото й текст, Контакти):
// empty = the uploaded photo; otherwise a drawn picture that fits the text (components/InfoVisual). No default
// value on purpose (a schema default would rebuild the tables in dev); empty means «photo» in code.
import type { Field } from 'payload'

export type InfoVisualKind = 'delivery' | 'payment' | 'chat'

export function isInfoVisual(v: unknown): v is InfoVisualKind {
  return v === 'delivery' || v === 'payment' || v === 'chat'
}

export const infoVisualField: Field = {
  name: 'visual',
  type: 'select',
  label: 'Ілюстрація замість фото',
  options: [
    { label: 'Доставка: посилка з ТТН і відстеженням', value: 'delivery' },
    { label: 'Оплата: картка, Apple / Google Pay, чек', value: 'payment' },
    { label: 'Зв’язок: чат з менеджером', value: 'chat' },
  ],
  admin: { description: 'Порожньо — показується фото. Ілюстрацію видно замість фото, вона пасує до тексту про доставку, оплату чи контакти.' },
}
