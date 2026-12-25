// Lemika (3D-printed children's toys, moved from Weblium lemika.com.ua 2026-12-25): which features are on, its theme
// preset, its words in the shared code and its filter groups. The data is filled by ./fill (docs/FEATURES.md «Клієнт
// Lemika»). See it: pnpm client:preview lemika.
import type { ClientConfig } from '../../src/features/catalog'

const config: ClientConfig = {
  name: 'Lemika',
  features: {
    quiz: true,
    quizAi: true,
    chat: true,
    feeds: true,
    merchant: true,
    ads: true,
    migration: true,
    popups: true,
    bundles: true,
    reviews: true,
    recovery: true,
    // Toys aren't bought every month
    subscriptions: false,
    abTests: true,
  },
  theme: 'lemika',
  words: {
    brand: 'Lemika',
    catalogue:
      'Каталог 3D-іграшок Lemika: іграшкові продукти для дитячої кухні, готові набори, сортери й антистреси з доставкою по Україні.',
    blog: 'Про ігри, розвиток дітей і те, як народжуються іграшки Lemika.',
    bundle: 'Зберіть свій набір іграшок для дитячої кухні: що більше іграшок, то більша знижка.',
    dispatch: 'До 15:00 — відправимо сьогодні',
    carriers: 'Нова Пошта, Укрпошта',
    trust: {
      title: 'Пластик на рослинній основі',
      text: 'Друкуємо з PLA',
      link: { href: '/about-us', label: 'про нас' },
    },
    productNote:
      'Незначні лінії на поверхні — особливість 3D-друку, а не брак. Відтінок може трохи відрізнятися від фото. Іграшки не призначені для справжньої їжі.',
    consultant: 'Підкажемо іграшку за віком і захопленнями',
    checkoutTrust: 'Іграшки власного виробництва',
    installmentBanks: ['mono'],
    usage: 'Як гратися',
    chat: {
      name: 'Віка',
      channel: 'Instagram',
      question: 'Добрий день! Що подарувати дівчинці на 4 роки?',
      answer: 'Вітаю! Якщо любить гратися в кухню, раджу набір із пастою й овочами 💛',
    },
    chooseFaq: {
      question: 'Яку іграшку обрати?',
      answer: 'Напишіть нам, скільки років дитині й у що вона любить гратися, — підкажемо.',
    },
    aiRule:
      'Іграшки для дітей: не вигадуй вік, сертифікати й розміри, не обіцяй розвитку, якого немає в даних.',
  },
  filters: {
    form: {
      label: 'Тип іграшки',
      options: [
        { value: 'set', label: 'Готовий набір' },
        { value: 'food', label: 'Іграшкова їжа' },
        { value: 'dishes', label: 'Посуд і техніка' },
        { value: 'sorter', label: 'Сортер' },
        { value: 'fidget', label: 'Антистрес' },
        { value: 'decor', label: 'Декор і свято' },
      ],
    },
    purpose: {
      label: 'Що розвиває',
      options: [
        { value: 'motor', label: 'Дрібна моторика' },
        { value: 'story', label: 'Сюжетна гра' },
        { value: 'colors', label: 'Кольори й форми' },
        { value: 'logic', label: 'Логіка й увага' },
        { value: 'calm', label: 'Спокій і антистрес' },
      ],
    },
    features: {
      label: 'Особливості',
      options: [
        { value: 'opens', label: 'Розбирається' },
        { value: 'moves', label: 'Рухомі деталі' },
        { value: 'gift', label: 'На подарунок' },
        { value: 'newyear', label: 'До Нового року' },
        // What a ready set has inside
        { value: 'inTomato', label: 'З помідорами' },
        { value: 'inGarden', label: 'З грядкою' },
        { value: 'inOil', label: 'З олією' },
        { value: 'inSauce', label: 'З кетчупом чи майонезом' },
      ],
    },
  },
}

export default config
