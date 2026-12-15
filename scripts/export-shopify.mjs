// Export a Shopify store's catalog to JSON for scripts/import-shopify.ts: products (options, variants with
// prices/stock/SKU, images, HTML description, SEO, the bioharmony.landing and bioharmony.faq metafields), collections (with their product handles), blog articles,
// pages, menus (when the app may read them), discount codes and the spin-wheel prizes (metaobjects). Uses the Admin GraphQL API with plain fetch; no secrets are printed or saved.
//
//   node --env-file=../bioharmony/api/.env.local scripts/export-shopify.mjs [out.json]
//
// Env: SHOPIFY_STORE_NAME (xxx.myshopify.com), SHOPIFY_API_VERSION (default 2026-01), and either
// SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET (Dev Dashboard app, client credentials grant)
// or SHOPIFY_ADMIN_API_PASSWORD (legacy custom app token).
// Output: data/shopify-export.json by default (data/ is git-ignored).
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const store = process.env.SHOPIFY_STORE_NAME
const version = process.env.SHOPIFY_API_VERSION || '2026-01'
if (!store) throw new Error('SHOPIFY_STORE_NAME is not set')
const out = resolve(process.argv[2] || 'data/shopify-export.json')

async function getToken() {
  const {
    SHOPIFY_CLIENT_ID: id,
    SHOPIFY_CLIENT_SECRET: secret,
    SHOPIFY_ADMIN_API_PASSWORD: legacy,
  } = process.env
  if (id && secret) {
    const res = await fetch(`https://${store}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: id,
        client_secret: secret,
      }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok || !body.access_token) throw new Error(`Token grant failed (${res.status})`)
    return body.access_token
  }
  if (legacy) return legacy
  throw new Error('No Shopify credentials in env')
}

const token = await getToken()

async function gql(query, variables = {}) {
  const res = await fetch(`https://${store}/admin/api/${version}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
    body: JSON.stringify({ query, variables }),
  })
  const body = await res.json()
  if (!res.ok || body.errors)
    throw new Error(`GraphQL ${res.status}: ${JSON.stringify(body.errors)}`)
  return body.data
}

// Walk a connection page by page; `pick(data)` returns the connection.
async function all(query, pick) {
  const nodes = []
  let after = null
  do {
    const conn = pick(await gql(query, { after }))
    nodes.push(...conn.nodes)
    after = conn.pageInfo.hasNextPage ? conn.pageInfo.endCursor : null
  } while (after)
  return nodes
}

const PAGE = 'pageInfo { hasNextPage endCursor }'

const shop = (await gql(`{ shop { name currencyCode contactEmail primaryDomain { url } } }`)).shop

const products = await all(
  `query($after: String) { products(first: 50, after: $after) { ${PAGE} nodes {
    id handle title status vendor productType tags descriptionHtml
    seo { title description }
    landing: metafield(namespace: "bioharmony", key: "landing") { value }
    faq: metafield(namespace: "bioharmony", key: "faq") {
      references(first: 30) { nodes { ... on Metaobject { fields { key value } } } }
    }
    options { name position values }
    media(first: 50) { nodes { ... on MediaImage { id alt image { url altText width height } } } }
    variants(first: 100) { nodes {
      id title sku price compareAtPrice inventoryQuantity position inventoryPolicy
      inventoryItem { tracked }
      selectedOptions { name value }
      media(first: 1) { nodes { ... on MediaImage { id } } }
    } }
  } } }`,
  (d) => d.products,
)

const collections = await all(
  `query($after: String) { collections(first: 50, after: $after) { ${PAGE} nodes {
    id handle title descriptionHtml sortOrder
    seo { title description }
    image { url altText }
    products(first: 250) { nodes { handle } }
  } } }`,
  (d) => d.collections,
)

const articles = await all(
  `query($after: String) { articles(first: 50, after: $after) { ${PAGE} nodes {
    id handle title body summary publishedAt isPublished tags
    author { name }
    blog { handle title }
    image { url altText }
  } } }`,
  (d) => d.articles,
).catch((e) => (console.warn(`articles skipped: ${e.message}`), []))

const pages = await all(
  `query($after: String) { pages(first: 50, after: $after) { ${PAGE} nodes {
    id handle title body isPublished
  } } }`,
  (d) => d.pages,
).catch((e) => (console.warn(`pages skipped: ${e.message}`), []))

// Navigation menus need the read_online_store_navigation scope; without it the theme import falls back
// to scripts/data/<store>-menus.json.
const menus = await gql(
  `{ menus(first: 30) { nodes { handle title items { title url items { title url } } } } }`,
)
  .then((d) => d.menus.nodes)
  .catch((e) => (console.warn(`menus skipped: ${e.message.slice(0, 120)}`), []))

