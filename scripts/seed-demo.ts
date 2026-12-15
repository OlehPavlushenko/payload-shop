// Demo content for showing the shop (`pnpm seed:demo`, re-runnable; run again after `pnpm theme:import`, which
// rewrites the Header and Footer):
// - home page: stories, the quiz teaser (QUIZ10) and the «Збери свій детокс-набір» builder;
// - published reviews on about twenty products (mixed ratings, some with the shop's reply, «Підтверджена покупка»
//   and photos), so stars, the rating filter and «Фото покупців» have something to show;
// - «Характеристики» on products by their form where a product has none;
// - stock cases: two products out of stock and one with 3 left (scripts/lib/demo-stock);
// - swatch colours of the demo variant options (the shaker), matched to its photos; one shaker combination out
//   of stock and one removed (scripts/lib/demo-variant-edges);
// - the before / after block, products inside blog articles, the mega menu's promo tiles and the gift cards link
//   in the footer (scripts/lib/demo-content); all six social links in the footer (scripts/lib/demo-socials);
// - demo gift certificates GIFT-TEST-0500 / -1000 / -3000 (scripts/lib/demo-gift-cards);
// - demo discounts (scripts/lib/demo-discounts): automatic −10% on Green Max, 2+1 on toothpastes, free shipping from
//   2000 ₴, a gift shaker from 1500 ₴, and the code KRASA15;
// - «Відео (Reels)» on the home page: short clips recorded from product photos (scripts/lib/demo-videos);
// - last, the home page's final order: 9 selling sections, repeats dropped (scripts/lib/demo-home).
// Demo reviews are marked by the e-mail domain demo.local and replaced on every run; `pnpm clean:test` doesn't
// touch them. Payload Local API.
import config from '@payload-config'
import { getPayload } from 'payload'
import {
  seedArticleProducts,
  seedBeforeAfter,
  seedFooterGiftCards,
  seedMegaMenu,
} from './lib/demo-content'
import { seedDemoSocials } from './lib/demo-socials'
import { seedReviewPhotos } from './lib/demo-review-photos'
import { seedVariantEdges } from './lib/demo-variant-edges'
import { applyDemoStock } from './lib/demo-stock'
import { seedDemoDiscounts } from './lib/demo-discounts'
import { seedDemoGiftCards } from './lib/demo-gift-cards'
import { seedDemoVideos } from './lib/demo-videos'
import { seedDemoRecommendations } from './lib/demo-recommendations'
import { curateDemoHome, seedCategoryPhotos } from './lib/demo-home'
import { seedCategoryTexts } from './lib/demo-category-texts'
import { seedStartBox } from './lib/demo-start-box'
import { seedGiftWrap } from './lib/demo-gift-wrap'
import { seedBundles } from './lib/demo-bundles'

const payload = await getPayload({ config })
const ctx = { disableRevalidate: true }
const DOMAIN = '@demo.local'

