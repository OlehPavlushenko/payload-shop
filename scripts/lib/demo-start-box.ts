// Demo Start Box landing (`pnpm seed:demo`, re-runnable): the «Заявка на партнерство CHOICE» form (Telegram alert
// via lib/formNotify.server), two more sets beside «Start Box Beauty Complex» (Healthy Slim, Multi Brand — demo
// prices, photos from the media library), and the start-box category's own layout: offer hero (−30%) → 3 steps →
// buyer ↔ partner → the sets (catalog grid) → what a partner gets → invite a friend → sign-up form; plus its
// honest FAQ. Facts from docs/start-box.md: every number is a block field, editable in the admin. Uses the
// Payload Local API.
import type { Payload } from 'payload'

const FORM_TITLE = 'Заявка на партнерство CHOICE'

const lexical = (paragraphs: string[]) => ({
  root: {
    type: 'root',
    format: '' as const,
    indent: 0,
    version: 1,
    direction: 'ltr' as const,
    children: paragraphs.map((text) => ({
      type: 'paragraph',
      format: '' as const,
      indent: 0,
      version: 1,
      direction: 'ltr' as const,
      textFormat: 0,
      children: [
        { type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 },
      ],
    })),
  },
})

async function mediaId(payload: Payload, filename: string): Promise<number | null> {
  const r = await payload.find({
    collection: 'media',
    where: { filename: { equals: filename } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return (r.docs[0]?.id as number | undefined) ?? null
}

async function upsertForm(payload: Payload): Promise<number> {
  const data = {
    title: FORM_TITLE,
    submitButtonLabel: 'Надіслати заявку',
    confirmationType: 'message',
    confirmationMessage: lexical([
      'Дякуємо! Консультант напише вам у вибраний месенджер протягом дня і надішле посилання для реєстрації.',
    ]),
    fields: [
      { blockType: 'text', name: 'name', label: 'Ваше імʼя', width: 50, required: true },
      { blockType: 'text', name: 'phone', label: 'Телефон', width: 50, required: true },
      {
        blockType: 'select',
        name: 'messenger',
        label: 'Де вам зручно спілкуватися',
        width: 50,
        required: false,
        options: [
          { label: 'Telegram', value: 'telegram' },
          { label: 'Viber', value: 'viber' },
          { label: 'Дзвінок', value: 'call' },
        ],
      },
      {
        blockType: 'select',
        name: 'goal',
        label: 'Що вас цікавить',
        width: 50,
        required: false,
        options: [
          { label: 'Купувати для себе зі знижкою', value: 'buy' },
          { label: 'Будувати команду', value: 'team' },
          { label: 'Ще не вирішив(ла)', value: 'unsure' },
        ],
      },
      {
        blockType: 'textarea',
        name: 'message',
        label: 'Запитання (необовʼязково)',
        width: 100,
        required: false,
      },
    ],
  }
  const found = await payload.find({
    collection: 'forms',
    where: { title: { equals: FORM_TITLE } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const doc = found.docs[0]
    ? await payload.update({
        collection: 'forms',
        id: found.docs[0].id,
        data: data as never,
        overrideAccess: true,
      })
    : await payload.create({ collection: 'forms', data: data as never, overrideAccess: true })
  return doc.id as number
}

const SETS = [
  {
    slug: 'start-box-healthy-slim',
    title: 'Start Box Healthy Slim',
    price: 249000,
    compareAt: 359000,
    photos: [
      'shopify-29567881740354.png',
      'shopify-29567881773122.jpg',
      'shopify-29567881805890.jpg',
      'shopify-29567881838658.jpg',
    ],
    text: [
      'HEALTHY SLIM — стартовий набір для контролю ваги й енергії: протеїновий коктейль Mix Protein Slim, детокс-підтримка і фітокомплекс на курс.',
      'Набір закриває перше (активаційне) замовлення в CHOICE: далі ви купуєте продукти за партнерською ціною. Склад наборів змінюється між випусками — актуальний уточнюйте в консультанта.',
    ],
  },
  {
    slug: 'start-box-multi-brand',
    title: 'Start Box Multi Brand',
    price: 279000,
    compareAt: 389000,
    photos: ['theme-slide_3_desktop.webp', 'theme-slide_3_mobile.webp'],
    text: [
      'MULTI BRAND — знайомство з усіма брендами CHOICE в одній коробці: Collagen Active, Omega Complex+, LymDrain & Detox та інші хіти.',
      'Набір закриває перше (активаційне) замовлення в CHOICE: далі ви купуєте продукти за партнерською ціною. Склад наборів змінюється між випусками — актуальний уточнюйте в консультанта.',
    ],
  },
]

async function upsertSets(payload: Payload, context: Record<string, unknown>): Promise<number> {
  const base = await payload.find({
    collection: 'products',
    where: { slug: { equals: 'start-box-beauty-complex' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const categories = (base.docs[0]?.categories ?? []) as number[]
  let done = 0
  for (const s of SETS) {
    const ids = (await Promise.all(s.photos.map((f) => mediaId(payload, f)))).filter(
      (x): x is number => !!x,
    )
    if (!ids.length) continue
    const data = {
      title: s.title,
      slug: s.slug,
      generateSlug: false,
      _status: 'published' as const,
      description: lexical(s.text),
      gallery: ids.map((image) => ({ image })),
      enableVariants: false,
      priceInUAHEnabled: true,
      priceInUAH: s.price,
      compareAtPriceInUAH: s.compareAt,
      inventory: 100,
      form: 'set',
      features: ['gift'],
      categories,
      meta: { title: s.title, description: s.text[0], image: ids[0] },
    }
    const found = await payload.find({
      collection: 'products',
      where: { slug: { equals: s.slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (found.docs[0])
      await payload.update({
        collection: 'products',
        id: found.docs[0].id,
        data: data as never,
        overrideAccess: true,
        context,
      })
    else
      await payload.create({
        collection: 'products',
        data: data as never,
        overrideAccess: true,
        context,
      })
    done++
  }
  return done
}

const FAQ = [
  {
    question: 'Це мережевий маркетинг?',
    answer:
      'CHOICE називає свою модель IMPACT NETWORKING — так, це мережева модель. Але ніхто не зобовʼязує вас продавати чи когось запрошувати: можна просто купувати продукти для себе дешевше.',
  },
  {
    question: 'Чи треба щось продавати?',
    answer:
      'Ні. Більшість партнерів просто купують для себе й родини зі знижкою. Продажі й команда — лише якщо самі захочете.',
  },
  {
    question: 'Чи є обовʼязковий мінімум щомісяця?',
    answer:
      'Обовʼязкового мінімуму немає. Бонуси й програми CHOICE (наприклад, Welcome-програма) нараховуються за активність — замовлення на 80 балів на місяць, — але це за бажанням.',
  },
  {
    question: 'Як отримати знижку 30%?',
    answer:
      'Зареєструйтеся за посиланням, яке надішле наш консультант, і зробіть перше замовлення на 80 балів — Start Box закриває його одним набором. Після цього всі продукти — за партнерською ціною.',
  },
  {
    question: 'А якщо я передумаю?',
    answer:
      'Нічого не відбувається: ви просто більше не замовляєте. Жодних внесків, штрафів чи договорів на певний строк.',
  },
  {
    question: 'Хто встановлює умови?',
    answer:
      'Умови партнерства, знижки й бонуси встановлює компанія CHOICE, і вони можуть змінюватись. Ми розповідаємо, як усе працює зараз, і не обіцяємо доходу.',
  },
]

/** The Start Box landing: form, sets, the category's layout and FAQ. */
export async function seedStartBox(
  payload: Payload,
  context: Record<string, unknown>,
): Promise<string> {
  const cat = (
    await payload.find({
      collection: 'categories',
      where: { slug: { equals: 'start-box' } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
  ).docs[0]
  if (!cat) return 'start box: no start-box category'
  const formId = await upsertForm(payload)
  const sets = await upsertSets(payload, context)
  const [hero, benefits] = await Promise.all([
    mediaId(payload, 'shopify-29567890325570.jpg'),
    mediaId(payload, 'theme-home_about.webp'),
  ])

  const layout = [
    {
      blockType: 'offerHero',
      image: hero,
      eyebrow: 'Start Box · CHOICE',
      heading: 'Купуйте CHOICE на 30% дешевше вже з першого замовлення',
      text: 'Станьте партнером CHOICE — це безкоштовно. Перше замовлення закриває один набір Start Box, а далі всі продукти для вас за партнерською ціною.',
      points: [
        { text: 'Знижка 30% на весь каталог для себе й родини' },
        { text: 'Без обовʼязкових продажів і щомісячних мінімумів' },
        { text: 'Консультант допоможе з реєстрацією і першим замовленням' },
      ],
      badgeValue: '−30%',
      badgeLabel: 'партнерська ціна',
      primaryLabel: 'Обрати Start Box',
      primaryUrl: '#catalog',
      secondaryLabel: 'Стати партнером',
      secondaryUrl: '#zaiavka',
      note: 'Реєстрація безкоштовна. Умови встановлює CHOICE.',
    },
    {
      blockType: 'timeline',
      eyebrow: 'Як це працює',
      heading: 'Три кроки до партнерської ціни',
      steps: [
        {
          year: '01',
          title: 'Залиште заявку',
          text: 'Консультант напише вам і надішле посилання для реєстрації в кабінеті CHOICE — телефон і SMS, дві хвилини.',
        },
        {
          year: '02',
          title: 'Оберіть Start Box',
          text: 'Перше замовлення має бути на 80 балів — один набір Start Box закриває це одразу, і ви вже економите.',
        },
        {
          year: '03',
          title: 'Купуйте зі знижкою 30%',
          text: 'Далі весь каталог — за партнерською ціною: для себе, родини й друзів. Кабінет, акції й наставник — у подарунок.',
        },
      ],
    },
    {
      blockType: 'comparison',
      background: 'card',
      eyebrow: 'Покупець чи партнер',
      heading: 'Що змінюється, коли ви в команді',
      text: 'Партнером можна бути «для себе»: ті самі продукти, лише дешевше.',
      leftTitle: 'Покупець',
      leftNote: 'звичайне замовлення',
      rightTitle: 'Партнер CHOICE',
      rightNote: 'після Start Box',
      rightBadge: 'Вигідніше',
      rows: [
        { label: 'Ціна на продукти', left: 'роздрібна', right: '−30%' },
        { label: 'Акції й подарунки для партнерів', left: '-', right: '+' },
        { label: 'Бонуси за активність', left: '-', right: '+' },
        { label: 'Наставник і навчання', left: '-', right: '+' },
        { label: 'Дохід з рекомендацій', left: '-', right: 'за бажанням' },
        { label: 'Обовʼязкові продажі чи мінімум', left: 'немає', right: 'немає' },
      ],
      buttonLabel: 'Стати партнером',
      buttonUrl: '#zaiavka',
      note: 'Знижку, бали й бонуси встановлює CHOICE; вони можуть змінюватись.',
    },
    {
      blockType: 'catalogGrid',
      heading: 'Оберіть свій Start Box',
      text: 'Кожен набір закриває перше замовлення на 80 балів — після нього весь каталог для вас за партнерською ціною.',
      filters: false,
      perPage: 12,
      density: false,
    },
    {
      blockType: 'imageFeatures',
      image: benefits,
      imagePosition: 'left',
      eyebrow: 'Що отримує партнер',
      heading: 'Більше, ніж знижка',
      text: 'Партнерство — це спільнота людей, які дбають про здоровʼя, і підтримка на кожному кроці.',
      features: [
        {
          icon: 'tag',
          title: 'Партнерська ціна',
          text: '−30% на весь каталог CHOICE для себе й родини.',
        },
        {
          icon: 'gift',
          title: 'Акції й подарунки',
          text: 'Закриті пропозиції для партнерів і Welcome-програма для новачків.',
        },
        {
          icon: 'chat',
          title: 'Наставник і навчання',
          text: 'Допоможемо підібрати продукти й розберемося з кабінетом разом.',
        },
        {
          icon: 'heart',
          title: 'Гнучко, у вашому темпі',
          text: 'Купуйте, коли потрібно. Будувати команду — тільки якщо захочете.',
        },
      ],
      buttonLabel: 'Залишити заявку',
      buttonUrl: '#zaiavka',
    },
    {
      blockType: 'invite',
      background: 'card',
      eyebrow: 'Запросіть друга',
      heading: 'Діліться — і купуйте разом дешевше',
      text: 'Надішліть другу посилання на цю сторінку. Ми допоможемо йому з вибором і реєстрацією, а він приєднається до вашої команди.',
      perks: [
        { icon: 'gift', title: 'Другу — знижка 30%', text: 'З першого ж замовлення, як і вам.' },
        {
          icon: 'star',
          title: 'Вам — бонуси CHOICE',
          text: 'За покупки друзів у вашій команді, за правилами компанії.',
        },
        {
          icon: 'chat',
          title: 'Ми все пояснимо',
          text: 'Консультант відповість на питання друга, щоб вам не доводилось.',
        },
      ],
      shareText: 'Дивись: CHOICE на 30% дешевше, без обовʼязкових продажів',
      note: 'Уже партнер? Діліться своїм реферальним посиланням з кабінету CHOICE — друзі потраплять у вашу команду.',
    },
    {
      blockType: 'leadForm',
      blockName: 'zaiavka',
      eyebrow: 'Заявка',
      heading: 'Станьте партнером за 2 хвилини',
      text: 'Залиште контакти — консультант напише вам, надішле посилання для реєстрації й допоможе обрати Start Box.',
      points: [
        { text: 'Безкоштовно, без внесків' },
        { text: 'Відповімо протягом дня' },
        { text: 'Жодного спаму — лише по справі' },
      ],
      form: formId,
      formTitle: 'Заявка на партнерство',
      note: 'Умови партнерства встановлює CHOICE і вони можуть змінюватись. Ми не обіцяємо доходу — лише чесно розповідаємо, як усе працює.',
      showContacts: true,
    },
  ]

  await payload.update({
    collection: 'categories',
    id: cat.id,
    data: { layout, faq: FAQ } as never,
    overrideAccess: true,
    context,
  })
  return `start box: form ${formId}, ${sets} sets, landing of ${layout.length} blocks`
}