// Discount codes (read_discounts): percentage / fixed amount / free shipping, minimum subtotal, dates, limits.
const minSubtotal = (r) => r?.greaterThanOrEqualToSubtotal?.amount ?? null
const discounts = await all(
  `query($after: String) { codeDiscountNodes(first: 50, after: $after) { ${PAGE} nodes { codeDiscount {
    __typename
    ... on DiscountCodeBasic { title status startsAt endsAt usageLimit appliesOncePerCustomer
      codes(first: 5) { nodes { code } }
      minimumRequirement { ... on DiscountMinimumSubtotal { greaterThanOrEqualToSubtotal { amount } } }
      customerGets { value { __typename ... on DiscountPercentage { percentage } ... on DiscountAmount { amount { amount } } } } }
    ... on DiscountCodeFreeShipping { title status startsAt endsAt usageLimit appliesOncePerCustomer
      codes(first: 5) { nodes { code } }
      minimumRequirement { ... on DiscountMinimumSubtotal { greaterThanOrEqualToSubtotal { amount } } } }
  } } } }`,
  (d) => d.codeDiscountNodes,
)
  .then((nodes) =>
    nodes
      .map((n) => n.codeDiscount)
      .filter((d) => d?.codes)
      .flatMap((d) =>
        d.codes.nodes.map(({ code }) => {
          const value = d.customerGets?.value
          return {
            code,
            title: d.title,
            active: d.status === 'ACTIVE',
            type:
              d.__typename === 'DiscountCodeFreeShipping'
                ? 'freeShipping'
                : value?.__typename === 'DiscountAmount'
                  ? 'fixed'
                  : 'percentage',
            percent: value?.percentage != null ? Math.round(value.percentage * 100) : null,
            amount: value?.amount?.amount ?? null,
            minSubtotal: minSubtotal(d.minimumRequirement),
            startsAt: d.startsAt ?? null,
            endsAt: d.endsAt ?? null,
            usageLimit: d.usageLimit ?? null,
            oncePerCustomer: !!d.appliesOncePerCustomer,
          }
        }),
      ),
  )
  .catch((e) => (console.warn(`discounts skipped: ${e.message.slice(0, 120)}`), []))

// Spin-wheel segments (metaobjects bh_spin_prize, read_metaobjects), in wheel order.
const spinPrizes = await gql(
  `{ metaobjects(type: "bh_spin_prize", first: 50) { nodes { fields { key value } } } }`,
)
  .then((d) =>
    d.metaobjects.nodes
      .map((n) => Object.fromEntries(n.fields.map((f) => [f.key, f.value])))
      .map((p) => ({
        ...p,
        weight: Number(p.weight),
        position: Number(p.position),
        empty: p.empty === 'true',
      }))
      .sort((a, b) => a.position - b.position),
  )
  .catch((e) => (console.warn(`spin prizes skipped: ${e.message.slice(0, 120)}`), []))

// Shopify rich text field JSON ({type:"root",children:[…]}) → plain text with paragraphs.
function richTextToPlain(value) {
  try {
    const walk = (n) =>
      n.type === 'text'
        ? (n.value ?? '')
        : (n.children ?? []).map(walk).join(n.type === 'root' ? '\n\n' : '')
    return walk(JSON.parse(value)).trim()
  } catch {
    return value
  }
}

const data = {
  exportedAt: new Date().toISOString(),
  shop,
  products: products.map(({ landing, faq, ...p }) => ({
    ...p,
    landing: landing?.value ? JSON.parse(landing.value) : null,
    faq: (faq?.references?.nodes ?? []).map((n) => {
      const field = (k) => n.fields?.find((x) => x.key === k)?.value ?? ''
      return { question: field('question'), answer: richTextToPlain(field('answer')) }
    }),
    media: p.media.nodes.filter((m) => m.image),
    variants: p.variants.nodes.map(({ media, inventoryItem, ...v }) => ({
      ...v,
      tracked: inventoryItem?.tracked ?? false,
      mediaId: media.nodes[0]?.id ?? null,
    })),
  })),
  collections: collections.map((c) => ({ ...c, products: c.products.nodes.map((p) => p.handle) })),
  articles,
  pages,
  menus,
  discounts,
  spinPrizes,
}

mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify(data, null, 2))
console.log(
  `${shop.name} (${shop.currencyCode}): ${data.products.length} products, ${data.collections.length} collections, ` +
    `${articles.length} articles, ${pages.length} pages → ${out}`,
)
