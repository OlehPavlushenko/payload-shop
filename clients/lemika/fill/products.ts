// Lemika's products as the new shop shows them: a short title for the card (the old ones were search phrases of up to
// 110 letters; they stay as search titles), the filter values and the category. Key = the product's old address, kept.
// Facts come from the old shop's own texts and photos. Used by ./catalogue.
type Feature =
  'opens' | 'moves' | 'gift' | 'newyear' | 'inTomato' | 'inGarden' | 'inOil' | 'inSauce'
export type Row = {
  title: string
  form: 'set' | 'food' | 'dishes' | 'sorter' | 'fidget' | 'decor'
  purpose: ('motor' | 'story' | 'colors' | 'logic' | 'calm')[]
  features?: Feature[]
  category: 'kitchen' | 'sets' | 'sorters' | 'fun'
  seo?: { title?: string; description?: string }
}

const food = (title: string, features: Row['features'] = []): Row => ({
  title,
  form: 'food',
  purpose: ['story', 'motor'],
  features,
  category: 'kitchen',
})
const dishes = (title: string, features: Row['features'] = []): Row => ({
  ...food(title, features),
  form: 'dishes',
})
// A ready set is filtered by what is inside: every one is a gift and opens, so those say nothing there
const set = (title: string, inside: Feature[] = []): Row => ({
  title,
  form: 'set',
  purpose: ['story', 'motor'],
  features: ['gift', ...inside],
  category: 'sets',
})
const pasta = (colour: string, seo?: Row['seo']): Row => ({
  ...food(`Паста Rotini, ${colour} коробка`),
  form: 'set',
  ...(seo && { seo }),
})

