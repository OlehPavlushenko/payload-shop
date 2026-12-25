// BioHarmony's words inside the shared code (src/features/words): supplements, cosmetics and home care by CHOICE.
// Used by ./client.config and clients/demo-clay (the demo runs on a copy of this shop's data).
import type { ShopWords } from '../../src/features/words'

export const words: Partial<ShopWords> = {
  brand: 'BioHarmony',
  catalogue: 'Каталог натуральних продуктів для здоров’я, краси й дому з доставкою по Україні.',
  blog: 'Корисні статті про здоров’я, догляд і продукти CHOICE.',
  bundle:
    'Набори-конструктори: складіть свій набір косметики, засобів для дому чи програму для схуднення.',
  trust: {
    title: 'Оригінал від CHOICE',
    text: 'Офіційний представник',
    link: { href: '/certificates', label: 'сертифікати якості' },
  },
  productNote:
    'Інформація від виробника CHOICE Ukraine. Перед застосуванням ознайомтеся з інструкцією на упаковці.',
  consultant: 'Підберемо догляд чи програму під ваш запит',
  checkoutTrust: 'Оригінальна продукція',
  usage: '',
  chat: {
    name: 'Юлія',
    question: 'Добрий день! Що обрати для імунітету дитині?',
    answer: 'Вітаю! Підкажу 🌿 Скільки років дитині? Підберу набір і розповім, як приймати.',
  },
  chooseFaq: {
    question: 'Як обрати програму?',
    answer:
      'Напишіть нам: консультант підбере продукти під вашу мету — детокс, імунітет, вага чи догляд.',
  },
  aiRule:
    'Для дієтичних добавок і косметики: без обіцянок вилікувати, де доречно — порада проконсультуватися з лікарем.',
}
