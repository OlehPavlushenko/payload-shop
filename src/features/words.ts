// The shop's own words inside the shared storefront code: what it sells, the buy box's promises, the note under a
// product's text, the AI writers' rule and the filter groups («Для чого», «Форма випуску»…). A client sets its own in
// clients/<client>/client.config.ts `words`; what it leaves out is the neutral text below. Everything a manager
// should change by themselves belongs in the admin, not here. Plain data, safe in the browser.
import client from '@/themes/active/client'

export type FilterOption = { value: string; label: string; /** A logo (brands). */ image?: string }
export type FilterGroup = { label: string; options: FilterOption[] }

export type ShopWords = {
  /** The name on the drawn parcel, card and chat (components/InfoVisual) */
  brand: string
  /** Search description of /shop, the intro of /blog, the search description of /bundle */
  catalogue: string
  blog: string
  bundle: string
  /** The buy box: how fast it is sent, by whom, and the line that earns trust */
  dispatch: string
  carriers: string
  trust: { title: string; text: string; link?: { href: string; label: string } }
  /** The small print under a product's text; empty = none */
  productNote: string
  /** Under «Консультант на зв’язку» beside the questions (blocks/Faq) */
  consultant: string
  /** The first trust line under the checkout's sum; empty = none */
  checkoutTrust: string
  /** The banks of «Оплата частинами», as the small marks under the price */
  installmentBanks: string[]
  /** The heading of the usage steps; empty = «Як приймати», in the care categories «Як використовувати» */
  usage: string
  /** The drawn chat: the manager, one question with its answer, the messenger beside Telegram (Viber) */
  chat: { name: string; question: string; answer: string; channel?: 'Viber' | 'Instagram' }
  /** The first question of the category FAQ while the shop has no «Спільні блоки» */
  chooseFaq: { question: string; answer: string }
  /** What the AI writers must respect about these goods */
  aiRule: string
}

/** The three filter fields of a product (Products form / purpose / features) as this shop uses them. The values are
 * kept in the database as text: change a label freely, but not a value that products already have. */
export type ShopFilters = Record<'form' | 'purpose' | 'features', FilterGroup>

const NEUTRAL: ShopWords = {
  brand: client.name,
  catalogue: 'Каталог товарів магазину з доставкою по Україні.',
  blog: 'Корисні статті та новини магазину.',
  bundle: 'Складіть свій набір: що більше товарів, то більша знижка.',
  dispatch: 'Відправимо за 1 робочий день',
  carriers: 'Нова Пошта, Укрпошта, Meest',
  trust: { title: 'Обмін і повернення', text: '14 днів на повернення' },
  productNote: '',
  consultant: 'Допоможемо обрати й відповімо на запитання',
  checkoutTrust: '',
  installmentBanks: ['mono', 'Приват'],
  usage: 'Як використовувати',
  chat: {
    name: 'Менеджер',
    question: 'Добрий день! Допоможете обрати?',
    answer: 'Вітаю! Звісно, розкажіть, що саме шукаєте, і я підберу варіанти.',
  },
  chooseFaq: {
    question: 'Як обрати товар?',
    answer: 'Напишіть нам: підкажемо, що підійде саме вам.',
  },
  aiRule: '',
}

export const words: ShopWords = { ...NEUTRAL, ...client.words }