const NAMES = [
  'Олена К.',
  'Ірина П.',
  'Андрій М.',
  'Наталія В.',
  'Оксана Д.',
  'Сергій Т.',
  'Тетяна Л.',
  'Марія Г.',
  'Віктор С.',
  'Юлія Б.',
  'Катерина Р.',
  'Дмитро Ч.',
]
const TEXTS: Record<string, string[]> = {
  capsules: [
    'Пʼю другий місяць, відчуваю різницю: менше втоми ввечері. Капсули невеликі, ковтати легко.',
    'Замовила за порадою консультанта. Доставка за день, все добре запаковано.',
    'Ефект є, але не одразу — десь через два тижні. Беру ще на курс.',
    'Нормально, але очікувала більшого. Можливо, треба довше курс.',
  ],
  powder: [
    'Смачний, добре розмішується навіть ложкою. Беру вже втретє.',
    'Зручно брати з собою на роботу, вистачає надовго.',
    'Смак специфічний, але звикаєш. Самопочуття краще.',
  ],
  cream: [
    'Легкий, швидко вбирається, не залишає плівки. Шкіра зранку зволожена.',
    'Приємний аромат, без різкого запаху. Підійшов до моєї чутливої шкіри.',
    'Гарний крем, але для зими мені трохи легкуватий.',
  ],
  liquid: [
    'Справляється з усім, що обіцяли, і без хімічного запаху. Купую повторно.',
    'Економний, вистачає надовго. Рекомендую.',
  ],
  spray: [
    'Пляма від вина зійшла з першого разу! Дуже задоволена.',
    'Зручний розпилювач, працює добре.',
  ],
  paste: [
    'Дитина чистить зуби із задоволенням, смак не різкий.',
    'Після місяця емаль менш чутлива. Буду брати ще.',
  ],
  set: [
    'Брала на подарунок — гарне пакування, мама в захваті.',
    'Вигідніше, ніж окремо, і все потрібне в одній коробці.',
  ],
  default: ['Якісний продукт, все сподобалось.', 'Швидка доставка Новою Поштою, товар як на фото.'],
}
const REPLIES = [
  'Дякуємо за відгук! Раді, що підійшло 🌿',
  'Дякуємо! Якщо будуть питання щодо курсу — пишіть, підкажемо.',
]
const SPECS: Record<string, { name: string; value: string; unit?: string; group?: string }[]> = {
  capsules: [
    { name: 'Кількість', value: '30', unit: 'капсул', group: 'Загальне' },
    { name: 'Курс прийому', value: '30', unit: 'днів', group: 'Загальне' },
    { name: 'Країна виробництва', value: 'Україна', group: 'Загальне' },
    { name: 'Термін придатності', value: '24', unit: 'міс.', group: 'Зберігання' },
  ],
  powder: [
    { name: 'Вага', value: '300', unit: 'г', group: 'Загальне' },
    { name: 'Порцій в упаковці', value: '15', group: 'Загальне' },
    { name: 'Країна виробництва', value: 'Україна', group: 'Загальне' },
  ],
  cream: [
    { name: 'Обʼєм', value: '50', unit: 'мл', group: 'Загальне' },
    { name: 'Тип шкіри', value: 'Усі типи', group: 'Загальне' },
    { name: 'Без', value: 'парабенів, SLS', group: 'Склад' },
  ],
  liquid: [
    { name: 'Обʼєм', value: '500', unit: 'мл', group: 'Загальне' },
    { name: 'Біорозкладність', value: '98', unit: '%', group: 'Склад' },
  ],
  spray: [
    { name: 'Обʼєм', value: '500', unit: 'мл', group: 'Загальне' },
    { name: 'Біорозкладність', value: '98', unit: '%', group: 'Склад' },
  ],
  paste: [
    { name: 'Обʼєм', value: '75', unit: 'мл', group: 'Загальне' },
    { name: 'Без', value: 'фтору, SLS', group: 'Склад' },
  ],
  gel: [{ name: 'Обʼєм', value: '250', unit: 'мл', group: 'Загальне' }],
  scrub: [{ name: 'Вага', value: '250', unit: 'г', group: 'Загальне' }],
}

// Deterministic «random» so every run gives the same demo
let seed = 7
const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)]

// Reviews: replace the demo ones
const old = await payload.delete({
  collection: 'reviews',
  where: { email: { like: DOMAIN } },
  overrideAccess: true,
  context: ctx,
})
payload.logger.info(`demo reviews removed: ${old.docs.length}`)

const { docs: products } = await payload.find({
  collection: 'products',
  pagination: false,
  depth: 0,
  overrideAccess: true,
  where: { _status: { equals: 'published' } },
  select: { title: true, form: true, specs: true },
  sort: 'id',
})

