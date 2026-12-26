// Lemika's pages: home, about, delivery and payment, returns, contacts, questions, offer and privacy policy, thank-you.
// Texts are the owner's own from the old site, set in blocks; no made-up reviews, numbers or certificates. The offer and
// the seller's details come from data/clients/lemika/source (not in git: a person's tax number and address). Pages are
// found by address and rewritten. Used by ./index.
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { readFileSync } from 'node:fs'
import type { Payload } from 'payload'

import { longDate } from '@/lib/dates'

import type { Filled } from './catalogue'
import type { Clips } from './clips'
import type { Brand } from './media'

type Block = { blockType: string } & Record<string, unknown>
export type Seller = Record<'seller' | 'code' | 'address' | 'phone' | 'email', string>

const header = (heading: string, text?: string): Block => ({
  blockType: 'pageHeader',
  heading,
  text: text ?? null,
  breadcrumbs: true,
})

/** «Переказ на рахунок» on «Доставка та оплата» (./runBank adds it to a filled shop too). */
export const BANK = {
  icon: 'check' as const,
  title: 'Переказом на рахунок',
  text: 'Реквізити покажемо одразу після оформлення.',
}

export const FAQ = {
  age: {
    question: 'З якого віку можна гратися?',
    answer:
      'Більшість іграшок — від 3 років: у них є дрібні деталі. Вік указано в описі товару. Маленькі діти граються поруч із дорослими.',
  },
  material: {
    question: 'З чого зроблені іграшки?',
    answer:
      'Із PLA — пластику на рослинній основі (сировина — кукурудзяний крохмаль). Друкуємо на 3D-принтері, тому на поверхні видно тонкі лінії: це не брак.',
  },
  care: {
    question: 'Як доглядати за іграшками?',
    answer:
      'Протирайте вологою серветкою або мийте у прохолодній воді. Без окропу, посудомийної машини й нагрівальних приладів.',
  },
  delivery: {
    question: 'Коли відправите замовлення?',
    answer:
      'Замовили до 15:00 — відправляємо того ж дня, пізніше — наступного робочого. Новою Поштою або Укрпоштою, вартість за тарифами перевізника.',
  },
  payment: {
    question: 'Як можна оплатити?',
    answer:
      'Карткою на сайті, переказом на рахунок або при отриманні: тоді наперед лише 100 ₴, решту — на пошті. Також приймаємо державні дитячі виплати — напишіть нам перед замовленням.',
  },
  returns: {
    question: 'Чи можна повернути іграшку?',
    answer:
      'Так, протягом 14 днів, якщо нею не гралися та збережено комплектацію. Якщо прийшов брак — надішліть фото, обміняємо або повернемо кошти.',
  },
}