export const PRODUCTS: Record<string, Row> = {
  'varenyky-ta-pelmeni': { ...food('Вареники й пельмені з каструлею', ['gift']), form: 'set' },
  'nabir-snidanok': set('Набір «Сніданок»: паста, кукурудза, олія, яйце, молоко', ['inOil']),
  'moya-persha-kuhnya': set(
    'Набір «Моя перша кухня»: паста, лосось, грядка, яйце, олія, кукурудза',
    ['inGarden', 'inOil'],
  ),
  'kliker-yalynka-z-kotykom': {
    title: 'Клікер-антистрес «Ялинка з котиком»',
    form: 'fidget',
    purpose: ['calm', 'motor'],
    features: ['newyear', 'gift'],
    category: 'fun',
  },
  'makaron-kliker-antystres': {
    title: 'Макарон-клікер, антистрес',
    form: 'fidget',
    purpose: ['calm', 'motor'],
    features: ['moves'],
    category: 'fun',
  },
  '3d-ihrashka-steik-lososia': food('Стейк лосося в лоточку'),
  '3d-ihrashka-sardynky-v-banochtsi': food('Сардинки в баночці', ['opens']),
  'svitylnyk-nichnyk-olen-u-horakh': {
    title: 'Світильник-нічник «Олень у горах»',
    form: 'decor',
    purpose: [],
    features: ['gift'],
    category: 'fun',
  },
  'banana-3d': food('Банан з рухомою шкіркою', ['moves']),
  'kola-zi-stakanchykom': food('Кола зі стаканчиком', ['opens']),
  'yabluko-v-shokoladi-3d': food('Яблуко в шоколаді, розбірне', ['opens']),
  'moloko-ta-chashka': food('Молоко та чашка', ['opens']),
  'sensorna-igrashka-kolorovi-plastivtsi': {
    title: 'Сенсорна іграшка «Кольорові пластівці»',
    form: 'sorter',
    purpose: ['motor', 'colors', 'logic'],
    features: ['moves'],
    category: 'sorters',
  },
  'igrashkova-skovoridka': dishes('Іграшкова сковорідка'),
  'kolorovi-makarony': set('Кольорові макарони з тарілкою, 30 шт.'),
  'advent-kalendar-kamin-santy': {
    title: 'Адвент-календар «Камін Санти» на 24 дні',
    form: 'decor',
    purpose: ['motor'],
    features: ['newyear', 'gift'],
    category: 'fun',
  },
  'moya-persha-pasta': set('Набір «Маленький шеф»: макарони, кукурудза, кетчуп, яйце', ['inSauce']),
  'charivna-palychka-vosmynizhka': {
    title: 'Чарівна паличка з восьминіжкою',
    form: 'fidget',
    purpose: ['story', 'motor'],
    features: ['moves', 'gift'],
    category: 'fun',
  },
  'igrashkova-mandarynka-z-dolkamy': food('Мандаринка з дольками, розбірна', ['opens']),
  'rozvyvalna-3d-igrashka-avokado': {
    title: 'Авокадо-антистрес з рухомою кісточкою',
    form: 'fidget',
    purpose: ['calm', 'motor'],
    features: ['moves'],
    category: 'fun',
  },
  'sorter-kolorovi-hvyntyky': {
    title: 'Сортер «Кольорові гвинтики»',
    form: 'sorter',
    purpose: ['motor', 'colors', 'logic'],
    features: ['opens', 'gift'],
    category: 'sorters',
  },
  'rozvyvalna-igrashka-derevo-z-kulkamy': {
    title: 'Дерево з кульками',
    form: 'sorter',
    purpose: ['motor', 'colors', 'logic'],
    features: ['moves', 'gift'],
    category: 'sorters',
  },
  'rozvyvalna-igrashka-sorter-z-gvyntamy-formy-ta-kolory': {
    title: 'Сортер із гвинтами «Форми та кольори»',
    form: 'sorter',
    purpose: ['motor', 'colors', 'logic'],
    features: ['opens', 'gift'],
    category: 'sorters',
  },
  'igrashkovi-produkty-dlya-dityachoyi-kuhni': set(
    'Набір «Кухня з томатами»: паста, майонез, помідори, кукурудза, яйце',
    ['inTomato', 'inSauce'],
  ),
  'kuryacha-nizhka-3d-igrashka': food('Маленька куряча ніжка', ['moves']),
  'yabluko-sorter-3d': {
    title: 'Яблуко-сортер',
    form: 'sorter',
    purpose: ['motor', 'colors', 'logic'],
    features: ['opens'],
    category: 'sorters',
  },
  '3d-morozivo-spiral': {
    title: 'Морозиво-антистрес «Спіраль»',
    form: 'fidget',
    purpose: ['calm', 'motor'],
    features: ['moves'],
    category: 'fun',
  },
  'igrashkova-kartoplia-fri': {
    ...food('Картопля фрі'),
    // The old search text described a tomato
    seo: {
      description:
        'Іграшкова картопля фрі для гри в кухню, кафе чи ресторан. Виготовлена на 3D-принтері з PLA-пластику.',
    },
  },
  'nabir-igrashkovyh-produktiv-dlya-dytyachoyi-kuhni': set(
    'Набір «Кухня з грядкою»: паста, грядка, помідори, олія, яйце, кукурудза',
    ['inTomato', 'inGarden', 'inOil'],
  ),
  'igrashkovyi-mayonez': food('Майонез із намистинами'),
  'velykyi-nabir-produktiv-dlia-dytiachoi-kukhni': set(
    'Великий набір Pasta Set: паста, помідори, олія, яйце, кукурудза',
    ['inTomato', 'inOil'],
  ),
  'dytiachyi-nabir-charivne-zillia-dlia-sensornoyi-gry': set(
    'Набір «Чарівне зілля»: казанок, пляшечки й посуд',
  ),
  'igrovi-pomidory-v-koshyku-dlya-dytyachoyi-kuhni': food('Помідори в кошику, 5 шт.', ['opens']),
  // The photo shows a pink box, the old search title says «м’ята»: asked the owner
  'dytiachyi-ihrovyi-nabir-pasta-rotini-3d-miatnyi': pasta('рожева', {
    title: 'Дитячий набір макарони «Паста Rotini», рожева коробка',
  }),
  'dytiachyi-ihrovyi-nabir-pasta-rotini-3d-olivkovo-zelenyi': pasta('оливкова'),
  'igrashkovyi-pomidor-3d-dlia-dytiachoi-kukhni': food('Помідор із хвостиком', ['opens']),
  'dytiachyi-nabir-3d-yizhi-malenkyi-kukhar-olyvkovyi': set(
    'Набір «Маленький кухар» оливковий: паста, кетчуп, яйце, кукурудза',
    ['inSauce'],
  ),
  'dytyacha-kavomashyna-z-chashkamy': dishes('Кавомашина з чашечками', ['gift']),
  'igrashkova-pitsa-v-korobtsi': food('Піца в коробці', ['opens', 'gift']),
  '3d-yizha-dlya-dytyachoyi-kuhni-1': set(
    'Набір «Маленький кухар» із кетчупом: паста, яйце, кукурудза',
    ['inSauce'],
  ),
  'ketchup-3d-igrashka': food('Кетчуп із намистинами'),
  'olivkova-oliia-3d-igrashka': food('Оливкова олія з намистинами'),
  'pasta-rotini-rozheva-dlya-dytyachoyi-kuhni': pasta('сіра', {
    title: 'Ігровий набір «Паста Rotini» сірого кольору для дитячої кухні',
  }),
  'pasta-rotini-synia-dlya-dytyachoyi-kuhni': pasta('синя'),
  'pasta-rotini-oranzheva-dlya-dytyachoyi-kuhni': pasta('червона', {
    title: 'Ігровий набір «Паста Rotini» червоного кольору для дитячої кухні',
  }),
  '3d-chashka-relax-z-shokoladom': food('Чашка Relax із «шоколадом»', ['moves']),
  'igrashkovyi-toster-z-tostamy': dishes('Тостер із тостами', ['moves', 'gift']),
  '3d-harbuzovyi-pyrih': food('Гарбузовий пиріг, розбірний', ['opens']),
  '3d-burger-konstruktor': food('Бургер-конструктор', ['opens', 'gift']),
  'morkvyana-hryadka-3d-igrashka': food('Морквяна грядка', ['opens', 'gift']),
  'ovochi-na-hryadtsi-3d-igrashka': food('Овочі на грядці', ['opens', 'gift']),
  '3d-yizha-dlya-dytyachoyi-kuhni': set('Набір «Маленький кухар» з олією: паста, яйце, кукурудза', [
    'inOil',
  ]),
  'dytiachyi-nabir-pasta-rotini-3d': pasta('персикова'),
  '3d-yaitse-dlia-dytiachoi-kukhni': food('Яйце на магнітах', ['opens']),
  '3d-kukurudza-dlia-dytiachoi-kukhni': food('Кукурудза, що розкручується', ['opens', 'moves']),
}

