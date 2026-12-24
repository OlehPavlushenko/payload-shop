// Smoke — accessibility on a computer and a phone: axe-core (the checker behind the score in Google PageSpeed) finds
// nothing on the shop's pages, in the cabinet, in the checkout with goods and in the open windows (cart, menu, search,
// filters, quick view, address form). A failure names the rule, the element and the reason. Uses axe-core, ./fixtures,
// ./shop, SMOKE_BUYER (tests/smoke/prepare.ts).
import { createRequire } from 'node:module'

import type { Page } from '@playwright/test'
import type { AxeResults } from 'axe-core'

import { SMOKE_BUYER } from './env'
import { expect, isPhone, needsDefaultCard, test } from './fixtures'
import { addProductToCart, PRODUCT } from './shop'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

// A strict page policy (CSP) would refuse the injected checker
test.use({ bypassCSP: true, contextOptions: { reducedMotion: 'reduce' } })

/** What axe says about the page as it is now: «rule | element | why», empty when all is well. */
async function problems(page: Page) {
  // Fades still running would be measured half transparent
  await page.waitForTimeout(600)
  await page.addScriptTag({ path: AXE })
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (o: object) => Promise<AxeResults> } }).axe
    const found = await axe.run({
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
      resultTypes: ['violations'],
    })
    return found.violations.flatMap((v) =>
      v.nodes.map((n) => {
        const why = (n.any[0] ?? n.all[0] ?? n.none[0])?.message ?? ''
        return `${v.id} | ${n.html.replace(/\s+/g, ' ').slice(0, 200)} | ${why.slice(0, 160)}`
      }),
    )
  })
}

const check = async (page: Page, where: string) =>
  expect.soft(await problems(page), where).toEqual([])

const PAGES = [
  '/',
  '/shop',
  '/catalog/zdorov-ya',
  `/products/${PRODUCT.slug}`,
  '/products/kolagen-active-morskyi-kolagen',
  '/products/start-box-beauty-complex',
  '/bundle',
  '/search?q=колаген',
  '/blog',
  '/blog/snidanok-chy-vecheria-yakyi-proteyin-obraty',
  '/quiz',
  '/gift-card',
  '/about-us',
  '/contact',
  '/delivery-and-payment',
  '/faqs',
  '/certificates',
  '/compare',
  '/wishlist',
  '/find-order',
  '/login',
  '/create-account',
  '/checkout',
  '/no-such-page-smoke',
]

test('accessibility: the shop’s pages', async ({ page }) => {
  test.setTimeout(180_000)
  for (const path of PAGES) {
    await page.goto(path)
    await check(page, path)
  }
})

test('accessibility: the cart and the checkout with goods', async ({ page, stubDelivery }) => {
  await stubDelivery()
  await addProductToCart(page)
  await check(page, 'cart window')
  await page.goto('/checkout')
  await expect(page.getByRole('heading', { level: 1, name: 'Оформлення замовлення' })).toBeVisible()
  await expect(page.getByText(PRODUCT.title).first()).toBeAttached()
  await check(page, 'checkout')
})

test('accessibility: the menu, the search, the filters and the quick view', async ({ page }) => {
  await page.goto('/shop')
  if (isPhone(page)) {
    await page.getByRole('button', { name: 'Меню', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await check(page, 'menu')
    await page.keyboard.press('Escape')
    await page
      .getByRole('button', { name: /^Фільтри/ })
      .first()
      .click()
    await expect(page.getByRole('dialog', { name: 'Фільтри' })).toBeVisible()
    await check(page, 'filters')
    return
  }
  const box = page.getByRole('combobox', { name: 'Пошук товарів' })
  await box.click()
  await box.pressSequentially('колаген', { delay: 40 })
  await expect(page.getByRole('region', { name: 'Пошук' }).getByText(/Показати всі/)).toBeVisible()
  await check(page, 'search')
  await page.keyboard.press('Escape')
  needsDefaultCard()
  const eye = page.getByRole('button', { name: /^Швидкий перегляд: / }).first()
  await eye.hover()
  await eye.click()
  await expect(page.getByRole('dialog').getByRole('heading').first()).toBeVisible()
  await check(page, 'quick view')
})

test('accessibility: the buyer’s cabinet', async ({ page }) => {
  expect((await page.request.post('/api/users/login', { data: SMOKE_BUYER })).ok()).toBe(true)
  for (const path of ['', '/profile', '/addresses', '/bonuses', '/subscriptions', '/wishlist']) {
    await page.goto(`/account${path}`)
    await check(page, `/account${path}`)
  }
  await page.goto('/orders')
  await check(page, '/orders')
  await page.goto('/account/addresses')
  await page.getByRole('button', { name: /Додати адресу/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await check(page, 'address form')
})
