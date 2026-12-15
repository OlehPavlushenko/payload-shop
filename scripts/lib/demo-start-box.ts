// Demo Start Box landing (`pnpm seed:demo`, re-runnable): the «Заявка на партнерство CHOICE» form (Telegram alert
// via lib/formNotify.server), two more sets beside «Start Box Beauty Complex» (Healthy Slim, Multi Brand — demo
// prices, their own photos from the media library), and the start-box category's own layout: offer hero (−30%) →
// «Впізнаєте себе?» → 3 steps → savings calculator → buyer ↔ partner → the sets (catalog grid) → formats → welcome
// programme and qualifications → CHOICE in numbers → mentor and team stories → who it suits → invite a friend →
// sign-up form; plus its honest FAQ. Facts from docs/start-box.md; the mentor, stories and the programme are demo
// texts (the user asked for a believable demo). Every number is a block field, editable in the admin. Uses the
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
      'photo-start-box-healthy-slim.png',
      'photo-start-box-healthy-slim-box.png',
      'photo-start-box-healthy-slim-2.jpg',
      'photo-start-box-healthy-slim-3.jpg',
      'photo-start-box-healthy-slim-4.jpg',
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
    photos: [
      'photo-start-box-multi-brand.png',
      'photo-start-box-multi-brand-2.png',
      'photo-start-box-multi-brand-3.jpg',
    ],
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

