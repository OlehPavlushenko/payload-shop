// The admin field «Ілюстрація замість фото» for blocks with a photo (Фото з перевагами, Фото й текст, Контакти):
// empty = the uploaded photo; otherwise a drawn picture that fits the text (components/InfoVisual). No default
// value on purpose (a schema default would rebuild the tables in dev); empty means «photo» in code.
import type { Field } from 'payload'

export const INFO_VISUALS = [
  'delivery',
  'payment',
  'chat',
  'partner',
  'range',
  'factory',
  'quality',
  'brands',
  'sprout',
] as const
export type InfoVisualKind = (typeof INFO_VISUALS)[number]

export function isInfoVisual(v: unknown): v is InfoVisualKind {
  return (INFO_VISUALS as readonly unknown[]).includes(v)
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
    { label: 'Виробництво: заводи на мапі й етапи', value: 'factory' },
    { label: 'Якість: протокол контролю партії', value: 'quality' },
    { label: 'Бренди: логотипи з каталогу', value: 'brands' },
    { label: 'Пророщування: зерно → паросток, «до ×N» з тексту, патент', value: 'sprout' },
  ],
  admin: {
    description:
      'Порожньо — показується фото. Ілюстрацію видно замість фото: доставка, оплата, контакти, «про нас», асортимент і бренди (справжні товари й логотипи з каталогу), виробництво, якість, пророщування.',
  },
}
