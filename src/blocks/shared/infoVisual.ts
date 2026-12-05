// The admin field «Ілюстрація замість фото» for blocks with a photo (Фото з перевагами, Фото й текст, Контакти):
// empty = the uploaded photo; otherwise a drawn picture that fits the text (components/InfoVisual). No default
// value on purpose (a schema default would rebuild the tables in dev); empty means «photo» in code.
import type { Field } from 'payload'

export type InfoVisualKind = 'delivery' | 'payment' | 'chat' | 'partner' | 'range'

export function isInfoVisual(v: unknown): v is InfoVisualKind {
  return v === 'delivery' || v === 'payment' || v === 'chat' || v === 'partner' || v === 'range'
}

export const infoVisualField: Field = {
  name: 'visual',
  type: 'select',
  label: 'Ілюстрація замість фото',
  options: [
    { label: 'Доставка: посилка з ТТН і відстеженням', value: 'delivery' },
    { label: 'Оплата: картка, Apple / Google Pay, чек', value: 'payment' },
    { label: 'Зв’язок: чат з менеджером', value: 'chat' },
    { label: 'Про нас: офіційний партнер, шлях від заводу', value: 'partner' },
    { label: 'Асортимент: товари з розділів магазину', value: 'range' },
  ],
  admin: { description: 'Порожньо — показується фото. Ілюстрацію видно замість фото: доставка, оплата, контакти, «про нас» або асортимент (справжні товари з каталогу).' },
}