/** The savings calculator's products (slug, pieces a month to start with). */
const CALC: [string, number][] = [
  ['kolagen-active-morskyi-kolagen', 1],
  ['omega-complex-plus-omega-3-6-9', 1],
  ['eko-zasib-dlia-posudu', 2],
  ['eko-poroshok-dlia-biloho-i-kolorovoho', 1],
  ['zubna-pasta-z-hidroksyapatytom-kaltsiiu', 1],
  ['khlorofil-krapli', 0],
  ['mix-protein-control-shake', 0],
  ['gel-dlia-dushu-mood-creative-bazylik-i-polunytsia', 0],
]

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
      'Обовʼязкового мінімуму немає. 80 балів щомісяця — це умова Welcome-подарунка й бонусів, а не вимога: купуєте, коли потрібно.',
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
  const [hero, mentorPhoto, welcomeGift] = await Promise.all([
    mediaId(payload, 'photo-start-box-beauty-complex-2.png'),
    mediaId(payload, 'photo-start-box-healthy-slim-3.jpg'),
    mediaId(payload, 'photo-eko-nabir-chysta-kukhnia.png'),
  ])
  const bySlug = async (slugs: string[]) => {
    const r = await payload.find({
      collection: 'products',
      where: { slug: { in: slugs } },
      limit: slugs.length,
      depth: 0,
      overrideAccess: true,
    })
    return new Map(r.docs.map((d) => [d.slug as string, d.id as number]))
  }
  const calc = await bySlug([...CALC.map((c) => c[0]), 'start-box-healthy-slim'])

  const layout = [
    {
      blockType: 'offerHero',
      image: hero,
      eyebrow: 'Start Box · партнерство CHOICE',
      heading: 'Купуйте CHOICE на 30% дешевше — і *діліться* цим з іншими',
      text: 'Станьте партнером CHOICE безкоштовно. Перше замовлення закриває один набір Start Box, далі весь каталог для вас за партнерською ціною. А якщо захочете — радьте продукти й будуйте свою команду з наставником.',
      points: [
        { text: 'Знижка 30% на весь каталог для себе й родини' },
        { text: 'Без обовʼязкових продажів і щомісячних мінімумів' },
        { text: 'Наставник допоможе з реєстрацією, першим замовленням і командою' },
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
      blockType: 'selfCheck',
      eyebrow: 'Впізнаєте себе?',
      heading: 'Партнерство — це про *вас*, якщо…',
      text: 'Натисніть на те, що про вас.',
      items: [
        { text: 'Ви вже купуєте CHOICE або інші натуральні засоби щомісяця' },
        { text: 'Хочеться платити менше за вітаміни, догляд і побутову хімію для всієї родини' },
        { text: 'Друзі часто питають, що ви пʼєте, чим доглядаєте шкіру чи миєте посуд' },
        { text: 'Шукаєте справу з дому у власному темпі — без офісу й начальника' },
      ],
      idle: 'Оберіть хоча б одне — і ми підкажемо, з чого почати.',
      result: '{n} з {total} — вам точно варто дочитати: нижче порахуємо вашу економію.',
      buttonLabel: 'Порахувати економію',
      buttonUrl: '#ekonomiia',
    },
    {
      blockType: 'timeline',
      eyebrow: 'Як це працює',
      heading: 'Три кроки до партнерської ціни',
      steps: [
        {
          year: '01',
          title: 'Залиште заявку',
          text: 'Наставник напише вам і надішле посилання для реєстрації в кабінеті CHOICE — телефон і SMS, дві хвилини.',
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
      blockType: 'savingsCalc',
      blockName: 'ekonomiia',
      background: 'secondary',
      eyebrow: 'Калькулятор',
      heading: 'Скільки ви *зекономите* за рік',
      text: 'Вкажіть, що купуєте щомісяця, — порахуємо різницю між роздрібною і партнерською ціною.',
      discount: 30,
      starter: calc.get('start-box-healthy-slim') ?? null,
      items: CALC.flatMap(([slug, qty]) =>
        calc.get(slug) ? [{ product: calc.get(slug), qty }] : [],
      ),
      buttonLabel: 'Хочу партнерську ціну',
      buttonUrl: '#zaiavka',
      note: 'Розрахунок лише за знижкою на ваші власні покупки. Ціни — з нашого каталогу; знижку встановлює CHOICE.',
    },
    {
      blockType: 'comparison',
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
        { label: 'Welcome-подарунок новачку', left: '-', right: '+' },
        { label: 'Наставник і навчання', left: '-', right: '+' },
        { label: 'Бонуси з покупок команди', left: '-', right: 'за бажанням' },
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
      blockType: 'formats',
      eyebrow: 'Формати',
      heading: 'Оберіть, як вам *зручно*',
      text: 'Можна почати з покупок для себе, а далі вирішити, чи цікаво більше. Формат легко змінити будь-коли.',
      cards: [
        {
          icon: 'heart',
          title: 'Для себе й родини',
          badge: 'Найчастіше',
          text: 'Купуєте улюблені продукти дешевше — і все. Жодних зобовʼязань.',
          needs: 'Перше замовлення на 80 балів (Start Box)',
          gets: '−30% на весь каталог',
        },
        {
          icon: 'chat',
          title: 'Радити друзям',
          text: 'Ділитеся посиланням із тими, кому продукти справді підходять. Наставник допоможе їм зареєструватися.',
          needs: 'Ваше посилання з кабінету',
          gets: 'Бонуси CHOICE з покупок друзів',
        },
        {
          icon: 'bag',
          title: 'Своя точка чи онлайн-магазин',
          text: 'Продаєте за роздрібною ціною, купуєте за партнерською. Підкажемо з асортиментом і вітриною.',
          needs: 'Невеликий запас ходових продуктів',
          gets: 'Різниця між цінами + бонуси',
        },
        {
          icon: 'star',
          title: 'Своя команда',
          text: 'Навчаєте новачків і ростете разом із ними. Для тих, кому подобається працювати з людьми.',
          needs: 'Час і бажання допомагати іншим',
          gets: 'Кваліфікації, подарунки, бонуси з обороту',
        },
      ],
      buttonLabel: 'Обговорити свій формат',
      buttonUrl: '#zaiavka',
    },
    {
      blockType: 'ladder',
      background: 'secondary',
      eyebrow: 'Мотиваційна програма',
      heading: 'Подарунок на старті й *визнання* на кожному рівні',
      text: 'CHOICE відзначає активних партнерів: новачкам — Welcome Box, тим, хто будує команду, — подарунки за кваліфікації.',
      welcome: {
        title: 'Welcome 2026',
        condition: 'Замовлення на 80 балів щомісяця перші 3 місяці після активації',
        gift: 'Welcome Box GREEN MAX — 3 еко-засоби для кухні',
        text: 'Знежирювач, універсальний засіб Total Clean і засіб для посуду. Отримати можна протягом 6 місяців після SMS.',
        image: welcomeGift,
      },
      ranks: [
        { name: 'Лідер Групи', points: '1 400', months: '3 міс.', gift: 'Набір мерчу CHOICE' },
        { name: 'Лідер Мережі', points: '2 400', months: '3 міс.', gift: 'Кільцева LED-лампа' },
        {
          name: 'Бізнес-Організатор',
          points: '4 000',
          months: '4 міс.',
          gift: 'Бездротові навушники',
        },
        { name: 'Лідер Організації', points: '7 800', months: '4 міс.', gift: 'Смарт-годинник' },
        { name: 'Майстер', points: '15 600', months: '6 міс.', gift: 'Ноутбук' },
      ],
      period: 'Програма діє з 1 березня 2026 до 28 лютого 2027 року',
      note: 'Оборот — сума балів вашої команди за місяць. Умови встановлює CHOICE, актуальні — у кабінеті партнера. Подарунки — визнання від компанії, а не обіцянка доходу.',
    },
    {
      blockType: 'stats',
      eyebrow: 'CHOICE у цифрах',
      heading: 'Українська компанія з *власним* виробництвом',
      items: [
        { value: '20+', label: 'років на ринку', note: 'з 2004 року' },
        { value: 'GMP', label: 'власний завод у Києві', note: 'стандарт ISO 22716' },
        { value: '6', label: 'брендів', note: 'від нутрієнтів до еко-побуту' },
        { value: '150+', label: 'офісів партнерів', note: 'по всій Україні' },
      ],
    },
    {
      blockType: 'mentor',
      eyebrow: 'Ваш наставник',
      heading: 'Поруч на кожному *кроці*',
      photo: mentorPhoto,
      name: 'Олена Коваль',
      role: 'Лідер Організації CHOICE',
      responds: 'Зазвичай відповідаю протягом години',
      quote:
        'Я прийшла в CHOICE як покупець — хотіла дешевше купувати колаген і засоби для дому. Тепер допомагаю іншим зробити так само: підберу продукти, покажу кабінет і буду на звʼязку.',
      facts: [
        { value: '6', label: 'років у CHOICE' },
        { value: '120+', label: 'партнерів у команді' },
        { value: '4,9', label: 'оцінка від новачків' },
      ],
      note: 'Уже маєте наставника в CHOICE? Пишіть йому — не реєструйтесь повторно за нашим посиланням.',
      storiesTitle: 'Історії команди',
      stories: [
        {
          name: 'Ірина Мельник',
          city: 'Львів',
          since: 'у команді з 2024',
          tag: 'Для себе й родини',
          text: 'Купувала Collagen Active і порошки в роздріб. Тепер беру те саме для всієї родини зі знижкою — за рік вийшло помітно.',
        },
        {
          name: 'Андрій Савчук',
          city: 'Київ',
          since: 'у команді з 2023',
          tag: 'Радити друзям',
          text: 'Порадив протеїн колегам із залу — вони теж зареєструвались. Мені бонуси, їм знижка, і ніхто нічого не «впарює».',
        },
        {
          name: 'Марія Гнатюк',
          city: 'Вінниця',
          since: 'у команді з 2022',
          tag: 'Онлайн-магазин',
          text: 'Маю невеликий інстаграм-магазин еко-побуту. Партнерська ціна дала запас по маржі, а наставниця допомогла з асортиментом.',
        },
        {
          name: 'Оксана Лисенко',
          city: 'Дніпро',
          since: 'у команді з 2021',
          tag: 'Своя команда',
          text: 'Почала з Start Box для себе, а за два роки зібрала команду з 40 людей. Найцінніше — спільнота й навчання.',
        },
      ],
    },
    {
      blockType: 'fitCheck',
      eyebrow: 'Чесно',
      heading: 'Кому *підійде*, а кому ні',
      yesTitle: 'Підійде, якщо ви',
      yes: [
        { text: 'Регулярно купуєте вітаміни, догляд чи еко-побут' },
        { text: 'Хочете платити менше без зайвих зобовʼязань' },
        { text: 'Любите радити те, що перевірили на собі' },
        { text: 'Готові вчитися, якщо захочете будувати команду' },
      ],
      noTitle: 'Не підійде, якщо ви',
      no: [
        { text: 'Чекаєте гарантованого доходу без зусиль' },
        { text: 'Не користуєтесь продуктами самі' },
        { text: 'Хочете «закинути» гроші й забути' },
      ],
      promiseTitle: 'Чого ми не обіцяємо',
      promises: [
        { text: 'Мільйонів, машин і квартир' },
        { text: 'Доходу без роботи з людьми' },
        { text: 'Незмінних умов — їх встановлює CHOICE' },
      ],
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
          text: 'Наставник відповість на питання друга, щоб вам не доводилось.',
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
      text: 'Залиште контакти — наставник напише вам, надішле посилання для реєстрації й допоможе обрати Start Box.',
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