let reviews = 0
const rated = products.filter((_, i) => i % 3 !== 2).slice(0, 22)
for (const p of rated) {
  const n = 2 + Math.floor(rnd() * 5)
  const texts = TEXTS[p.form ?? ''] ?? TEXTS.default
  for (let i = 0; i < n; i++) {
    const r = rnd()
    const rating = r < 0.6 ? 5 : r < 0.88 ? 4 : r < 0.96 ? 3 : 2
    await payload.create({
      collection: 'reviews',
      overrideAccess: true,
      context: { ...ctx, skipNotify: true },
      data: {
        product: p.id,
        status: 'approved',
        rating,
        name: pick(NAMES),
        email: `buyer${reviews}${DOMAIN}`,
        text: pick(texts),
        verified: rnd() < 0.6,
        ...(rnd() < 0.25 ? { reply: pick(REPLIES) } : {}),
      } as never,
    })
    reviews++
  }
}
payload.logger.info(`demo reviews: ${reviews} on ${rated.length} products`)
// Demo buyer photos on a few of them (copies of the products' own images — DEMO ONLY)
payload.logger.info(`demo review photos: ${await seedReviewPhotos(payload, ctx, DOMAIN)} reviews`)

// Specs where a product has none
let specs = 0
for (const p of products) {
  const rows = SPECS[p.form ?? '']
  if (!rows || (p.specs?.length ?? 0) > 0) continue
  await payload.update({
    collection: 'products',
    id: p.id,
    data: { specs: rows } as never,
    overrideAccess: true,
    context: ctx,
  })
  specs++
}
payload.logger.info(`specs filled on ${specs} products`)