/** «Часто купують разом» by hand: things of one game. */
export const TOGETHER: Record<string, string[]> = {
  'igrashkova-kartoplia-fri': ['ketchup-3d-igrashka', '3d-burger-konstruktor'],
  '3d-burger-konstruktor': ['igrashkova-kartoplia-fri', 'kola-zi-stakanchykom'],
  '3d-yaitse-dlia-dytiachoi-kukhni': ['igrashkova-skovoridka', 'igrashkovyi-toster-z-tostamy'],
  'igrashkova-skovoridka': ['3d-yaitse-dlia-dytiachoi-kukhni', '3d-ihrashka-steik-lososia'],
  'dytyacha-kavomashyna-z-chashkamy': ['moloko-ta-chashka', '3d-harbuzovyi-pyrih'],
  'igrashkova-pitsa-v-korobtsi': ['kola-zi-stakanchykom', 'ketchup-3d-igrashka'],
  'ovochi-na-hryadtsi-3d-igrashka': [
    'igrovi-pomidory-v-koshyku-dlya-dytyachoyi-kuhni',
    'olivkova-oliia-3d-igrashka',
  ],
  'morkvyana-hryadka-3d-igrashka': [
    'ovochi-na-hryadtsi-3d-igrashka',
    '3d-kukurudza-dlia-dytiachoi-kukhni',
  ],
  'dytiachyi-nabir-pasta-rotini-3d': ['olivkova-oliia-3d-igrashka', 'ketchup-3d-igrashka'],
  'pasta-rotini-synia-dlya-dytyachoyi-kuhni': ['ketchup-3d-igrashka', 'igrashkovyi-mayonez'],
  'varenyky-ta-pelmeni': ['igrashkovyi-mayonez', 'moloko-ta-chashka'],
}

/** The old shop's page «Хіти продажів», in its order, then more of its «Топ продажів» ribbons. */
export const HITS = [
  '3d-burger-konstruktor',
  'kolorovi-makarony',
  'ovochi-na-hryadtsi-3d-igrashka',
  '3d-yaitse-dlia-dytiachoi-kukhni',
  'rozvyvalna-igrashka-sorter-z-gvyntamy-formy-ta-kolory',
  '3d-kukurudza-dlia-dytiachoi-kukhni',
  'olivkova-oliia-3d-igrashka',
  'pasta-rotini-synia-dlya-dytyachoyi-kuhni',
]
