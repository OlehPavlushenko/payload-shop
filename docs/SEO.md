<!-- SEO of the storefront: what is done (and where in the code), what the shop owner does at launch, what is left.
     Audit 2026-12-03 against Google Search Central guidance; re-check after big storefront changes. -->

# SEO магазину

## Що зроблено (і де в коді)

| Що | Як | Де |
|---|---|---|
| Мова | `<html lang="uk">`, `og:locale` = `uk_UA` | `src/app/(app)/layout.tsx`, `lib/seo.ts` |
| Заголовки | «Сторінка \| Назва магазину» (шаблон), головна — лише назва або її SEO-заголовок | `layout.tsx` (`title.template`), `utilities/generateMeta.ts` |
| Описи | власний SEO-опис; без нього — опис категорії або текст «Про магазин» з «Підвалу» | `generateMeta.ts`, `components/catalog/categoryPage.tsx` |
| Canonical | абсолютний на кожній сторінці для індексу (`metadataBase` = `NEXT_PUBLIC_SERVER_URL`) | `layout.tsx`, сторінки товару, категорії, блогу, інфосторінки |
| Фільтри, сортування, «Завантажити ще», пошук | `noindex, follow` + canonical на чисту адресу: Google не індексує тисячі комбінацій фільтрів, але ходить посиланнями до товарів | `lib/seo.ts` (`listingRobots`) |
| Open Graph / Twitter | заголовок, опис, абсолютна адреса, фото (SEO-фото → перше фото → логотип), назва сайту | `generateMeta.ts`, `utilities/mergeOpenGraph.ts`, сторінка товару |
| JSON-LD: Organization + WebSite (пошук) | логотип, контакти, соцмережі з «Підвалу»; рядок пошуку Google веде на `/search?q=` | головна (`src/app/(app)/[slug]/page.tsx`) |
| JSON-LD: Product | усі фото, бренд, артикул, **окрема пропозиція (Offer) на кожен варіант** з ціною в UAH і наявністю, рейтинг лише коли є опубліковані відгуки, повернення 14 днів і доставка по Україні | `src/app/(app)/products/[slug]/page.tsx` |
| JSON-LD: BreadcrumbList | товар, категорія, бренд, блог, інфосторінки | `lib/seo.ts` (`breadcrumbLd`) |
| JSON-LD: FAQPage, BlogPosting | питання товару й категорії; стаття з автором, датами, видавцем | сторінки товару, категорії, статті |
| sitemap.xml | 105 адрес: головна, каталог, категорії, бренди, товари (з фото), статті, інфосторінки; без службових (thank-you, wishlist, compare) | `src/app/(app)/sitemap.ts` |
| robots.txt | закриті адмінка, API, оформлення, кабінет, пошук, сторінки входу; **фото товарів відкриті** (`/api/media/file/`) для Google Картинок; без застарілого `Host` | `src/app/robots.ts` |
| Старі адреси Shopify | 308 на нові; менеджер додає свої в «Переадресації» | `redirects.ts`, `src/proxy.ts` |
| 404 | статус 404 + `noindex`, сторінка з пошуком і хітами | `src/app/(app)/not-found.tsx` |
| Фото | alt у всіх (назва товару), розміри через `next/image`, головне фото товару й банер головної — з високим пріоритетом | `components/product/Gallery`, блоки головної |
| Заголовки h1 | рівно один на сторінці (на головній — прихований h1 з назвою магазину) | |

Замір (телефон 390 px, dev-сервер під навантаженням — орієнтир): CLS = 0 на головній, у категорії, на товарі й у статті.
LCP на dev-сервері 1–13 с (компіляція на льоту); на зібраному сайті на VPS має бути в межах 2,5 с — перевірити PageSpeed Insights після запуску.

## Що зробити власнику при запуску

1. Вписати справжній домен у `NEXT_PUBLIC_SERVER_URL` (і `SITE_NAME`) — від нього залежать canonical, sitemap, Open Graph.
2. Підключити сайт у **Google Search Console** (підтвердження через DNS), надіслати `https://домен/sitemap.xml`.
3. Дописати **унікальні описи категорій** і SEO-описи головних товарів (зараз частина згенерована за шаблоном «…: натуральні продукти з доставкою по Україні»).
4. Перевірити 3–5 товарів у [Rich Results Test](https://search.google.com/test/rich-results).
5. Пізніше — **Google Merchant Center** (фід товарів, див. ROADMAP «Marketplace feeds»).
6. Заповнити в «Підвалі» адресу, телефон, пошту й соцмережі — вони йдуть в Organization.

## Що лишилось

- Пріоритет завантаження першим двом карткам у категорії (там головне зображення сторінки — фото першої картки).
- `lang` на сторінці 404: Next віддає її в аварійній оболонці без атрибута; на індексацію не впливає (noindex).
- ItemList у категоріях — необовʼязково.
- Канонічні адреси варіантів (`?variant=`) — зараз пропозиції варіантів ведуть на `?variant=id`, сама сторінка канонічна без параметра; це нормальна практика.
- Мультимовність (hreflang) — лише коли зʼявиться друга мова.