// Stories on the home page (blocks/Stories), right under the hero: product photos with a slow zoom (a video can
// replace any of them in the admin). Re-running replaces the block.
const STORIES = [
  {
    title: 'Колаген',
    product: 'Collagen Active, морський колаген',
    caption: 'Шкіра, волосся, суглоби — одна ложка на день',
  },
  {
    title: 'Детокс',
    product: 'Express Detox Box',
    caption: 'Мʼякий детокс за 7 днів: усе в одній коробці',
  },
  {
    title: 'Суперфуди',
    product: 'Пророщені зерна в стіках',
    caption: 'Сніданок за 30 секунд — пророщені зерна в стіках',
  },
  {
    title: 'Імунітет',
    product: 'Immune Formula',
    caption: 'Зима без лікарняних: формула для імунітету',
  },
  {
    title: 'Еко-дім',
    product: 'Еко-плямовивідник спрей для старих плям',
    caption: 'Старі плями — геть. Без хлору й запаху',
  },
]
{
  const { docs: homes } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: 'home' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const home = homes[0]
  if (home) {
    const items = []
    for (const st of STORIES) {
      const { docs: ps } = await payload.find({
        collection: 'products',
        where: { title: { equals: st.product } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
        select: { gallery: true },
      })
      const p = ps[0]
      const img = p?.gallery?.[0]?.image
      const media = typeof img === 'object' ? img?.id : img
      if (!p || !media) continue
      items.push({ title: st.title, caption: st.caption, media, products: [p.id], seconds: 6 })
    }
    const layout = (home.layout ?? []).filter((b) => b.blockType !== 'stories')
    // Stories right under the hero
    const at = Math.max(0, layout.findIndex((b) => b.blockType === 'heroSlider') + 1)
    layout.splice(at, 0, { blockType: 'stories', items } as never)
    await payload.update({
      collection: 'pages',
      id: home.id,
      data: { layout, _status: 'published' } as never,
      overrideAccess: true,
      context: ctx,
    })
    payload.logger.info(`home stories: ${items.length}`)
  }
}

// The product-finder quiz (globals/Quiz, /quiz) for BioHarmony, its QUIZ10 code, and a teaser on the home page
// after the stories. Re-running rewrites them.
{
  const { totalDocs } = await payload.count({
    collection: 'discounts',
    where: { code: { equals: 'QUIZ10' } },
    overrideAccess: true,
  })
  if (!totalDocs) {
    await payload.create({
      collection: 'discounts',
      overrideAccess: true,
      data: {
        code: 'QUIZ10',
        title: 'Квіз «Підбір за 30 секунд»',
        type: 'percentage',
        percent: 10,
        oncePerCustomer: true,
        active: true,
      } as never,
    })
  }
  await payload.updateGlobal({
    slug: 'quiz',
    context: ctx,
    data: {
      enabled: true,
      title: 'Підбір за 30 секунд',
      intro: 'Дайте відповідь на 3 питання — підберемо продукти саме під ваші цілі.',
      results: 4,
      promoCode: 'QUIZ10',
      promoText: 'Залиште email — і отримайте −10% на перше замовлення',
      questions: [
        {
          question: 'Що вас турбує найбільше?',
          answers: [
            { label: 'Втома, мало енергії', purposes: ['energy', 'immunity'] },
            { label: 'Травлення й детокс', purposes: ['detox', 'digestion'] },
            { label: 'Шкіра й молодість', purposes: ['skin', 'antiage'] },
            { label: 'Сон і нерви', purposes: ['calm', 'brain'] },
            { label: 'Хочу чистий еко-дім', purposes: ['cleaning', 'laundry', 'kitchen'] },
          ],
        },
        {
          question: 'Який формат вам зручніший?',
          answers: [
            { label: 'Капсули', forms: ['capsules'] },
            { label: 'Порошок або коктейль', forms: ['powder', 'sachets'] },
            { label: 'Крем, гель, скраб', forms: ['cream', 'gel', 'scrub'] },
            { label: 'Неважливо', forms: [] },
          ],
        },
        {
          question: 'Скільки готові витратити за раз?',
          answers: [
            { label: 'До 400 ₴', maxPrice: 400 },
            { label: 'До 1 000 ₴', maxPrice: 1000 },
            { label: 'Не обмежую себе', maxPrice: null },
          ],
        },
      ],
    } as never,
  })
  const { docs: homes } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: 'home' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const home = homes[0]
  if (home) {
    const layout = (home.layout ?? []).filter((b) => b.blockType !== 'quizTeaser')
    // After the first product list (or the stories)
    const after = layout.findIndex((b) => b.blockType === 'productList')
    const at =
      after >= 0 ? after + 1 : Math.max(0, layout.findIndex((b) => b.blockType === 'stories') + 1)
    layout.splice(at, 0, {
      blockType: 'quizTeaser',
      heading: 'Не знаєте, з чого почати?',
      text: 'Дайте відповідь на 3 питання — і ми підберемо продукти саме під вас. Займе пів хвилини.',
      buttonLabel: 'Пройти підбір',
    } as never)
    await payload.update({
      collection: 'pages',
      id: home.id,
      data: { layout, _status: 'published' } as never,
      overrideAccess: true,
      context: ctx,
    })
    payload.logger.info('home quiz teaser placed')
  }
}

// «Збери свій детокс-набір» (globals/Bundles, /bundle/detox) from the «Детокс і очищення» category plus a few
// cleansing / gut products (DETOX_EXTRA, so there is a real choice: 12 for 5 places), and its teaser on the home
// page after the quiz teaser. Re-running rewrites them.
const DETOX_EXTRA = [
  'green-formula-superfud-z-vodorostiamy',
  'germicid-mikroflora-kyshkivnyka',
  'antyparazytarnyi-fitokompleks',
  'sanclean-pidtrymka-nyrok',
  'proroshcheni-zerna-styky',
  'immune-formula',
]
{
  const { docs: cats } = await payload.find({
    collection: 'categories',
    where: { slug: { equals: 'detoks' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const { docs: extra } = await payload.find({
    collection: 'products',
    where: { slug: { in: DETOX_EXTRA } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { slug: true },
  })
  if (cats[0]) {
    await payload.updateGlobal({
      slug: 'bundles',
      context: ctx,
      data: {
        builders: [
          {
            title: 'Збери свій детокс-набір',
            slug: 'detox',
            enabled: true,
            text: 'Оберіть 3–5 продуктів для очищення організму — що більше в наборі, то більша знижка.',
            category: cats[0].id,
            products: extra.map((p) => p.id),
            slots: 5,
            tiers: [
              { count: 3, percent: 10 },
              { count: 4, percent: 15 },
              { count: 5, percent: 20 },
            ],
          },
        ],
      } as never,
    })
    const { docs: homes } = await payload.find({
      collection: 'pages',
      where: { slug: { equals: 'home' } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const home = homes[0]
    if (home) {
      const layout = (home.layout ?? []).filter((b) => b.blockType !== 'bundleTeaser')
      const at = layout.findIndex((b) => b.blockType === 'quizTeaser')
      layout.splice(at >= 0 ? at + 1 : layout.length, 0, {
        blockType: 'bundleTeaser',
        builder: 'detox',
        buttonLabel: 'Зібрати набір',
      } as never)
      await payload.update({
        collection: 'pages',
        id: home.id,
        data: { layout, _status: 'published' } as never,
        overrideAccess: true,
        context: ctx,
      })
      payload.logger.info('home bundle teaser placed')
    }
  }
}

// «Ще ідеї» content: before / after, products in articles, mega menu photos (scripts/lib/demo-content)
payload.logger.info(`demo before/after: ${await seedBeforeAfter(payload, ctx)}`)
payload.logger.info(`demo products in articles: ${await seedArticleProducts(payload, ctx)}`)
payload.logger.info(`demo mega menu: ${await seedMegaMenu(payload, ctx)}`)
payload.logger.info(`footer gift cards link: ${await seedFooterGiftCards(payload, ctx)}`)
payload.logger.info(await seedDemoSocials(payload, ctx))

// Variant edge cases on the shaker: one combination out of stock, one that doesn't exist
payload.logger.info(await seedVariantEdges(payload))

// Swatch colours of the demo variant options, matched to the product photos (the shaker's colours)
const SWATCHES: Record<string, string> = {
  Чорний: '#1d1d1b',
  Білий: '#f4f4f2',
  Пурпуровий: '#c8277f',
  Зелений: '#1f9a5c',
  Синій: '#1f5ec9',
}
{
  const { docs: opts } = await payload.find({
    collection: 'variantOptions',
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  let n = 0
  for (const o of opts) {
    const hex = SWATCHES[o.label]
    if (hex && (o as { swatch?: string | null }).swatch !== hex) {
      await payload.update({
        collection: 'variantOptions',
        id: o.id,
        data: { swatch: hex } as never,
        overrideAccess: true,
        context: ctx,
      })
      n++
    }
  }
  payload.logger.info(`swatches set on ${n} variant options`)
}

payload.logger.info(`demo stock states set on ${await applyDemoStock(payload, ctx)} products`)

// Demo discounts: automatic Green Max −10%, 2+1 on toothpastes, free shipping from 2000 ₴, a gift shaker, KRASA15
payload.logger.info(await seedDemoDiscounts(payload))
payload.logger.info(await seedDemoGiftCards(payload))

// «Відео (Reels)» on the home page: clips recorded from product photos (scripts/lib/demo-videos)
payload.logger.info(await seedDemoVideos(payload, ctx))
// The cart's «Вам також сподобається» list (CheckoutSettings «Рекомендації»)
payload.logger.info(await seedDemoRecommendations(payload))
// Lifestyle photos for the home's category tiles (scripts/lib/demo-home)
payload.logger.info(await seedCategoryPhotos(payload, ctx))
payload.logger.info(await seedCategoryTexts(payload, ctx))
payload.logger.info(await seedStartBox(payload, ctx))
payload.logger.info(await seedBundles(payload, ctx))
payload.logger.info(`demo gift packaging: ${(await seedGiftWrap(payload, ctx)).length} products`)
// The home page's final order and the sections it no longer needs (after every block above is placed)
payload.logger.info(await curateDemoHome(payload, ctx))

try {
  await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'}/next/revalidate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
    },
    body: JSON.stringify({
      paths: ['/', '/quiz', '/bundle/detox'],
      tags: ['global_quiz', 'global_bundles', 'global_header', 'global_footer', 'menu-thumbs'],
    }),
  })
} catch {
  // server not running
}
process.exit(0)