export async function fillPages(
  payload: Payload,
  c: Filled,
  m: Brand,
  clips: Clips,
  source: string,
) {
  const context = { disableRevalidate: true }
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  const rich = (markdown: string) => convertMarkdownToLexical({ editorConfig, markdown })
  const text = (markdown: string): Block => ({
    blockType: 'content',
    columns: [{ size: 'full', richText: rich(markdown) }],
  })
  const seller = JSON.parse(readFileSync(`${source}/seller.json`, 'utf8')) as Seller

  const formData = {
    title: 'Контакти',
    submitButtonLabel: 'Надіслати',
    confirmationType: 'message',
    confirmationMessage: rich('Дякуємо! Відповімо найближчим часом.'),
    fields: [
      { blockType: 'text', name: 'name', label: 'Ім’я', width: 100, required: true },
      { blockType: 'text', name: 'phone', label: 'Телефон', width: 100, required: true },
      { blockType: 'textarea', name: 'message', label: 'Повідомлення', width: 100, required: true },
    ],
  } as never
  const forms = await payload.find({
    collection: 'forms',
    where: { title: { equals: 'Контакти' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const form = forms.docs[0]
    ? await payload.update({
        collection: 'forms',
        id: forms.docs[0].id,
        overrideAccess: true,
        data: formData,
      })
    : await payload.create({ collection: 'forms', overrideAccess: true, data: formData })

  const page = async (
    slug: string,
    title: string,
    layout: Block[],
    meta: { title: string; description: string; image?: number },
  ) => {
    const { docs } = await payload.find({
      collection: 'pages',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const data = {
      title,
      slug,
      layout,
      meta,
      hero: { type: 'none' },
      _status: 'published',
    } as never
    const common = { collection: 'pages', overrideAccess: true, context } as const
    if (docs[0]) await payload.update({ ...common, id: docs[0].id, data })
    else await payload.create({ ...common, data })
  }

  const statePayments = (button: { buttonLabel: string; buttonUrl: string }): Block => ({
    blockType: 'imageText',
    image: m.statePayments,
    imagePosition: 'right',
    imageWidth: 'small',
    ratio: '4/5',
    eyebrow: 'Державні виплати',
    heading: 'Оплачуйте іграшки *дитячими виплатами*',
    text: 'Приймаємо кошти програм «Пакунок малюка», «єЯсла», «Пакунок школяра» та виплату 7 000 ₴ до року.\n\nНапишіть нам перед замовленням: підкажемо, як оплатити саме вашою карткою.',
    ...button,
    background: 'none',
  })
  const trust: Block = {
    blockType: 'trustBar',
    items: [
      { icon: 'truck', title: 'Відправка того ж дня', text: 'Якщо замовили до 15:00' },
      { icon: 'leaf', title: 'Рослинна основа', text: 'Друкуємо з PLA-пластику' },
      { icon: 'tag', title: 'Оплата при отриманні', text: 'Наперед лише 100 ₴' },
      { icon: 'handHeart', title: 'Створено мамою', text: 'Кожну іграшку оцінюють дві доньки' },
    ],
  }

  // The shop's real reviews once there is one (run the fill again). Until then the demo shows where they will stand:
  // cards that say «Приклад» themselves, no invented buyers
  const { totalDocs: realReviews } = await payload.count({
    collection: 'reviews',
    where: { status: { equals: 'approved' } },
    overrideAccess: true,
  })
  const reviews: Block = {
    blockType: 'reviewsWall',
    eyebrow: 'Відгуки',
    heading: 'Що кажуть *мами*',
    background: 'none',
    ...(realReviews
      ? { source: 'shop', limit: 8 }
      : {
          source: 'manual',
          text: 'Маленькі кухарі, садівники й майстри та їхні мами. Поки що тут приклади: замінимо їх історіями покупців Lemika.',
          reviews: [
            [
              'ovochi-na-hryadtsi-3d-igrashka',
              'Зранку «садить» моркву, увечері збирає врожай на суп для всієї родини. Тато вже з’їв три тарілки.',
            ],
            [
              '3d-yaitse-dlia-dytiachoi-kukhni',
              'Яйце розбили разів сто, а воно щоразу ціле. Сніданки в нас тепер готує донька.',
            ],
            [
              'moya-persha-kuhnya',
              'Подарували на день народження. Розпакували — і до вечора в кімнаті працював ресторан.',
            ],
            [
              'sorter-kolorovi-hvyntyky',
              'Гвинтики добирає за кольором сам, ще й мене вчить. А я нарешті п’ю каву гарячою.',
            ],
            [
              'varenyky-ta-pelmeni',
              'Варимо вареники щодня. Головне правило — не забути посолити і пригостити ведмедя.',
            ],
          ].map(([productSlug, text]) => ({
            stars: 5,
            text,
            productSlug,
            detail: 'Приклад відгуку',
            author: 'Ім’я покупця',
          })),
        }),
  }

  await page(
    'home',
    'Головна',
    [
      {
        blockType: 'heroSlider',
        effect: 'fade',
        autoplay: 7,
        slides: [
          {
            image: m.heroBrand,
            mobileImage: m.heroBrandPhone,
            eyebrow: '3D-іграшки Lemika',
            heading: 'Маленька кухня для великої *гри*',
            text: 'Паста, овочі, бургери й соуси, які відкриваються, розбираються та «готуються» як справжні.',
            buttonLabel: 'До каталогу',
            buttonUrl: '/shop',
          },
          {
            image: m.heroSet,
            mobileImage: null,
            eyebrow: 'Готові набори',
            heading: 'Подарунок, з яким граються *одразу*',
            text: 'Усе для першої кухні в одному наборі. Колір коробки обираєте ви.',
            buttonLabel: 'Обрати набір',
            buttonUrl: '/catalog/hotovi-nabory',
          },
          {
            image: m.heroSorter,
            mobileImage: null,
            eyebrow: 'Сортери',
            heading: 'Закрутити, скласти, *вгадати* колір',
            text: 'Ігри для дрібної моторики, уваги й логіки. Без екранів.',
            buttonLabel: 'До сортерів',
            buttonUrl: '/catalog/sortery',
          },
          {
            image: m.heroPotion,
            mobileImage: null,
            eyebrow: 'Зараз дешевше',
            heading: 'Зварімо чарівне *зілля*?',
            text: 'Казанок, три пляшечки й посуд: 860 ₴ замість 1 360 ₴.',
            buttonLabel: 'Подивитися',
            buttonUrl: '/products/dytiachyi-nabir-charivne-zillia-dlia-sensornoyi-gry',
          },
        ],
      },
      {
        blockType: 'stories',
        heading: null,
        items: [
          ['Бургер', '3d-burger-konstruktor', 0, 'Збираємо бургер шар за шаром'],
          ['Грядка', 'ovochi-na-hryadtsi-3d-igrashka', 3, 'Морква росте прямо на кухні'],
          ['Яйце', '3d-yaitse-dlia-dytiachoi-kukhni', 0, 'Розбили яйце — і воно знову ціле'],
          ['Кукурудза', '3d-kukurudza-dlia-dytiachoi-kukhni', 4, 'Розкручується на кільця'],
          ['Вареники', 'varenyky-ta-pelmeni', 2, 'Варимо вареники в каструльці'],
          ['Сортер', 'sorter-kolorovi-hvyntyky', 2, 'Який гвинтик сюди пасує?'],
        ].map(([title, slug, n, caption]) => ({
          title,
          seconds: 6,
          media: c.photoOf(slug as string, n as number),
          cover: null,
          caption,
          products: [c.id(slug as string)],
        })),
      },
      trust,
      {
        blockType: 'categoryTiles',
        eyebrow: 'Каталог',
        heading: 'У що граємо *сьогодні*?',
        linkLabel: 'Усі іграшки',
        linkUrl: '/shop',
        layout: 'bento',
        background: 'none',
        tiles: [
          {
            title: 'Для дитячої кухні',
            category: c.catId.kitchen,
            text: 'Їжа, посуд і техніка',
            icon: 'apple',
            tint: '#e6f0ff',
          },
          {
            title: 'Набори',
            category: c.catId.sets,
            text: 'Подарунок одразу з грою',
            icon: 'gift',
            tint: '#ffe6ef',
          },
          {
            title: 'Сортери',
            category: c.catId.sorters,
            text: 'Кольори, форми, логіка',
            icon: 'brain',
            tint: '#fff3d6',
          },
          {
            title: 'Антистрес',
            category: c.catId.fun,
            text: 'Клікери та свято',
            icon: 'sparkles',
            tint: '#e9f5e1',
          },
        ],
      },
      {
        blockType: 'productList',
        eyebrow: 'Хіти продажів',
        heading: 'Обирають знову і *знову*',
        linkLabel: 'Дивитися всі',
        category: c.catId.hits,
        layout: 'slider',
        limit: 8,
        background: 'none',
      },
      {
        blockType: 'bundleTeaser',
        builder: 'kitchen',
        heading: null,
        buttonLabel: 'Зібрати набір',
      },
      {
        blockType: 'imageText',
        image: m.vika,
        imagePosition: 'left',
        imageWidth: 'small',
        ratio: '4/5',
        eyebrow: 'Про Lemika',
        heading: 'Створено мамою для дітей — і трішки *для мам*',
        text: 'Мене звати Віка, я мама двох дівчаток. Бачу, як вони люблять гратися в кухню, магазин і ресторан, — тому й почала створювати реалістичні 3D-іграшки.\n\nКожну нову ідею оцінюю як мама: чи було б це цікаво моїм дітям? А поки дитина захоплена грою, можна нарешті допити каву гарячою.',
        buttonLabel: 'Про мене',
        buttonUrl: '/about-us',
        background: 'secondary',
      },
      { blockType: 'forYou', background: 'none' },
      {
        blockType: 'quizTeaser',
        heading: 'Не знаєте, що подарувати?',
        text: 'Дайте відповідь на 3 питання — і ми підберемо іграшки саме для вашої дитини.',
        buttonLabel: 'Підібрати іграшку',
      },
      statePayments({ buttonLabel: 'Доставка та оплата', buttonUrl: '/delivery-and-payment' }),
      reviews,
      {
        blockType: 'shortVideos',
        eyebrow: 'Відео',
        heading: 'Іграшки *в дії*',
        text: 'Розбираємо, саджаємо, закручуємо. Іграшку з кадру можна одразу покласти в кошик.',
        format: 'vertical',
        items: clips,
        background: 'none',
      },
      {
        blockType: 'faq',
        layout: 'split',
        openFirst: true,
        eyebrow: 'Питання',
        heading: 'Часті *запитання*',
        text: 'Не знайшли відповідь? Напишіть нам у Telegram чи Instagram.',
        buttonLabel: 'Контакти',
        buttonUrl: '/contact',
        background: 'card',
        questions: [FAQ.age, FAQ.material, FAQ.care, FAQ.delivery, FAQ.payment],
      },
    ],
    {
      title: '3D-іграшки для дитячої кухні та розвитку',
      image: m.share,
      description:
        'Lemika — реалістичні 3D-іграшки: продукти для дитячої кухні, набори, сортери й антистреси. Створено мамою двох дівчаток. Доставка по Україні.',
    },
  )

  await page(
    'about-us',
    'Про мене',
    [
      header('Про мене', 'Lemika — іграшки, створені мамою для дітей.'),
      {
        blockType: 'imageText',
        image: m.vika,
        imagePosition: 'left',
        imageWidth: 'small',
        ratio: '4/5',
        eyebrow: 'Віка Левченко, засновниця',
        heading: 'Мене надихнули мої *донечки*',
        text: 'Мене звати Віка Левченко. Я мама двох чудових дівчаток, і саме вони надихнули мене на створення дитячих іграшок.\n\nЯ бачу, як мої діти люблять гратися в кухню, магазин, ресторан, готувати улюблені страви та вигадувати власні історії. Тому я почала створювати реалістичні 3D-іграшки, які роблять такі ігри ще цікавішими.',
        buttonLabel: 'До каталогу',
        buttonUrl: '/shop',
        background: 'none',
      },
      {
        blockType: 'imageText',
        image: m.girls,
        imagePosition: 'right',
        imageWidth: 'medium',
        ratio: '1',
        eyebrow: 'Навіщо це все',
        heading: 'Щоб мама встигла *допити каву*',
        text: 'Кожній із нас іноді хочеться хоча б 10–20 хвилин тиші, поки дитина захоплена грою. Тому я створюю іграшки, які не просто розважають: вони розвивають фантазію, дрібну моторику й мовлення.\n\nКожну нову ідею насамперед оцінюю як мама: чи було б це цікаво моїм дітям? Якщо «так» — іграшка з’являється в Lemika.',
        background: 'secondary',
      },
      trust,
      {
        blockType: 'postsList',
        eyebrow: 'Блог',
        heading: 'Почитати',
        linkLabel: 'Усі статті',
        limit: 2,
        layout: 'grid',
        background: 'none',
      },
    ],
    {
      title: 'Про мене: хто створює Lemika',
      description:
        'Lemika створила Віка Левченко, мама двох дівчаток: реалістичні 3D-іграшки для сюжетних ігор.',
    },
  )

  await page(
    'delivery-and-payment',
    'Доставка та оплата',
    [
      header('Доставка та оплата', 'Коли відправимо, скільки коштує й як заплатити.'),
      {
        blockType: 'imageFeatures',
        eyebrow: 'Доставка',
        heading: 'Нова Пошта та Укрпошта',
        text: 'Вартість — за тарифами перевізника, оплачуєте при отриманні.',
        image: m.heroSet,
        imagePosition: 'right',
        visual: 'delivery',
        features: [
          {
            icon: 'truck',
            title: 'До 15:00 — того ж дня',
            text: 'Пізніші замовлення відправляємо наступного робочого дня.',
          },
          {
            icon: 'bag',
            title: 'На відділення чи поштомат',
            text: 'Нова Пошта або відділення Укрпошти.',
          },
          { icon: 'home', title: 'Кур’єром до дверей', text: 'Новою Поштою.' },
        ],
      },
      {
        blockType: 'imageFeatures',
        eyebrow: 'Оплата',
        heading: 'Як оплатити',
        text: null,
        image: m.heroSet,
        imagePosition: 'left',
        visual: 'payment',
        features: [
          { icon: 'check', title: 'Карткою на сайті', text: 'Безпечно через WayForPay.' },
          BANK,
          {
            icon: 'tag',
            title: 'При отриманні',
            text: 'Передоплата 100 ₴, решта готівкою або карткою на пошті.',
          },
          { icon: 'star', title: 'Частинами від monobank', text: 'До 6 платежів.' },
        ],
      },
      statePayments({ buttonLabel: 'Написати нам', buttonUrl: '/contact' }),
      {
        blockType: 'faq',
        layout: 'split',
        eyebrow: 'Питання',
        heading: 'Питання про доставку',
        text: 'Не знайшли відповідь? Напишіть нам.',
        buttonLabel: 'Контакти',
        buttonUrl: '/contact',
        background: 'card',
        questions: [FAQ.delivery, FAQ.payment, FAQ.returns],
      },
    ],
    {
      title: 'Доставка та оплата',
      description:
        'Відправляємо Новою Поштою та Укрпоштою, до 15:00 — того ж дня. Оплата карткою або при отриманні з передоплатою 100 ₴.',
    },
  )

  await page(
    'return-policy',
    'Обмін та повернення',
    [
      header('Обмін та повернення'),
      text(
        [
          'Повернення та обмін товару здійснюються відповідно до чинного законодавства України.',
          '## Товар належної якості',
          'Ви можете обміняти або повернути товар протягом **14 днів** з моменту отримання, якщо він не використовувався, збережено його товарний вигляд, комплектацію та споживчі властивості. Доставку в цьому разі сплачує покупець.',
          '## Дефект або помилка в комплектації',
          'Якщо іграшка прийшла з виробничим дефектом, пошкодженням або без деталі, напишіть нам і надішліть фото чи відео. Запропонуємо обмін, заміну деталі або повернення коштів. Витрати на доставку беремо на себе.',
          '## Що не є браком',
          'Незначні лінії та особливості поверхні характерні для 3D-друку. Відтінок може дещо відрізнятися від фото через партію матеріалу та налаштування екрана.',
          '## Як оформити',
          'Напишіть або зателефонуйте нам: [контакти](/contact). Підкажемо подальші дії.',
        ].join('\n\n'),
      ),
    ],
    {
      title: 'Обмін та повернення',
      description:
        'Як обміняти або повернути іграшку Lemika: 14 днів, що робити з браком і хто платить за доставку.',
    },
  )

  await page(
    'contact',
    'Контакти',
    [
      header('Контакти', 'Допоможемо обрати іграшку, розкажемо про доставку й оплату.'),
      {
        blockType: 'contact',
        image: m.girls,
        visual: 'chat',
        formHeading: 'Напишіть нам',
        form: form.id,
      },
    ],
    {
      title: 'Контакти',
      description: 'Зв’яжіться з Lemika: телефон, Telegram, Instagram або форма на сайті.',
    },
  )
  // The old site's address, so its place in search is kept; the discounted products come by themselves
  await page(
    'categories',
    'Категорії',
    [
      {
        blockType: 'pageHeader',
        heading: 'Усі категорії',
        text: 'Кухня, набори, сортери й антистреси: оберіть, у що гратимемо.',
        breadcrumbs: true,
      },
      { blockType: 'categoryIndex', perPage: 12 },
    ],
    {
      title: 'Категорії 3D-іграшок',
      description:
        'Усі категорії Lemika: іграшкова їжа для дитячої кухні, готові набори, сортери, антистреси й декор.',
    },
  )

  await page(
    'aktsiyi',
    'Акції та знижки',
    [
      header(
        'Акції та знижки',
        '3D-іграшки Lemika за нижчою ціною: готові товари зі знижкою й набір, який здешевлюєте самі.',
      ),
      { blockType: 'saleProducts', background: 'none' },
      {
        blockType: 'bundleTeaser',
        builder: 'kitchen',
        heading: null,
        buttonLabel: 'Зібрати набір',
      },
      {
        blockType: 'productList',
        eyebrow: 'Подарунки',
        heading: 'Готові *набори*',
        linkLabel: 'Усі набори',
        category: c.catId.sets,
        layout: 'slider',
        limit: 8,
        background: 'none',
      },
      {
        blockType: 'faq',
        layout: 'split',
        openFirst: true,
        eyebrow: 'Умови',
        heading: 'Як діють *знижки*',
        text: 'Не впевнені, що обрати? Напишіть нам — порадимо.',
        buttonLabel: 'Контакти',
        buttonUrl: '/contact',
        background: 'card',
        questions: [
          {
            question: 'Як отримати знижку на свій набір?',
            answer:
              'Відкрийте «Збери набір» і додайте іграшки: 3 — знижка 3%, 5 — 5%, 7 для кухні — 8%. Сума перерахується одразу.',
          },
          {
            question: 'Чи треба вводити промокод?',
            answer:
              'Ні. Ціни зі знижкою вже вказані на товарах, а знижка на набір застосовується в кошику сама.',
          },
          FAQ.delivery,
          FAQ.payment,
        ],
      },
    ],
    {
      title: 'Акції та знижки на 3D-іграшки для дітей',
      description:
        'Іграшки Lemika зі знижкою: продукти для дитячої кухні, сенсорні й готові набори. Зберіть свій набір і заощадьте до 8%. Доставка по Україні.',
    },
  )
  await page(
    'faqs',
    'Питання та відповіді',
    [
      header('Питання та відповіді'),
      {
        blockType: 'faq',
        layout: 'stacked',
        openFirst: true,
        background: 'none',
        questions: Object.values(FAQ),
      },
    ],
    {
      title: 'Питання та відповіді',
      description: 'Вік, матеріал, догляд, доставка, оплата й повернення іграшок Lemika.',
    },
  )
  await page(
    'thank-you',
    'Дякуємо за замовлення',
    [
      {
        blockType: 'productList',
        heading: 'Вам також сподобається',
        linkLabel: 'Дивитися всі',
        category: c.catId.hits,
        layout: 'slider',
        limit: 8,
        background: 'none',
      },
    ],
    { title: 'Дякуємо', description: 'Замовлення прийнято.' },
  )

  // The owner's offer as it was: «1. Назва» lines are its headings
  const offer = readFileSync(`${source}/offer.txt`, 'utf8')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (/^\d+\.\s+\S/.test(l) && l.length < 70 ? `## ${l}` : l.replace(/^61\./, '6.1.')))
    // «1.1.» at a line's start would become a numbered list
    .map((l) => l.replace(/^(\d+)\.(\d)/, '$1\\.$2'))
    .join('\n\n')
    .replace(/Івано-Франків(ськ|ський р-н, місто)\n\n/g, (s) => s.trim() + ' ')
  await page('terms-and-conditions', 'Публічна оферта', [header('Публічна оферта'), text(offer)], {
    title: 'Публічна оферта',
    description: 'Умови купівлі товарів в інтернет-магазині Lemika.',
  })
  const values: Record<string, string> = { ...seller, date: longDate(new Date().toISOString()) }
  const privacy = readFileSync('docs/legal/privacy-policy.md', 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/^<!--[\s\S]*?-->\n/, '')
    .replace(/\{\{(\w+)\}\}/g, (all, k: string) => values[k] ?? all)
  await page(
    'privacy-policy',
    'Політика конфіденційності',
    [header('Політика конфіденційності'), text(privacy)],
    {
      title: 'Політика конфіденційності',
      description: 'Які дані збирає Lemika, навіщо та як ви можете ними керувати.',
    },
  )
  return { seller }
}
