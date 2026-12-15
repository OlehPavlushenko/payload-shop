// Scale test, step 1: a made-up YML catalogue (the Rozetka / Prom «yml_catalog» format our «Переїзд» importer reads,
// lib/migration/read.server) of N products for a beauty & supplements shop — a 3-level category tree (~120), ~60
// made-up brands, Ukrainian titles from word lists, prices, stock (some sold out), characteristics (<param>) and ~8 %
// products with 2–4 volume variants (group_id). No pictures: the importer only downloads public URLs; scale.mjs puts
// the shop's own photos on afterwards. Deterministic (seeded), so two runs give the same file.
// Usage: node scripts/scale/make-yml.mjs <count> <out.yml>. Plain Node, no dependencies.
import { writeFileSync } from 'node:fs'

const count = Number(process.argv[2] || 10000)
const out = process.argv[3] || 'data/scale/catalogue.yml'

// mulberry32
let seed = 20261209
const rnd = () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = (a) => a[Math.floor(rnd() * a.length)]
const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

// Sections → subsections → the product kinds sold there (a kind names the product and its form)
const TREE = {
  'Догляд за обличчям': {
    Очищення: ['Пінка для вмивання', 'Гель для вмивання', 'Міцелярна вода', 'Гідрофільна олія'],
    Сироватки: ['Сироватка', 'Ампульна сироватка', 'Есенція'],
    Креми: ['Денний крем', 'Нічний крем', 'Крем для повік'],
    Маски: ['Тканинна маска', 'Глиняна маска', 'Нічна маска'],
    Тонери: ['Тонер', 'Тонік', 'Спрей для обличчя'],
  },
  'Догляд за тілом': {
    'Душ і ванна': ['Гель для душу', 'Сіль для ванни', 'Олія для душу'],
    Зволоження: ['Лосьйон для тіла', 'Баттер для тіла', 'Олія для тіла'],
    'Скраби й пілінги': ['Скраб для тіла', 'Пілінг для тіла'],
    'Руки й ноги': ['Крем для рук', 'Крем для ніг', 'Маска для рук'],
  },
  Волосся: {
    Шампуні: ['Шампунь', 'Сухий шампунь', 'Твердий шампунь'],
    Кондиціонери: ['Кондиціонер', 'Бальзам', 'Маска для волосся'],
    Стайлінг: ['Спрей для укладання', 'Віск для волосся', 'Термозахист'],
    'Олії й сироватки': ['Олія для волосся', 'Сироватка для кінчиків'],
  },
  'Вітаміни й мінерали': {
    Вітаміни: ['Вітамін D3', 'Вітамін C', 'Вітаміни групи B', 'Вітамін E', 'Мультивітаміни'],
    Мінерали: ['Магній', 'Цинк', 'Залізо', 'Кальцій', 'Селен'],
    Омега: ['Омега-3', 'Омега-3-6-9', 'Риб’ячий жир'],
  },
  'Спортивне харчування': {
    Протеїн: ['Сироватковий протеїн', 'Рослинний протеїн', 'Казеїн'],
    Амінокислоти: ['BCAA', 'Глютамін', 'Креатин'],
    Батончики: ['Протеїновий батончик', 'Злаковий батончик'],
  },
  Суперфуди: {
    Порошки: ['Спіруліна', 'Хлорела', 'Матча', 'Какао-боби'],
    'Насіння й ягоди': ['Насіння чіа', 'Ягоди годжі', 'Насіння льону'],
    Чаї: ['Трав’яний чай', 'Зелений чай', 'Детокс-чай'],
  },
  Гігієна: {
    Зуби: ['Зубна паста', 'Ополіскувач', 'Зубна нитка'],
    Дезодоранти: ['Дезодорант-стік', 'Кульковий дезодорант', 'Кристал-дезодорант'],
    'Інтимна гігієна': ['Гель для інтимної гігієни', 'Пінка для інтимної гігієни'],
  },
  'Для дому': {
    Прибирання: ['Засіб для миття посуду', 'Засіб для підлоги', 'Універсальний спрей'],
    Прання: ['Гель для прання', 'Кондиціонер для білизни', 'Плямовивідник'],
    Аромати: ['Аромасвічка', 'Аромадифузор', 'Ефірна олія'],
  },
}
// Third level under a few subsections (so the tree is 3 deep in places)
const THIRD = {
  Сироватки: ['Для сухої шкіри', 'Для жирної шкіри', 'Антивікові'],
  Шампуні: ['Для фарбованого', 'Проти лупи', 'Для обʼєму'],
  Протеїн: ['Для схуднення', 'Для набору маси'],
  Вітаміни: ['Для дітей', 'Для жінок', 'Для чоловіків'],
}

