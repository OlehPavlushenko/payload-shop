// Lemika's settings: header and footer, theme, checkout (prepayment 100 ₴, before 15:00 the same day), promo codes, the
// wheel, the set builder, the quiz, filters, search, cookies, store access (hidden from search engines until the owner
// opens it), the article and 301 from the old pages. Discounts are a proposal for the owner to confirm. Used by ./index.
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { readFileSync } from 'node:fs'
import type { GlobalSlug, Payload } from 'payload'

import { addRedirect } from '@/lib/migration/existing.server'

import type { Filled } from './catalogue'
import type { Brand } from './media'
import type { Seller } from './pages'

const link = (label: string, url: string) => ({ link: { type: 'custom', label, url } })
const menu = (label: string, url: string, children: [string, string][] = []) => ({
  ...link(label, url),
  autoChildren: false,
  menuStyle: 'list',
  children: children.map(([l, u]) => link(l, u)),
  promo: [],
})

export async function fillSettings(payload: Payload, c: Filled, m: Brand, seller: Seller) {
  const context = { disableRevalidate: true, skipHooks: true }
  const put = (slug: GlobalSlug, data: unknown) =>
    payload.updateGlobal({ slug, overrideAccess: true, context, data: data as never })
  const ids = (...slugs: string[]) => slugs.map(c.id)

  await put('header', {
    logo: m.logo,
    favicon: m.favicon,
    navItems: [
      menu('Дитяча кухня', '/catalog/dytiacha-kukhnia'),
      menu('Набори', '/catalog/hotovi-nabory'),
      menu('Сортери', '/catalog/sortery'),
      menu('Антистрес і декор', '/catalog/antystres-dekor'),
      menu('Збери набір', '/bundle'),
      menu('Акції', '/aktsiyi'),
      menu('Сертифікат', '/gift-card'),
      menu('Про мене', '/about-us', [
        ['Про мене', '/about-us'],
        ['Доставка та оплата', '/delivery-and-payment'],
        ['Блог', '/blog'],
        ['Контакти', '/contact'],
      ]),
    ],
    announcements: [
      { text: 'Замовлення до **15:00** відправляємо того ж дня', url: '/delivery-and-payment' },
      { text: 'Приймаємо **державні дитячі виплати**', url: '/delivery-and-payment' },
      { text: 'Збери свій набір і заощадь до **11%**', url: '/bundle/kitchen' },
    ],
    marquee: [],
  })
  await put('footer', {
    newsletter: {
      heading: 'Нові іграшки та акції',
      text: 'Підпишіться — напишемо, коли з’явиться щось новеньке. Без спаму.',
    },
    about:
      'Lemika — 3D-іграшки, створені мамою двох дівчаток: для сюжетних ігор, маленьких пальчиків і великої фантазії.',
    columns: [
      {
        heading: 'Каталог',
        links: [
          link('Усі іграшки', '/shop'),
          link('Для дитячої кухні', '/catalog/dytiacha-kukhnia'),
          link('Готові набори', '/catalog/hotovi-nabory'),
          link('Сортери', '/catalog/sortery'),
          link('Хіти продажів', '/catalog/hity-prodazhiv'),
          link('Акції та знижки', '/aktsiyi'),
          link('Подарункові сертифікати', '/gift-card'),
        ],
      },
      {
        heading: 'Про магазин',
        links: [
          link('Про мене', '/about-us'),
          link('Блог', '/blog'),
          link('Контакти', '/contact'),
          link('Питання та відповіді', '/faqs'),
        ],
      },
      {
        heading: 'Покупцям',
        links: [
          link('Доставка та оплата', '/delivery-and-payment'),
          link('Обмін та повернення', '/return-policy'),
          link('Публічна оферта', '/terms-and-conditions'),
          link('Політика конфіденційності', '/privacy-policy'),
        ],
      },
    ],
    contacts: { address: 'Україна, Івано-Франківськ', phone: seller.phone, email: seller.email },
    socials: [
      { platform: 'instagram', url: 'https://www.instagram.com/lemika.ua' },
      { platform: 'telegram', url: 'https://t.me/Levorganicua' },
      // The old site linked this listing; the shop's own Etsy address is to be asked from the owner
      {
        platform: 'etsy',
        url: 'https://www.etsy.com/listing/4582996955/kids-pretend-play-food-set-fidget-veggie',
      },
    ],
    contactButton: {
      enabled: true,
      label: 'Напишіть нам',
      channels: ['telegram', 'instagram', 'phone'],
      chat: {
        enabled: true,
        replyTime: 'годину',
        greeting: 'Вітаємо! Напишіть, скільки років дитині й що вона любить, — підкажемо іграшку.',
        hoursFrom: 9,
        hoursTo: 19,
        days: ['1', '2', '3', '4', '5'],
        ai: false,
      },
    },
  })
  await put('site-theme', { preset: 'lemika', buttons: 'pill' })
  await put('checkout-settings', {
    carriers: ['np', 'ukrposhta'],
    freeShippingFrom: 0,
    quickCities: 'Київ, Львів, Дніпро, Одеса, Івано-Франківськ',
    delivery: { cutoff: '15:00', transitDays: 2, workDays: ['1', '2', '3', '4', '5'] },
    notice: 'Магазин ще налаштовується: замовлення тестові, оплата не списується.',
    termsLink: '/terms-and-conditions',
    payments: ['card', 'bank', 'cod'],
    codGuard: { prepay: 100, prepayFor: 'all', maxAmount: null, refusals: 2 },
    installments: { enabled: true, maxMonths: 6, minSum: 500 },
    fiscal: { cardAuto: false, codByCarrier: true },
    volumeDefault: { enabled: false, tiers: [] },
    together: { percent: 5 },
    bonuses: { enabled: true, percent: 3, maxShare: 10 },
    giftCards: { enabled: true, amounts: '500, 1000, 2000', min: 200, max: 10000, months: 12 },
    course: {
      pieces: true,
      guarantee: 'Обмін і повернення протягом 14 днів',
      guaranteeLink: '/return-policy',
    },
    variantDisplay: { swatch: 'colour', cardButton: 'quick', cardSwatches: 'hide', byType: [] },
    newDays: 0,
    recommendations: {
      cartUpsell: ids(
        'ketchup-3d-igrashka',
        'olivkova-oliia-3d-igrashka',
        '3d-yaitse-dlia-dytiachoi-kukhni',
        'makaron-kliker-antystres',
        'kuryacha-nizhka-3d-igrashka',
      ),
      checkoutAddons: true,
      addonMaxPrice: 350,
    },
    sms: { enabled: false },
    reorder: { enabled: false },
    reviewAsk: { enabled: true, afterDays: 10 },
  })

  const once = { eligibility: 'all', perCustomerLimit: 1, oncePerCustomer: true }
  const codes = [
    { code: 'QUIZ5', title: 'Підбір іграшки: −5%', type: 'percentage', percent: 5 },
    {
      code: 'PRIVIT5',
      title: 'За підписку: −5% на перше замовлення',
      type: 'percentage',
      percent: 5,
    },
    { code: 'LEVA5', title: 'Колесо: −5%', type: 'percentage', percent: 5 },
    { code: 'LEVA10', title: 'Колесо: −10%', type: 'percentage', percent: 10 },
    {
      code: 'LEVA100',
      title: 'Колесо: −100 ₴ від 1 000 ₴',
      type: 'fixed',
      amount: 10000,
      minSubtotal: 100000,
    },
  ]
  for (const d of codes) {
    const { totalDocs } = await payload.count({
      collection: 'discounts',
      where: { code: { equals: d.code } },
      overrideAccess: true,
    })
    if (totalDocs) continue
    await payload.create({
      collection: 'discounts',
      overrideAccess: true,
      context,
      data: {
        ...once,
        ...d,
        template: 'order',
        active: true,
        trigger: 'code',
        appliesTo: 'order',
        combinesWith: { product: true, order: false, shipping: true },
      } as never,
    })
  }
  const miss = { empty: true, color: '#ffffff', textColor: '#74594e', weight: 10 }
  await put('promo', {
    popup: {
      enabled: false,
      eyebrow: 'Для нових покупців',
      heading: '−5% на перше замовлення',
      text: 'Підпишіться на новинки Lemika — код одразу застосуємо до кошика.',
      placeholder: 'Ваш email',
      buttonLabel: 'Отримати −5%',
      discountCode: 'PRIVIT5',
      note: 'Без спаму. Відписатися можна будь-коли.',
      successText: '**Дякуємо!** Код уже в кошику.',
      alreadyText: 'Ви вже підписані — код застосували до кошика.',
      productsHeading: 'Хіти продажів',
      products: ids('3d-burger-konstruktor', 'kolorovi-makarony', 'ovochi-na-hryadtsi-3d-igrashka'),
      triggers: { delay: 8, scroll: 35, days: 7, exitIntent: true },
    },
    wheel: {
      enabled: true,
      launcher: true,
      eyebrow: 'Для нових покупців',
      heading: 'Крутіть колесо й ловіть знижку',
      text: 'Залиште email, крутніть колесо й заберіть приз. Код одразу застосуємо до кошика.',
      buttonLabel: 'Крутити колесо',
      note: 'Один приз на email. Підписуючись, ви погоджуєтесь отримувати наші листи — відписатися можна будь-коли.',
      missText: 'Цього разу без призу. Спробуйте наступного разу.',
      triggers: { delay: 12, scroll: 45, days: 7, exitIntent: true },
      segments: [
        {
          label: '−5%',
          code: 'LEVA5',
          weight: 30,
          empty: false,
          color: '#2f69c8',
          textColor: '#ffffff',
        },
        { label: 'Майже!', code: 'MISS1', ...miss },
        {
          label: '−10%',
          code: 'LEVA10',
          weight: 10,
          empty: false,
          color: '#c72c66',
          textColor: '#ffffff',
        },
        { label: 'Ой, мимо', code: 'MISS2', ...miss },
        {
          label: '−100 ₴',
          code: 'LEVA100',
          weight: 10,
          empty: false,
          color: '#ffd36b',
          textColor: '#4a2b20',
        },
        { label: 'Не зараз', code: 'MISS3', ...miss },
      ],
    },
    // Real purchases only: nothing to show until there are orders
    socialProof: { enabled: true, minWeek: 3, minCity: 2 },
  })

  await put('bundles', {
    builders: [
      {
        title: 'Збери свою кухню',
        slug: 'kitchen',
        enabled: true,
        short: 'Кухня',
        text: 'Оберіть від 3 іграшок для дитячої кухні: що більше в наборі, то більша знижка.',
        category: c.catId.kitchen,
        slots: 7,
        tiers: [
          { count: 3, percent: 3 },
          { count: 5, percent: 7 },
          { count: 7, percent: 11 },
        ],
        products: [],
        topGift: [],
        presets: [
          {
            title: 'Сніданок',
            products: ids(
              '3d-yaitse-dlia-dytiachoi-kukhni',
              'igrashkova-skovoridka',
              'igrashkovyi-toster-z-tostamy',
              'moloko-ta-chashka',
            ),
          },
          {
            title: 'Кафе швидкої їжі',
            products: ids(
              '3d-burger-konstruktor',
              'igrashkova-kartoplia-fri',
              'kola-zi-stakanchykom',
              'ketchup-3d-igrashka',
              'kuryacha-nizhka-3d-igrashka',
            ),
          },
          {
            title: 'Італійська вечеря',
            products: ids(
              'pasta-rotini-synia-dlya-dytyachoyi-kuhni',
              'olivkova-oliia-3d-igrashka',
              'igrashkova-pitsa-v-korobtsi',
              'igrovi-pomidory-v-koshyku-dlya-dytyachoyi-kuhni',
              'ovochi-na-hryadtsi-3d-igrashka',
            ),
          },
        ],
      },
      {
        title: 'Збери свій город',
        slug: 'garden',
        enabled: true,
        short: 'Город',
        text: 'Морква, помідори, кукурудза та фрукти: зібрати врожай, помити й відкрити власну крамничку.',
        slots: 5,
        tiers: [
          { count: 3, percent: 3 },
          { count: 5, percent: 7 },
        ],
        products: ids(
          'ovochi-na-hryadtsi-3d-igrashka',
          'morkvyana-hryadka-3d-igrashka',
          'igrovi-pomidory-v-koshyku-dlya-dytyachoyi-kuhni',
          '3d-kukurudza-dlia-dytiachoi-kukhni',
          'igrashkovyi-pomidor-3d-dlia-dytiachoi-kukhni',
          'igrashkova-mandarynka-z-dolkamy',
          'banana-3d',
          'yabluko-v-shokoladi-3d',
        ),
        topGift: [],
        presets: [],
      },
      {
        title: 'Відкрий своє кафе',
        slug: 'cafe',
        enabled: true,
        short: 'Кафе',
        text: 'Кава, тости, піца й бургери: приймаємо замовлення та пригощаємо всю родину.',
        slots: 5,
        tiers: [
          { count: 3, percent: 3 },
          { count: 5, percent: 7 },
        ],
        products: ids(
          'dytyacha-kavomashyna-z-chashkamy',
          'igrashkova-pitsa-v-korobtsi',
          '3d-harbuzovyi-pyrih',
          '3d-burger-konstruktor',
          'igrashkovyi-toster-z-tostamy',
          '3d-chashka-relax-z-shokoladom',
          'moloko-ta-chashka',
          'kola-zi-stakanchykom',
          'igrashkova-kartoplia-fri',
          'kuryacha-nizhka-3d-igrashka',
          'ketchup-3d-igrashka',
        ),
        topGift: [],
        presets: [],
      },
      {
        title: 'Ігри для пальчиків',
        slug: 'sorters',
        enabled: true,
        short: 'Пальчики',
        text: 'Сортери й антистреси: закручувати, нанизувати, клацати. Гра для рук удома й у дорозі.',
        slots: 5,
        tiers: [
          { count: 3, percent: 3 },
          { count: 5, percent: 7 },
        ],
        products: ids(
          'sorter-kolorovi-hvyntyky',
          'rozvyvalna-igrashka-derevo-z-kulkamy',
          '3d-morozivo-spiral',
          'rozvyvalna-igrashka-sorter-z-gvyntamy-formy-ta-kolory',
          'yabluko-sorter-3d',
          'sensorna-igrashka-kolorovi-plastivtsi',
          'rozvyvalna-3d-igrashka-avokado',
          'kliker-yalynka-z-kotykom',
          'charivna-palychka-vosmynizhka',
          'makaron-kliker-antystres',
        ),
        topGift: [],
        presets: [],
      },
    ],
    gift: { enabled: true, card: true, wraps: [] },
  })
  await put('quiz', {
    enabled: true,
    title: 'Підберемо іграшку за 30 секунд',
    results: 4,
    intro: 'Три питання — і покажемо іграшки, які підійдуть саме вашій дитині.',
    questions: [
      {
        question: 'Що дитина любить найбільше?',
        kind: 'need',
        answers: [
          { label: 'Готувати й пригощати', purposes: ['story'] },
          { label: 'Складати й сортувати', purposes: ['colors', 'logic'] },
          { label: 'Крутити щось у руках', purposes: ['calm', 'motor'] },
          { label: 'Усе потроху', purposes: ['motor'] },
        ],
      },
      {
        question: 'Що шукаєте?',
        kind: 'form',
        answers: [
          { label: 'Великий подарунок', forms: ['set'] },
          { label: 'Щось до дитячої кухні', forms: ['food', 'dishes'] },
          { label: 'Розвивальну гру', forms: ['sorter'] },
          { label: 'Маленьку приємність', forms: ['fidget', 'food'] },
        ],
      },
      {
        question: 'Який бюджет?',
        kind: 'budget',
        answers: [
          { label: 'До 400 ₴', maxPrice: 400 },
          { label: 'До 1 000 ₴', maxPrice: 1000 },
          { label: 'Не обмежую себе' },
        ],
      },
    ],
    promoCode: 'QUIZ5',
    promoText: 'Залиште email — і отримайте −5% на перше замовлення',
    ai: { enabled: false },
  })
  const group = (source: string, display: string, extra = {}) => ({
    source,
    display,
    initial: 8,
    collapsed: false,
    quick: false,
    enabled: true,
    ...extra,
  })
  await put('catalog-filters', {
    layout: 'sidebar',
    zero: 'hide',
    groups: [
      group('sale', 'toggle', { quick: true }),
      group('price', 'slider', { quick: true }),
      group('form', 'checkbox', { quick: true }),
      // The sets' choice (the boxes sold alone have the colour in their names)
      group('variant', 'swatches', {
        variantType: 'колір-коробки',
        label: 'Колір коробки в наборі',
      }),
      group('purpose', 'tiles', { quick: true }),
      group('features', 'chips'),
      group('rating', 'stars', { collapsed: true }),
    ],
  })
  await put('search-panel', {
    terms: ['Паста', 'Бургер', 'Сортер', 'Набір', 'Антистрес'].map((term) => ({ term })),
    quickLinks: [
      { label: 'Хіти продажів', url: '/catalog/hity-prodazhiv' },
      { label: 'Готові набори', url: '/catalog/hotovi-nabory' },
      { label: 'Доставка та оплата', url: '/delivery-and-payment' },
    ],
    productsHeading: 'Часто купують',
    productsLimit: 6,
    productsCategory: c.catId.hits,
    categoriesHeading: 'Категорії',
    categories: [c.catId.kitchen, c.catId.sets, c.catId.sorters, c.catId.fun],
  })
  await put('cookie-banner', {
    enabled: true,
    heading: 'Ми використовуємо cookie',
    text: 'Cookie допомагають магазину працювати й показувати те, що вам цікаво. Ви обираєте, які з них дозволити.',
  })
  await put('store-access', {
    closed: false,
    hideFromSearch: true,
    heading: 'Скоро відкриття',
    text: 'Готуємо новий магазин іграшок Lemika. Залиште e-mail — напишемо в день відкриття.',
  })

  // The article, with the old text's typing slips corrected
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  const slug = '3d-igrashki-suchasnij-svit-ditinstva-rozvitku-ta-fantaziyi'
  const post = {
    title: '3D-іграшки: сучасний світ дитинства, розвитку та фантазії',
    slug,
    heroImage: m.blog,
    excerpt:
      'Що таке 3D-іграшки, з чого ми їх друкуємо, як вони допомагають розвитку й як за ними доглядати.',
    content: convertMarkdownToLexical({
      editorConfig,
      markdown: readFileSync('clients/lemika/fill/article.md', 'utf8').replace(/\r\n/g, '\n'),
    }),
    meta: {
      title: '3D-іграшки для дітей: матеріал, користь, вік і догляд',
      description:
        'З чого зроблені 3D-іграшки Lemika, що вони розвивають, з якого віку підходять і як за ними доглядати.',
      image: m.blog,
    },
    authorName: 'Віка Левченко',
    publishedAt: '2026-12-10T09:00:00.000Z',
    tags: ['Розвиток'],
    _status: 'published',
  } as never
  const posts = await payload.find({
    collection: 'posts',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const common = { collection: 'posts', overrideAccess: true, context } as const
  if (posts.docs[0]) await payload.update({ ...common, id: posts.docs[0].id, data: post })
  else await payload.create({ ...common, data: post })

  const OLD: Record<string, string> = {
    '/dostavka-ta-oplata': '/delivery-and-payment',
    '/publichnyi-dohovir': '/terms-and-conditions',
    '/return-and-refund-policy': '/return-policy',
    '/hiti-prodazhiv': '/catalog/hity-prodazhiv',
    '/pro-mene': '/about-us',
  }
  // «Акції» is a page at its old address now: a redirect left from an earlier fill would hide it
  await payload.delete({
    collection: 'redirects',
    where: { from: { equals: '/aktsiyi' } },
    overrideAccess: true,
  })
  for (const [from, url] of Object.entries(OLD)) await addRedirect(payload, from, { url })
}