const ADJ = [
  'Зволожувальний',
  'Відновлювальний',
  'Освітлювальний',
  'Заспокійливий',
  'Живильний',
  'Делікатний',
  'Інтенсивний',
  'Легкий',
  'Органічний',
  'Натуральний',
  'Щоденний',
  'Професійний',
  'Мʼякий',
  'Тонізувальний',
  'Зміцнювальний',
]
const WITH = [
  'з гіалуроновою кислотою',
  'з ніацинамідом',
  'з алое вера',
  'з центелою',
  'з вітаміном C',
  'з колагеном',
  'з олією аргани',
  'з екстрактом зеленого чаю',
  'з пантенолом',
  'з керамідами',
  'з пептидами',
  'з ромашкою',
  'з куркумою',
  'з імбиром',
  'з лавандою',
  'з морською сіллю',
  'з бамбуком',
  'з медом',
  'з кокосом',
  'з шипшиною',
]
const SYL = [
  'Ver',
  'Lu',
  'Na',
  'Bio',
  'Ori',
  'Sel',
  'Ma',
  'Tera',
  'Vi',
  'Flo',
  'Eco',
  'Al',
  'Pure',
  'Ro',
  'Zen',
  'Kai',
  'Mi',
  'So',
  'Ly',
  'Dru',
]
const END = [
  'dana',
  'mira',
  'ra',
  'lia',
  'vita',
  'nova',
  'sana',
  'tis',
  'leaf',
  'core',
  'ella',
  'ona',
  'via',
  'ris',
]
const brands = [
  ...new Set(
    Array.from({ length: 90 }, () => `${pick(SYL)}${pick(END)}${rnd() < 0.3 ? ' Lab' : ''}`),
  ),
].slice(0, 60)
const VOLUMES = [
  ['30 мл', '50 мл', '100 мл', '200 мл'],
  ['60 капсул', '90 капсул', '120 капсул'],
  ['250 г', '500 г', '1 кг'],
]
const COUNTRIES = ['Україна', 'Польща', 'Південна Корея', 'Німеччина', 'Франція', 'Італія', 'США']

const cats = []
const leaves = [] // { id, kinds }
let cid = 1
for (const [section, subs] of Object.entries(TREE)) {
  const sId = cid++
  cats.push(`<category id="${sId}">${esc(section)}</category>`)
  for (const [sub, kinds] of Object.entries(subs)) {
    const subId = cid++
    cats.push(`<category id="${subId}" parentId="${sId}">${esc(sub)}</category>`)
    const third = THIRD[sub]
    if (third)
      for (const t of third) {
        const tId = cid++
        cats.push(`<category id="${tId}" parentId="${subId}">${esc(t)}</category>`)
        leaves.push({ id: tId, kinds })
      }
    else leaves.push({ id: subId, kinds })
  }
}

const offers = []
let oid = 1
let products = 0
const titles = new Set()
while (products < count) {
  const leaf = pick(leaves)
  const kind = pick(leaf.kinds)
  const brand = pick(brands)
  let title = `${kind} ${brand} ${pick(WITH)}`
  if (rnd() < 0.5) title = `${pick(ADJ)} ${kind.toLowerCase()} ${brand} ${pick(WITH)}`
  if (titles.has(title)) title += ` ${String(products).slice(-3)}`
  if (titles.has(title)) continue
  titles.add(title)
  products++
  const base = Math.round((80 + rnd() * rnd() * 3500) / 10) * 10 // most cheap, some dear
  const old = rnd() < 0.15 ? Math.round((base * (1.15 + rnd() * 0.3)) / 10) * 10 : null
  const params = [
    ['Країна виробництва', pick(COUNTRIES)],
    ['Тип', kind],
    ...(rnd() < 0.5
      ? [
          [
            'Особливості',
            pick(['Веган', 'Без парабенів', 'Без цукру', 'Без глютену', 'Гіпоалергенно']),
          ],
        ]
      : []),
  ]
  const desc = `${title}. ${pick(ADJ)} засіб для щоденного використання. Склад і спосіб застосування — на упаковці.`
  const vols = pick(VOLUMES)
  const variants =
    rnd() < 0.08 ? vols.slice(0, 2 + Math.floor(rnd() * (vols.length - 1))) : [pick(vols)]
  const group = variants.length > 1 ? ` group_id="${products}"` : ''
  variants.forEach((vol, i) => {
    const price = base + i * Math.round((base * 0.6) / 10) * 10
    const stock = rnd() < 0.07 ? 0 : Math.floor(rnd() * 120)
    offers.push(
      `<offer id="${oid++}" available="${stock > 0}"${group}>` +
        `<url>https://old-shop.example/p/${products}${variants.length > 1 ? `-${i}` : ''}</url>` +
        `<price>${price}</price>${old && i === 0 ? `<oldprice>${old}</oldprice>` : ''}<currencyId>UAH</currencyId>` +
        `<categoryId>${leaf.id}</categoryId><vendor>${esc(brand)}</vendor><vendorCode>SC-${String(products).padStart(6, '0')}${variants.length > 1 ? `-${i + 1}` : ''}</vendorCode>` +
        `<name>${esc(title)}${variants.length > 1 ? `, ${esc(vol)}` : ''}</name><description>${esc(desc)}</description>` +
        `<quantity_in_stock>${stock}</quantity_in_stock>` +
        params.map(([n, v]) => `<param name="${esc(n)}">${esc(v)}</param>`).join('') +
        `<param name="Обʼєм">${esc(vol)}</param>` +
        `</offer>`,
    )
  })
}

writeFileSync(
  out,
  `<?xml version="1.0" encoding="UTF-8"?>\n<yml_catalog date="2026-12-09 10:00"><shop><name>Scale test</name><company>Scale test</company><url>https://old-shop.example</url>` +
    `<currencies><currency id="UAH" rate="1"/></currencies><categories>\n${cats.join('\n')}\n</categories><offers>\n${offers.join('\n')}\n</offers></shop></yml_catalog>\n`,
)
console.log(
  `[scale] ${out}: ${products} products, ${offers.length} offers, ${cats.length} categories, ${brands.length} brands`,
)
